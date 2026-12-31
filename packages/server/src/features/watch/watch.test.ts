import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import watchRouter from "./watch.routes.js";

const app = express().use("/api/watch", watchRouter);
const json = (body: unknown) => new Response(JSON.stringify(body));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/watch/:type/:imdbId", () => {
  it("rejects a bad id", async () => {
    expect((await request(app).get("/api/watch/movie/abc")).status).toBe(400);
  });

  it("says when the key is missing", async () => {
    vi.stubEnv("TMDB_API_KEY", "");
    expect((await request(app).get("/api/watch/movie/tt0111161")).body).toEqual({ configured: false });
  });

  it("returns the providers of the region", async () => {
    vi.stubEnv("TMDB_API_KEY", "k");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(json({ movie_results: [{ id: 278 }] }))
        .mockResolvedValueOnce(json({ results: { CO: { link: "x", flatrate: [{ provider_name: "Max" }] } } })),
    );
    const res = await request(app).get("/api/watch/movie/tt0111161?region=co");
    expect(res.body.flatrate).toEqual([{ name: "Max" }]);
    expect(res.body.rent).toEqual([]);
  });
});
