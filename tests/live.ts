import { normalize } from "../src/lib/catalog.ts";
import assert from "node:assert/strict";

const token = process.env.TMDB_TOKEN;
if (!token) throw Error("Set TMDB_TOKEN in .env before running the live check.");
const country = process.argv[2] || "US";
assert.match(country, /^[A-Z]{2}$/);
for (const [kind, id, name] of [
  ["movie", 27205, "Inception"],
  ["tv", 1399, "Game of Thrones"],
] as const) {
  const response: Response = await fetch(
    "https://api.themoviedb.org/3/" + kind + "/" + id + "/watch/providers",
    {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000),
    },
  );
  assert.ok(response.ok, "TMDB HTTP " + response.status);
  const result = normalize((await response.json()).results[country]);
  assert.ok(
    result.link && result.offers.length,
    "No guide or offers for " + name + " in " + country,
  );
  console.log(
    new Date().toISOString().slice(0, 10),
    country,
    name,
    result.offers.length,
    "offers",
    result.link,
  );
}
