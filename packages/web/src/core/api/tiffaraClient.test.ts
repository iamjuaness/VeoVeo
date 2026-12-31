import { afterEach, expect, it, vi } from "vitest";
import { tiffaraJson } from "./tiffaraClient";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("runs 3 requests at a time and retries a 429", async () => {
  vi.useFakeTimers();
  let active = 0;
  let peak = 0;
  let limited = 2;
  const fetchMock = vi.fn(async () => {
    peak = Math.max(peak, ++active);
    await new Promise((r) => setTimeout(r, 10));
    active--;
    return limited-- > 0
      ? new Response("", { status: 429 })
      : new Response("{}", { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);

  const all = Promise.all([1, 2, 3, 4, 5].map((n) => tiffaraJson(`titles/test${n}`)));
  await vi.runAllTimersAsync();

  await expect(all).resolves.toHaveLength(5);
  expect(peak).toBe(3);
  expect(fetchMock).toHaveBeenCalledTimes(7);
});
