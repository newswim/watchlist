import {
  Array as A,
  Cache,
  Clock,
  Context as Ctx,
  Data as D,
  Effect as Ef,
  Exit,
  Layer as L,
  Schedule,
  Semaphore,
} from "effect";
import {
  FetchHttpClient as Fetch,
  HttpClient as Http,
  type HttpClientResponse as Res,
} from "effect/http";
import { z } from "zod";
import {
  type Details,
  detailsResponse,
  details as normalizeDetails,
  type RegionOption,
  normalize,
  offersResponse,
  provider,
  regionsResponse,
  searchResponse,
  servicesResponse,
  titles,
} from "../lib/catalog.ts";
import { day, type Availability, type Service, type Title } from "../lib/model.ts";

export class CatalogUnavailable extends D.TaggedError("CatalogUnavailable")<{ status?: number }> {}

export class RateLimited extends D.TaggedError("RateLimited") {}

export class InvalidResponse extends D.TaggedError("InvalidResponse") {}

export class CatalogTimeout extends D.TaggedError("CatalogTimeout") {}

export type CatalogError = CatalogUnavailable | RateLimited | InvalidResponse | CatalogTimeout;

type Result<T> = Ef.Effect<T, CatalogError>;

const decode = Ef.fnUntraced(function* <T>(response: Res.HttpClientResponse, schema: z.ZodType<T>) {
  if (response.status === 429) return yield* new RateLimited();
  if (response.status < 200 || response.status >= 300)
    return yield* new CatalogUnavailable({ status: response.status });
  const body = yield* Ef.mapError(response.json, () => new InvalidResponse());
  const parsed = schema.safeParse(body);
  if (!parsed.success) return yield* new InvalidResponse();
  return parsed.data;
});

function tmdbClient(client: Http.HttpClient, token: string) {
  return function get<T>(path: string, schema: z.ZodType<T>): Result<T> {
    return client
      .get("https://api.themoviedb.org/3/" + path, {
        headers: { Authorization: "Bearer " + token },
      })
      .pipe(
        Ef.provideService(Fetch.RequestInit, { cache: "no-store" }),
        Ef.mapError(() => new CatalogUnavailable({})),
        Ef.flatMap((response) => decode(response, schema)),
        Ef.retry({
          times: 1,
          schedule: Schedule.spaced(200),
          while: (error) =>
            error._tag === "CatalogUnavailable" &&
            (error.status === undefined || [502, 503, 504].includes(error.status)),
        }),
        Ef.timeoutOrElse({ duration: 9000, orElse: () => Ef.fail(new CatalogTimeout()) }),
      );
  };
}

export const makeLookup = Ef.fnUntraced(function* (load: (key: string) => Result<Availability>) {
  const permits = yield* Semaphore.make(4);
  // Share pending work even for forced refreshes. Only completed successes live for a day.
  const pending = yield* Cache.make({
    capacity: 2000,
    timeToLive: 0,
    lookup: (key: string) => permits.withPermits(1)(load(key)),
  });
  const cached = yield* Cache.makeWith((key: string) => Cache.get(pending, key), {
    capacity: 2000,
    timeToLive: (exit) => (Exit.isSuccess(exit) ? day : 0),
  });

  return Ef.fn("Catalog.lookup")(function* (key: string, refresh = false) {
    if (!refresh) return yield* Cache.get(cached, key);
    const fresh = yield* Cache.get(pending, key);
    yield* Cache.set(cached, key, fresh);
    return fresh;
  });
});

export class Catalog extends Ctx.Service<
  Catalog,
  {
    details(key: string): Result<Details>;
    search(query: string): Result<Title[]>;
    readonly regions: Result<RegionOption[]>;
    services(country: string): Result<Service[]>;
    lookup(key: string, refresh?: boolean): Result<Availability>;
  }
>()("watchlist/server/Catalog") {
  static layer(token: string) {
    return L.effect(
      Catalog,
      Ef.gen(function* () {
        const get = tmdbClient(yield* Http.HttpClient, token);
        const lookup = yield* makeLookup(
          Ef.fn("Catalog.loadOffers")(function* (key: string) {
            const [kind, id, country] = key.split("-");
            const data = yield* get(kind + "/" + id + "/watch/providers", offersResponse);
            return normalize(data.results[country], yield* Clock.currentTimeMillis);
          }),
        );

        const permits = yield* Semaphore.make(4);
        const info = yield* Cache.makeWith(
          (key: string) => {
            const [kind, id, country] = key.split("-");
            const type = kind === "movie" ? "movie" : "tv";
            const extras = type === "movie" ? "release_dates" : "content_ratings";
            return permits.withPermits(1)(
              get(type + "/" + id + "?append_to_response=" + extras, detailsResponse).pipe(
                Ef.map((data) => normalizeDetails(data, type, country)),
              ),
            );
          },
          { capacity: 2000, timeToLive: (exit) => (Exit.isSuccess(exit) ? day : 0) },
        );

        const search = Ef.fn("Catalog.search")(function* (query: string) {
          if (!query) return [];
          const data = yield* get(
            "search/multi?query=" + encodeURIComponent(query),
            searchResponse,
          );
          return titles(data.results);
        });

        const regions = get("watch/providers/regions", regionsResponse).pipe(
          Ef.map(({ results }) => results),
        );

        const services = Ef.fn("Catalog.services")(function* (country: string) {
          const sets = yield* Ef.forEach(
            ["movie", "tv"],
            (kind) => get("watch/providers/" + kind + "?watch_region=" + country, servicesResponse),
            { concurrency: 2 },
          );
          const all = A.flatMap(sets, (set) => A.map(set.results, provider));
          return Array.from(new Map(all.map((s) => [s.id, s])).values());
        });

        return Catalog.of({
          details: (key) => Cache.get(info, key),
          lookup,
          search,
          regions,
          services,
        });
      }),
    );
  }
}
