import { describe, it, expect, vi, beforeEach } from "vitest";
import UserModel from "../users/user.model.js";
import CustomListModel from "./list.model.js";
import MediaCacheModel from "../media/media.model.js";
import { getUserProfile, saveFavorites } from "./profile.controller.js";

vi.mock("../users/user.model.js", () => ({ default: { findById: vi.fn(), find: vi.fn(), findByIdAndUpdate: vi.fn() } }));
vi.mock("./list.model.js", () => ({ default: { find: vi.fn() } }));
vi.mock("../media/media.model.js", () => ({ default: { find: vi.fn() } }));
vi.mock("../media/media.service.js", () => ({ ensureMediaInCache: vi.fn(), refreshStaleInBackground: vi.fn() }));

const ME = "a".repeat(24);
const OTHER = "b".repeat(24);
const query = (value: unknown) => {
  const q: any = { select: () => q, sort: () => q, lean: () => Promise.resolve(value) };
  return q;
};
const res = () => {
  const r: any = { status: vi.fn(() => r), json: vi.fn() };
  return r;
};
const target = (over = {}) => ({
  _id: OTHER,
  name: "Ana",
  email: "ana@x.co",
  bio: "secret",
  friends: [],
  privacyPreferences: { publicProfile: false, showActivity: true },
  moviesWatched: [{ movieId: "tt0000001", count: 2, duration: 3600, watchedAt: ["2026-01-01"] }],
  ...over,
});

async function profile(user: object) {
  vi.mocked(UserModel.findById).mockReturnValue(query(user));
  const r = res();
  await getUserProfile({ id: ME, params: { userId: OTHER } } as any, r);
  return r.json.mock.calls[0][0];
}

describe("profile privacy", () => {
  beforeEach(() => {
    vi.mocked(CustomListModel.find).mockReturnValue(query([]));
    vi.mocked(MediaCacheModel.find).mockReturnValue(query([]));
  });

  it("restricts a private profile for a non-friend", async () => {
    const body = await profile(target());
    expect(body).toMatchObject({ restricted: true, recentlyWatched: [], reviews: [], lists: [], favorites: [] });
    expect(body.stats).toEqual({ friendsCount: 0 });
    expect(body).not.toHaveProperty("bio");
    expect(body).not.toHaveProperty("email");
  });

  it("shows a friend the data, without email, with public lists only", async () => {
    const body = await profile(target({ friends: [ME] }));
    expect(body.restricted).toBe(false);
    expect(body.stats.hoursWatched).toBe(2);
    expect(body.recentlyWatched).toHaveLength(1);
    expect(body).not.toHaveProperty("email");
    expect(CustomListModel.find).toHaveBeenLastCalledWith({ userId: OTHER, isPublic: true });
  });

  it("hides recently watched when showActivity is false", async () => {
    const body = await profile(target({ friends: [ME], privacyPreferences: { showActivity: false } }));
    expect(body.recentlyWatched).toEqual([]);
  });
});

describe("favorites", () => {
  const save = async (items: unknown) => {
    const r = res();
    await saveFavorites({ id: ME, body: { items } } as any, r);
    return r;
  };
  const movie = (mediaId: string) => ({ mediaId, mediaType: "movie" });

  beforeEach(() => {
    vi.mocked(UserModel.findByIdAndUpdate).mockReset().mockResolvedValue({} as any);
    vi.mocked(MediaCacheModel.find).mockReturnValue(query([]));
  });

  it("rejects bad ids and more than 4 items", async () => {
    for (const items of [[movie("abc")], [1, 2, 3, 4, 5].map((n) => movie(`tt000000${n}`)), "x"]) {
      expect((await save(items)).status).toHaveBeenCalledWith(400);
    }
    expect(UserModel.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("removes duplicates", async () => {
    await save([movie("tt0000001"), movie("tt0000001")]);
    expect(UserModel.findByIdAndUpdate).toHaveBeenCalledWith(ME, { $set: { favorites: [movie("tt0000001")] } });
  });
});
