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
