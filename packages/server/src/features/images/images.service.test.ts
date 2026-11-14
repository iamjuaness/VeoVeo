import { describe, it, expect } from "vitest";
import { ImagesService } from "./images.service.js";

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
