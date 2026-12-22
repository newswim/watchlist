import { test } from "node:test";
import assert from "node:assert/strict";
import { titles, cached, normalize } from "../src/lib/catalog.ts";
import { eligible, empty, change, day, matches, key, type List } from "../src/lib/model.ts";

const films = titles(
  ["movie", "movie", "tv", "person"].map((media_type, i) => ({
    media_type,
    id: (i % 2) + 1,
    title: "Fargo",
    release_date: ["1996", "2020", "2014"][i],
  })),
);
test("distinct remakes and series, missing images, stable edits and tier boundaries", () => {
  assert.deepEqual(films.map(key), ["movie-1", "movie-2", "tv-1"]);
  assert.equal(films[0].poster, null);
  const start = films.reduce<List>(
    (s, title) => change(s, { action: "add", title, note: "Sam" }),
    empty.document,
  );
  assert.equal(change(start, { action: "add", title: films[0], note: "" }), start);
  assert.ok(
    start.items.every((i) => i.tier === "Medium" && matches(i, "sAM") && matches(i, "fArG")),
  );
  const one = change(start, { action: "edit", key: "movie-1", note: "rain" });
  assert.equal(one.items[0].note, "rain");
  assert.equal(change(one, { action: "move", key: "movie-1", by: -1 }), one);
  const two = change(one, { action: "tier", tier: "High", key: "movie-2" });
  const three = change(two, { action: "move", key: "tv-1", by: -1 });
  assert.deepEqual(three.items.map(key), ["tv-1", "movie-1", "movie-2"]);
  assert.deepEqual(change(three, { action: "remove", key: "movie-1" }).items.map(key), [
    "tv-1",
    "movie-2",
  ]);
});
test("all modes, exact ID, expiry, no subscriptions and no listings", () => {
  const p = [{ provider_id: 7, provider_name: "Shared name" }];
  const a = normalize({ buy: p, rent: p, flatrate: p, free: p, ads: p });
  assert.equal(a.offers.length, 5);
  assert.equal(eligible(a, [7])?.mode, "flatrate");
  assert.equal(eligible(a, [8])?.mode, "free");
  assert.equal(eligible(a, [], a.checked + day), undefined);
  assert.equal(eligible(normalize({ ads: p }), [])?.mode, "ads");
  assert.equal(eligible(normalize({ buy: p, rent: p }), [7]), undefined);
  assert.equal(eligible(normalize(), []), undefined);
});
test("cache coalesces, bounds concurrency, retries failures, expires empty results", async () => {
  let now = 0,
    calls = 0,
    busy = 0,
    peak = 0;
  const get = cached(
    async (k) => {
      calls++;
      if (k === "fail") throw Error();
      peak = Math.max(peak, ++busy);
      await new Promise((r) => setTimeout(r, 5));
      busy--;
      return { offers: [], checked: now };
    },
    () => now,
  );
  await Promise.all(["a", "a", "b", "c", "d", "e", "f"].map((k) => get(k)));
  assert.equal(peak, 4);
  assert.equal(calls, 6);
  await get("a");
  assert.equal(calls, 6);
  now = day;
  await get("a");
  await get("a", true);
  await assert.rejects(get("fail"));
  await assert.rejects(get("fail"));
  assert.equal(calls, 10);
});
