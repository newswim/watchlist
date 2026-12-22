import pLimit from "p-limit";
import { day, labels, type Offer, type Availability, type Title } from "./model.ts";

type Result = {
  media_type: string;
  id: number;
  title?: string;
  name?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string;
};

export function titles(results: Result[]): Title[] {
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

type Provider = { provider_id: number; provider_name: string };

export const provider = (p: Provider) => ({
  id: p.provider_id,
  name: p.provider_name,
});

type Region = Partial<Record<Offer["mode"], Provider[]>> & { link?: string };

export function normalize(r?: Region): Availability {
  const offers = (Object.keys(labels) as Offer["mode"][]).flatMap((mode) =>
    (r?.[mode] ?? []).map((p) => ({ ...provider(p), mode })),
  );
  return {
    checked: Date.now(),
    offers,
    link: r?.link?.startsWith("https://www.themoviedb.org/") ? r.link : undefined,
  };
}

export function cached(load: (key: string) => Promise<Availability>, clock = Date.now) {
  const cache = new Map<string, Availability>(),
    pending = new Map<string, Promise<Availability>>();
  const limit = pLimit(4);
  return (key: string, refresh = false) => {
    const hit = cache.get(key);
    if (!refresh && hit && clock() - hit.checked < day) return Promise.resolve(hit);
    const active = pending.get(key);
    if (active) return active;
    const work = limit(() => load(key))
      .then((a) => {
        if (cache.size >= 2000) cache.delete(cache.keys().next().value!);
        cache.set(key, a);
        return a;
      })
      .finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  };
}
