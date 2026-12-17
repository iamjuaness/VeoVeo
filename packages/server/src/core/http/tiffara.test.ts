import { describe, it, expect, vi, beforeEach } from "vitest";
import { tiffaraGet, tiffaraBatchTitles, clearTiffaraCache } from "./tiffara.js";

describe("tiffaraGet", () => {
  beforeEach(() => {
    clearTiffaraCache();
    vi.restoreAllMocks();
  });

  it("caches and dedupes concurrent calls", async () => {
    const f = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: true, json: async () => ({ id: "tt1" }) } as Response);
    const [a, b] = await Promise.all([tiffaraGet("/titles/tt1"), tiffaraGet("/titles/tt1")]);
    await tiffaraGet("/titles/tt1");
    expect(a).toEqual({ id: "tt1" });
    expect(b).toEqual(a);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("returns null on non-2xx and does not cache it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const f = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue({ ok: false, status: 404, statusText: "Not Found" } as Response);
    expect(await tiffaraGet("/titles/bad")).toBeNull();
    await tiffaraGet("/titles/bad");
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe("tiffaraBatchTitles", () => {
  beforeEach(() => {
    clearTiffaraCache();
    vi.restoreAllMocks();
  });

  it("fetches in chunks of 5, keeps input order and fills the single-title cache", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const ids = new URL(String(url)).searchParams.getAll("titleIds");
      return { ok: true, json: async () => ({ titles: ids.filter((id) => id !== "tt404").map((id) => ({ id })) }) } as Response;
    });
    const ids = ["tt1", "tt2", "tt3", "tt4", "tt5", "tt6", "tt404", "tt1"];
    const out = await tiffaraBatchTitles(ids);
    expect(out.map((t) => t.id)).toEqual(["tt1", "tt2", "tt3", "tt4", "tt5", "tt6"]);
    expect(f).toHaveBeenCalledTimes(2);

    expect(await tiffaraGet("/titles/tt3")).toEqual({ id: "tt3" });
    await tiffaraBatchTitles(["tt1", "tt6"]);
    expect(f).toHaveBeenCalledTimes(2);
  });
});
