import { describe, it, expect, vi } from "vitest";
import { rateLimit } from "./rateLimit.js";

describe("rateLimit", () => {
  it("blocks after max hits", () => {
    const limit = rateLimit(2, 1000);
    const req: any = { ip: "1.1.1.1" };
    const res: any = { setHeader: vi.fn(), status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    limit(req, res, next);
    limit(req, res, next);
    limit(req, res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(429);
  });
});
