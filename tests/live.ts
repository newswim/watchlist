import assert from "node:assert/strict";
import { Effect as Ef, Layer as L } from "effect";
import { FetchHttpClient as Fetch } from "effect/http";
import { Catalog } from "../src/server/tmdb.ts";
import { region } from "../src/lib/model.ts";

const token = process.env.TMDB_TOKEN;
if (!token) throw Error("Set TMDB_TOKEN in .env before running the live check.");
const country = region.parse(process.argv[2] || "US");

const check = Ef.gen(function* () {
  const catalog = yield* Catalog;
  for (const [kind, id, name] of [
    ["movie", 27205, "Inception"],
    ["tv", 1399, "Game of Thrones"],
  ] as const) {
    const info = yield* catalog.details([kind, id, country].join("-"));
    assert.ok(info.genres.length && info.runtime, "Missing genres or runtime for " + name);
    console.log(
      name,
      info.runtime,
      kind === "movie"
        ? "minutes"
        : info.latestEpisode
          ? "minutes in latest episode"
          : "minutes per episode",
      info.genres.join(", "),
    );
    const result = yield* catalog.lookup([kind, id, country].join("-"));
    assert.ok(
      result.link && result.offers.length,
      "No guide or offers for " + name + " in " + country,
    );
    console.log(
      new Date(result.checked).toISOString().slice(0, 10),
      country,
      name,
      result.offers.length,
      "offers",
      result.link,
    );
  }
});

await Ef.runPromise(check.pipe(Ef.provide(Catalog.layer(token).pipe(L.provide(Fetch.layer)))));
