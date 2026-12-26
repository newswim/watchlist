import test from "node:test";
import assert from "node:assert/strict";
import { change, command, empty, inQueue, key, snapshot, type Item } from "../src/lib/model.ts";
import { details, detailsResponse } from "../src/lib/catalog.ts";
import { exportFilms, parseCSV, resolveFilm, previewMatches } from "../src/lib/transfer.ts";

const film: Item = {
  type: "movie",
  id: 655,
  title: "Paris, Texas",
  year: "1984",
  poster: null,
  overview: "",
  tier: "High",
  note: "secret",
};
const other = { ...film, id: 42, title: "Arrival", year: "2016" };
const series: Item = { ...film, type: "tv", title: "Series" };

test("legacy queues, watched date, hidden ranks and undo share one versioned document", () => {
  const doc = snapshot.parse({
    ...empty,
    document: { ...empty.document, items: [film, series, other] },
  }).document;
  const watched = change(doc, {
    action: "watch",
    key: key(series),
    date: null,
    note: "whole series",
  });
  assert.deepEqual(watched.items.filter(inQueue), [film, other]);
  const moved = change(watched, { action: "move", key: key(other), by: -1 });
  assert.deepEqual(moved.items.filter(inQueue), [other, film]);
  const restored = change(watched, { action: "restore", key: key(series), note: "whole series" });
  assert.deepEqual(restored.items.filter(inQueue).map(key), doc.items.map(key));
  assert.equal(restored.items[1].note, "whole series");
  assert.equal(
    command.safeParse({ action: "watch", key: key(film), date: "2025-02-29", note: "" }).success,
    false,
  );
  assert.equal(command.safeParse({ action: "import", films: [series] }).success, false);
});

test("CSV transfer preserves quoted titles and dates but excludes private notes, duplicates and series", async () => {
  const csv = exportFilms(
    [{ ...film, watchedOn: "2024-02-29" }, { ...series, watchedOn: null }, other],
    true,
  );
  assert.ok(!csv.includes("secret"));
  const rows = parseCSV("\uFEFF" + csv);
  assert.deepEqual(rows, [
    { title: "Paris, Texas", year: "1984", tmdbid: "655", watcheddate: "2024-02-29" },
  ]);
  const api = {
    details: async (id: string) => {
      assert.equal(id, "movie-655");
      return {
        title: film,
        genres: [],
        runtime: undefined,
        score: undefined,
        classification: undefined,
      };
    },
    get: async <T>() => [film] as T,
  };
  const result = await resolveFilm(rows[0], true, api);
  assert.equal(result.film?.watchedOn, "2024-02-29");
  assert.equal(previewMatches([result, result], [])[1].issue, "Duplicate");
  assert.equal(previewMatches([result], [film])[0].issue, "Duplicate");
  assert.equal(
    (await resolveFilm({ type: "tv", tmdbid: "655" }, true, api)).issue,
    "Unsupported type",
  );
  const names = parseCSV(
    'Date,Name,Year,Letterboxd URI\n2020-01-01,"Paris, Texas",1984,https://boxd.it/example',
  );
  assert.equal((await resolveFilm(names[0], true, api)).film?.watchedOn, null);
  assert.equal(
    (await resolveFilm(names[0], false, { ...api, get: async <T>() => [film, film] as T })).issue,
    "Ambiguous film",
  );
  assert.throws(() => parseCSV('Title,Year\n"unclosed,2000'));
  assert.match(exportFilms([{ ...film, title: "=1+1" }], false), /'=1\+1/);
  const cmd = command.parse({ action: "import", films: [result.film, result.film] });
  const imported = change(empty.document, cmd);
  assert.equal(imported.items.length, 1);
  assert.equal(imported.items[0].note, "");
  assert.deepEqual(change(imported, cmd), imported);
});

test("classification follows country and format, prioritizing theaters and hiding unrated averages", () => {
  const data = detailsResponse.parse({
    id: 5,
    title: "Example",
    vote_average: 7.85,
    vote_count: 4,
    release_dates: {
      results: [
        {
          iso_3166_1: "US",
          release_dates: [
            { type: 4, certification: "R" },
            { type: 3, certification: "PG" },
          ],
        },
      ],
    },
    content_ratings: { results: [{ iso_3166_1: "US", rating: "TV-G" }] },
  });
  assert.equal(details(data, "movie", "US").classification, "PG");
  assert.equal(details(data, "movie", "GB").classification, undefined);
  assert.equal(details(data, "tv", "US").classification, "TV-G");
  assert.equal(details(data, "movie", "GB").score, 7.85);
  assert.equal(details({ ...data, vote_count: 0 }, "movie", "US").score, undefined);
});

test("legacy unknown dates and private reviews survive rewatch, edit and removal", () => {
  const legacy = { ...film, watchedOn: null, source: "Riley" };
  const doc = { ...empty.document, items: [legacy] };
  const watch = {
    action: "watch",
    key: key(film),
    note: film.note,
    date: "2025-01-01",
    append: true,
    review: { id: "again", stars: 4, reflection: "Sound design" },
  } as const;
  for (const stars of [0, 6, 2.5]) {
    assert.equal(
      command.safeParse({ ...watch, review: { ...watch.review, stars } }).success,
      false,
    );
  }
  const repeated = change(doc, watch);
  assert.equal(change(repeated, watch), repeated);
  assert.equal(repeated.items[0].viewings?.length, 2);
  assert.equal(repeated.items[0].viewings?.[1].date, null);
  const edited = change(repeated, {
    ...watch,
    append: false,
    review: { id: "legacy", stars: 5, reflection: "Revelation" },
  });
  const saved = snapshot.parse({ document: edited, version: 2 }).document;
  assert.equal(saved.items[0].viewings?.[0].stars, 4);
  assert.equal(saved.items[0].viewings?.[1].stars, 5);
  const csv = exportFilms(saved.items, true);
  assert.equal(parseCSV(csv).length, 1);
  assert.doesNotMatch(csv, /secret|Sound design|Revelation|Riley|rating|stars/i);
  const restore = { action: "restore", key: key(film), note: film.note } as const;
  assert.equal(change(saved, restore), saved);
  const one = change(saved, { ...restore, viewingId: "again" });
  assert.equal(one.items[0].viewings?.[0].stars, 5);
  const last = change(one, { ...restore, viewingId: "legacy" }).items[0];
  assert.ok(inQueue(last));
  assert.equal(last.source, "Riley");
  assert.equal(last.tier, "High");
  assert.equal(last.note, film.note);
});
