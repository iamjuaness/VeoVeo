// @vitest-environment node
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { buildItems, parseCsv, pickMatch, toLetterboxdCsv, unzipExport } from "./letterboxd";

describe("letterboxd import", () => {
  it("parses quoted fields with commas, quotes and new lines", () => {
    expect(parseCsv('Name,Review\r\n"A, B","say ""hi""\nbye"\r\n')).toEqual([{ Name: "A, B", Review: 'say "hi"\nbye' }]);
  });

  it("joins the files into one item per film", () => {
    const items = buildItems({
      "watched.csv": "Date,Name,Year\n2024-01-05,Heat,1995\n2024-02-01,Alien,1979",
      "diary.csv": "Name,Year,Rating,Watched Date\nHeat,1995,4.5,2023-12-31",
      "watchlist.csv": "Date,Name,Year\n2024-01-01,Dune,2021",
    });
    expect(items).toEqual([
      { name: "Heat", year: 1995, dates: ["2023-12-31"], watched: true, watchlist: false, rating: 9 },
      { name: "Alien", year: 1979, dates: ["2024-02-01"], watched: true, watchlist: false },
      { name: "Dune", year: 2021, dates: [], watched: false, watchlist: true },
    ]);
  });

  it("matches by title and year, and rejects doubtful results", () => {
    const item = { name: "Amélie", year: 2001, dates: [], watched: true, watchlist: false };
    expect(pickMatch(item, [{ id: "a", primaryTitle: "Amelie", startYear: 2001 }])?.id).toBe("a");
    expect(pickMatch(item, [{ id: "b", primaryTitle: "Other", startYear: 1990 }])).toBeUndefined();
    const dune = { ...item, name: "Dune", year: 2021 };
    expect(pickMatch(dune, [{ id: "x", primaryTitle: "Old", startYear: 1984 }, { id: "d", primaryTitle: "Dune: Part One", startYear: 2021 }])?.id).toBe("d");
  });

  it("reads a deflated file from a zip", async () => {
    const name = Buffer.from("watched.csv");
    const data = deflateRawSync("Name,Year\nHeat,1995");
    const local = Buffer.alloc(30);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt16LE(name.length, 28);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(1, 10);
    end.writeUInt32LE(30 + name.length + data.length, 16);
    const zip = new Uint8Array(Buffer.concat([local, name, data, central, name, end]));
    expect(await unzipExport(zip.buffer as ArrayBuffer)).toEqual({ "watched.csv": "Name,Year\nHeat,1995" });
  });

  it("exports one row per watched date", () => {
    const csv = toLetterboxdCsv([{ id: "tt1", title: "Heat", year: 1995, watchedAt: ["2024-01-01T12:00:00Z"] }], [
      { mediaId: "tt1", rating: 9 },
    ]);
    expect(csv.split("\n")[1]).toBe('"tt1","Heat","1995","9","2024-01-01",""');
  });
});
