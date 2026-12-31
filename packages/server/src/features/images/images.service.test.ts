import { describe, it, expect } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { ImagesService, pruneCache } from "./images.service.js";

describe("ImagesService.isAllowedUrl", () => {
  it.each([
    "http://example.com/a.png",
    "https://localhost/a.png",
    "https://127.0.0.1/a.png",
    "https://10.0.0.5/a.png",
    "https://192.168.1.1/a.png",
    "https://169.254.169.254/latest",
    "https://[::1]/a.png",
  ])("rejects %s", (u) => expect(ImagesService.isAllowedUrl(u)).toBe(false));

  it("accepts public https", () => {
    expect(ImagesService.isAllowedUrl("https://example.com/a.png")).toBe(true);
  });
});

describe("pruneCache", () => {
  it("deletes the oldest files first", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "img-"));
    for (const [i, name] of ["old", "mid", "new"].entries()) {
      await fs.writeFile(path.join(dir, name), "x".repeat(10));
      await fs.utimes(path.join(dir, name), 1000 + i, 1000 + i);
    }
    await pruneCache(dir, 20);
    expect((await fs.readdir(dir)).sort()).toEqual(["mid", "new"]);
    await fs.rm(dir, { recursive: true });
  });
});
