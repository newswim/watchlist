import assert from "node:assert/strict";
import { test } from "node:test";
import { Clock, Effect as Ef, Fiber, Layer as L } from "effect";
import { FetchHttpClient as Fetch } from "effect/http";
import { TestClock } from "effect/testing";
import { day } from "../src/lib/model.ts";
import { Catalog, CatalogUnavailable, makeLookup } from "../src/server/tmdb.ts";

test("lookup coalesces reads and refreshes, bounds concurrency, expires empty results and never caches errors", async () => {
  let calls = 0,
    active = 0,
    peak = 0;
  const program = Ef.gen(function* () {
    const lookup = yield* makeLookup(
      Ef.fnUntraced(function* (key: string) {
        calls++;
        if (key === "fail") return yield* new CatalogUnavailable({});
        peak = Math.max(peak, ++active);
        yield* Ef.yieldNow;
        active--;
        return { offers: [], checked: yield* Clock.currentTimeMillis };
      }),
    );
    const keys = ["a", "a", "b", "c", "d", "e", "f"];
    yield* Ef.forEach(keys, (k) => lookup(k), { concurrency: "unbounded" });
    assert.equal(peak, 4);
    assert.equal(calls, 6);
    yield* lookup("a");
    assert.equal(calls, 6);
    yield* TestClock.adjust(day);
    yield* lookup("a");
    assert.equal(calls, 7);
    yield* Ef.all([lookup("a", true), lookup("a", true)], { concurrency: 2 });
    assert.equal(calls, 8);
    yield* lookup("a");
    assert.equal(calls, 8);
    for (let i = 0; i < 2; i++)
      assert.equal((yield* Ef.flip(lookup("fail")))._tag, "CatalogUnavailable");
    assert.equal(calls, 10);
  });
  await Ef.runPromise(Ef.provide(program, TestClock.layer()));
});

function runCatalog<T, E>(fetch: typeof globalThis.fetch, program: Ef.Effect<T, E, Catalog>) {
  return program.pipe(
    Ef.provide(Catalog.layer("fixture").pipe(L.provide(Fetch.layer))),
    Ef.provideService(Fetch.Fetch, fetch),
    Ef.runPromise,
  );
}

test("a transient outage retries once, then a successful empty region is cached", async () => {
  let calls = 0;
  await runCatalog(
    async (url, init) => {
      calls++;
      assert.equal(String(url), "https://api.themoviedb.org/3/movie/42/watch/providers");
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer fixture");
      assert.equal(init?.cache, "no-store");
      return calls === 1 ? new Response(null, { status: 503 }) : Response.json({ results: {} });
    },
    Ef.gen(function* () {
      const catalog = yield* Catalog;
      assert.deepEqual((yield* catalog.lookup("movie-42-US")).offers, []);
      yield* catalog.lookup("movie-42-US");
      assert.equal(calls, 2);
    }),
  );
});

test("invalid responses and rate limits fail without retries or cache poisoning", async () => {
  const responses = [
    new Response(null, { status: 429 }),
    new Response("{"),
    Response.json({ results: { US: { flatrate: [{}] } } }),
    Response.json({ results: { US: { free: [{ provider_id: 1, provider_name: "Cine" }] } } }),
  ];
  await runCatalog(
    async () => responses.shift()!,
    Ef.gen(function* () {
      const catalog = yield* Catalog;
      for (const tag of ["RateLimited", "InvalidResponse", "InvalidResponse"]) {
        assert.equal((yield* Ef.flip(catalog.lookup("tv-1-US")))._tag, tag);
      }
      assert.deepEqual((yield* catalog.lookup("tv-1-US")).offers, [
        { name: "Cine", id: 1, mode: "free" },
      ]);
    }),
  );
});

test("timeout cancels the HTTP request within the overall catalog deadline", async () => {
  let aborted = false;
  const stuck: typeof fetch = (_, init) =>
    new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => {
        aborted = true;
        reject(new Error("cancelled"));
      });
    });
  await runCatalog(
    stuck,
    Ef.gen(function* () {
      const catalog = yield* Catalog;
      const request = yield* Ef.forkChild(Ef.flip(catalog.search("fargo")));
      yield* TestClock.adjust(9000);
      assert.equal((yield* Fiber.join(request))._tag, "CatalogTimeout");
      assert.ok(aborted);
    }).pipe(Ef.provide(TestClock.layer())),
  );
});
