import { test } from "node:test";
import assert from "node:assert/strict";
import { details } from "../src/lib/catalog.ts";
import { defaults, filterQueue, sorted, pick } from "../src/lib/queue.ts";
import { type Item, key, type Availability, change, empty } from "../src/lib/model.ts";
import { exportFilms } from "../src/lib/transfer.ts";

const items: Item[] = (["High", "Medium", "Low"] as const).map((tier, i) => ({
  id: i + 1,
  type: "movie",
  tier,
  title: tier,
  year: "",
  poster: null,
  note: "",
  overview: "",
}));

test("duration fallback and stable ordering with incomplete details", () => {
  const a = details({ id: 1, runtime: 0 }, "movie", "US");
  assert.equal(a.runtime, undefined);
  const b = details({ id: 2, episode_run_time: [0, 42], genres: [{ name: "Drama" }] }, "tv", "US");
  assert.equal(b.runtime, 42);
  assert.equal(details({ id: 2, last_episode_to_air: { runtime: 53 } }, "tv", "US").runtime, 53);
  assert.equal(
    details({ id: 2, last_episode_to_air: { runtime: 53 } }, "tv", "US").latestEpisode,
    true,
  );
  const info = { "movie-1": a, "movie-2": b, "movie-3": null };
  assert.deepEqual(sorted(items, "Runtime", info).map(key), ["movie-2", "movie-1", "movie-3"]);
  assert.deepEqual(
    filterQueue(items, { ...defaults, minutes: 42, genre: "Drama" }, info, () => null, false, []),
    [items[1]],
  );
});

test("provider must match the eligible offer, excluding rentals and expired listings", () => {
  const data: Availability = {
    checked: Date.now(),
    offers: [
      { id: 1, name: "Free", mode: "free" },
      { id: 2, name: "Premium", mode: "flatrate" },
      { id: 3, name: "Rent", mode: "rent" },
    ],
  };
  const count = (provider: number, tonight: boolean, services: number[]) =>
    filterQueue(items, { ...defaults, provider }, {}, () => data, tonight, services).length;
  assert.equal(count(3, false, []), 0);
  assert.equal(count(2, true, []), 0);
  assert.equal(count(2, true, [2]), 3);
  data.checked = 0;
  assert.equal(count(2, true, [2]), 0);
});

test("weighted picks allocate three, two and one tickets without changing the queue", () => {
  assert.deepEqual(
    Array.from({ length: 6 }, (_, n) => pick(items, (n + 0.5) / 6)?.tier),
    ["High", "High", "High", "Medium", "Medium", "Low"],
  );
  assert.equal(pick([]), undefined);
});

test("addition date survives tier changes and private source stays out of CSV", () => {
  const doc = change(
    empty.document,
    { action: "add", title: items[0], note: "", source: "Private club" },
    100,
  );
  const next = change(doc, { action: "tier", key: key(items[0]), tier: "High" }, 200);
  assert.equal(next.items[0].addedAt, 100);
  assert.ok(!exportFilms(next.items, false).includes("Private club"));
});
