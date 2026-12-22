import "server-only";
import { cached, normalize, provider, titles } from "@/lib/catalog";
import { readConfig } from "./config";

async function tmdb(path: string) {
  const config = readConfig();
  if (!config) throw Error("Catalog not configured");
  const response = await fetch("https://api.themoviedb.org/3/" + path, {
    headers: { Authorization: "Bearer " + config.token },
    signal: AbortSignal.timeout(9000),
    cache: "no-store",
  });
  if (!response.ok) throw Error("Catalog unavailable");
  return response.json();
}

export const lookup = cached(async (key) => {
  const [type, id, country] = key.split("-");
  const data = await tmdb(type + "/" + id + "/watch/providers");
  if (!data.results) throw Error("Missing provider data");
  return normalize(data.results[country]);
});

export async function search(q: string) {
  return q ? titles((await tmdb("search/multi?query=" + encodeURIComponent(q))).results) : [];
}

export async function regions() {
  const { results } = await tmdb("watch/providers/regions");
  return results.map((r: { iso_3166_1: string; english_name: string }) => ({
    id: r.iso_3166_1,
    name: r.english_name,
  }));
}

export async function services(country: string) {
  const sets = await Promise.all(
    ["movie", "tv"].map((type) => tmdb("watch/providers/" + type + "?watch_region=" + country)),
  );
  const all: ReturnType<typeof provider>[] = sets.flatMap((x) => x.results.map(provider));
  return Array.from(new Map(all.map((s) => [s.id, s])).values());
}
