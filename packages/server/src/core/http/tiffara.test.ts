import { describe, it, expect, vi, beforeEach } from "vitest";
import { tiffaraGet, clearTiffaraCache } from "./tiffara.js";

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
