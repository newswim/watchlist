import { test } from "node:test";
import assert from "node:assert/strict";
import { titles, normalize } from "../src/lib/catalog.ts";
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
test("placement resolves anchors after removal and preserves unrelated history", () => {
  const items = films.map((film, i) => ({
    ...film,
    tier: "High" as const,
    note: "keep",
    source: "friend",
    addedAt: i,
  }));
  const watched = { ...items[0], id: 42, watchedOn: null };
  const doc = { ...empty.document, items: [...items, watched] };
  const place = { action: "place", key: "tv-1", tier: "High", before: "movie-2" } as const;
  const result = change(doc, place);
  assert.deepEqual(result.items, [items[0], items[2], items[1], watched]);
  const end = change(result, { ...place, key: "movie-1", before: null });
  assert.deepEqual(end.items, [items[2], items[1], watched, items[0]]);
  const low = change(end, { ...place, tier: "Low", before: null });
  assert.deepEqual(low.items.at(-1), { ...items[2], tier: "Low" });
  for (const invalid of [
    { before: "tv-1" },
    { before: "movie-42" },
    { before: "unknown" },
    { key: "movie-42" },
    { tier: "Low" as const },
    { before: null },
  ]) {
    assert.equal(change(doc, { ...place, ...invalid }), doc);
  }
});
