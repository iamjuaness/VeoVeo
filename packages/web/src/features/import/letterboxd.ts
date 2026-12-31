// Parser for the Letterboxd data export (Settings > Data > Export your data).

export type LbItem = {
  name: string;
  year: number;
  dates: string[]; // YYYY-MM-DD, days the film was watched
  watched: boolean;
  watchlist: boolean;
  rating?: number; // 0-10
  review?: string;
};

const FILES = ["watched.csv", "diary.csv", "ratings.csv", "reviews.csv", "watchlist.csv"];

/** RFC 4180 CSV: quoted fields can have commas and new lines. Returns one object per row. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') field += src[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field.replace(/\r$/, "")]);
  const [head = [], ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

/** Reads the root CSV files of the export zip. Folders such as deleted/ are ignored. */
export async function unzipExport(buf: ArrayBuffer): Promise<Record<string, string>> {
  const view = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("El archivo no es un zip válido");

  const out: Record<string, string> = {};
  let p = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    if (!FILES.includes(name)) continue;

    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const bytes = new Uint8Array(buf, start, size);
    out[name] =
      method === 0
        ? new TextDecoder().decode(bytes)
        : await new Response(
            new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")),
          ).text();
  }
  return out;
}

/** Joins the CSV files into one item per film. */
export function buildItems(files: Record<string, string>): LbItem[] {
  const items = new Map<string, LbItem>();
  const logged = new Map<string, string>(); // watched.csv date, used only without a diary date

  for (const file of FILES) {
    for (const row of parseCsv(files[file] ?? "")) {
      if (!row.Name) continue;
      const year = Number(row.Year) || 0;
      const key = `${row.Name}|${year}`;
      const item = items.get(key) ?? { name: row.Name, year, dates: [], watched: false, watchlist: false };
      items.set(key, item);

      if (file === "watchlist.csv") {
        item.watchlist = true;
        continue;
      }
      item.watched = true;
      if (file === "watched.csv") logged.set(key, row.Date);
      if (row["Watched Date"] && !item.dates.includes(row["Watched Date"])) item.dates.push(row["Watched Date"]);
      if (row.Rating) item.rating = Math.round(Number(row.Rating) * 2);
      if (row.Review) item.review = row.Review.slice(0, 2000);
    }
  }

  for (const [key, item] of items) {
    if (item.watched && !item.dates.length && logged.get(key)) item.dates.push(logged.get(key)!);
    item.dates.sort();
  }
  return [...items.values()];
}

const simple = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();

export type Candidate = {
  id: string;
  type?: string;
  primaryTitle?: string;
  originalTitle?: string;
  startYear?: number;
  runtimeSeconds?: number;
};

/** Chooses the search result that is the same film. Returns undefined when in doubt. */
export function pickMatch(item: LbItem, results: Candidate[]): Candidate | undefined {
  const films = results.filter((r) => !["tvSeries", "tvMiniSeries", "tvEpisode", "videoGame"].includes(r.type ?? ""));
  const sameTitle = (r: Candidate) =>
    [r.primaryTitle, r.originalTitle].some((t) => t && simple(t) === simple(item.name));
  const gap = (r: Candidate) => Math.abs((r.startYear ?? 0) - item.year);
  return (
    films.find((r) => sameTitle(r) && gap(r) === 0) ??
    films.find((r) => sameTitle(r) && gap(r) <= 1) ??
    // longer title, same year: "Dune" is "Dune: Part One"
    films.find((r) => item.year && gap(r) === 0 && simple(r.primaryTitle ?? "").startsWith(simple(item.name))) ??
    // translated titles: trust the first result only when the year is exact
    (films[0] && item.year && gap(films[0]) === 0 ? films[0] : undefined)
  );
}

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** CSV that Letterboxd accepts in Import: one row per watched date. */
export function toLetterboxdCsv(
  movies: { id: string; title: string; year?: number; watchedAt?: string[] }[],
  reviews: { mediaId: string; rating: number; comment?: string }[],
): string {
  const byId = new Map(reviews.map((r) => [r.mediaId, r]));
  const rows = movies.flatMap((m) =>
    (m.watchedAt?.length ? m.watchedAt : [""]).map((d) =>
      [m.id, m.title, m.year, byId.get(m.id)?.rating, d.slice(0, 10), byId.get(m.id)?.comment].map(cell).join(","),
    ),
  );
  return ["imdbID,Title,Year,Rating10,WatchedDate,Review", ...rows].join("\n");
}
