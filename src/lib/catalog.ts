import { z } from "zod";
import { modes, region, service, title, type Availability, type Title } from "./model.ts";

const result = z.object({
  media_type: z.string(),
  id: z.int().positive(),
  title: z.string().nullish(),
  name: z.string().nullish(),
  overview: z.string().nullish(),
  release_date: z.string().nullish(),
  first_air_date: z.string().nullish(),
  poster_path: title.shape.poster.optional(),
});

export const searchResponse = z.object({ results: z.array(result) });

export function titles(results: z.infer<typeof result>[]): Title[] {
  return results.flatMap((r): Title[] =>
    r.media_type === "movie" || r.media_type === "tv"
      ? [
          {
            id: r.id,
            type: r.media_type,
            title: r.title || r.name || "Untitled",
            year: (r.release_date || r.first_air_date || "").slice(0, 4),
            poster: r.poster_path || null,
            overview: (r.overview || "").slice(0, 2000),
          },
        ]
      : [],
  );
}

const providerRow = z.object({
  provider_id: service.shape.id,
  provider_name: service.shape.name,
});

export const servicesResponse = z.object({ results: z.array(providerRow) });

const regionOption = z
  .object({ iso_3166_1: region, english_name: z.string() })
  .transform((row) => ({ id: row.iso_3166_1, name: row.english_name }));

export type RegionOption = z.infer<typeof regionOption>;

export const regionsResponse = z.object({
  results: z.array(regionOption),
});

export const provider = (p: z.infer<typeof providerRow>) => ({
  id: p.provider_id,
  name: p.provider_name,
});

const listings = z.object({
  link: z.string().nullish(),
  flatrate: z.array(providerRow).optional(),
  ads: z.array(providerRow).optional(),
  free: z.array(providerRow).optional(),
  rent: z.array(providerRow).optional(),
  buy: z.array(providerRow).optional(),
});

export const offersResponse = z.object({ results: z.record(z.string(), listings) });

export function normalize(r?: z.infer<typeof listings>, checked = Date.now()): Availability {
  const offers = modes.flatMap((mode) => (r?.[mode] ?? []).map((p) => ({ ...provider(p), mode })));
  return {
    checked,
    offers,
    link: r?.link?.startsWith("https://www.themoviedb.org/") ? r.link : undefined,
  };
}

const certificate = z.object({ certification: z.string(), type: z.number() });
const releases = z.object({ iso_3166_1: z.string(), release_dates: z.array(certificate) });
const tvRating = z.object({ iso_3166_1: z.string(), rating: z.string() });

export const detailsResponse = result.omit({ media_type: true }).extend({
  genres: z.array(z.object({ name: z.string() })).nullish(),
  runtime: z.number().nullish(),
  episode_run_time: z.array(z.number()).nullish(),
  last_episode_to_air: z.object({ runtime: z.number().nullish() }).nullish(),
  vote_average: z.number().min(0).max(10).nullish(),
  vote_count: z.number().nullish(),
  release_dates: z.object({ results: z.array(releases) }).optional(),
  content_ratings: z.object({ results: z.array(tvRating) }).optional(),
});

export function details(
  data: z.infer<typeof detailsResponse>,
  kind: Title["type"],
  country: string,
) {
  const episode = data.episode_run_time?.find((m) => m > 0);
  const minutes = kind === "movie" ? data.runtime : (episode ?? data.last_episode_to_air?.runtime);
  const film = data.release_dates?.results
    .find((r) => r.iso_3166_1 === country)
    ?.release_dates.filter((d) => d.certification.trim());
  const classification =
    kind === "movie"
      ? (film?.find((d) => d.type === 3) ?? film?.[0])?.certification
      : data.content_ratings?.results.find((r) => r.iso_3166_1 === country)?.rating;
  return {
    title: titles([{ ...data, media_type: kind }])[0],
    ...(kind === "tv" && !episode && minutes ? { latestEpisode: true } : {}),
    runtime: minutes && minutes > 0 ? minutes : undefined,
    genres: data.genres?.map((g) => g.name).filter(Boolean) ?? [],
    classification: classification?.trim() || undefined,
    score: data.vote_count && data.vote_average != null ? data.vote_average : undefined,
  };
}

export type Details = ReturnType<typeof details>;
