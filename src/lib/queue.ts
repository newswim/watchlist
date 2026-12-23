import type { Details } from "./catalog.ts";
import { eligible, key, type Availability, type Item, type Offer } from "./model.ts";

export const sorts = [
  "My priorities",
  "TMDB rating",
  "Date added",
  "Runtime",
  "Release year",
] as const;

export type Sort = (typeof sorts)[number];

export const defaults = { minutes: 0, genre: "", provider: 0 };

export const streaming = (offer: Offer) => offer.mode !== "rent" && offer.mode !== "buy";

export function filterQueue(
  items: Item[],
  filters: typeof defaults,
  info: Record<string, Details | null>,
  offers: (id: string) => Availability | null | undefined,
  tonight: boolean,
  services: number[],
) {
  return items.filter((item) => {
    const id = key(item);
    const data = info[id];
    if (filters.minutes && (!data?.runtime || data.runtime > filters.minutes)) return false;
    if (filters.genre && !data?.genres.includes(filters.genre)) return false;
    const listings = offers(id);
    if (!filters.provider) return !tonight || !!eligible(listings ?? undefined, services);
    if (!listings) return false;
    const selected = listings.offers.filter((o) => streaming(o) && o.id === filters.provider);
    return tonight ? !!eligible({ ...listings, offers: selected }, services) : selected.length > 0;
  });
}

export function sorted(items: Item[], sort: Sort, info: Record<string, Details | null>) {
  if (sort === "My priorities") return items;

  function value(item: Item) {
    const data = info[key(item)];
    switch (sort) {
      case "TMDB rating":
        return data?.score;
      case "Date added":
        return item.addedAt;
      case "Release year":
        return /^\d{4}$/.test(item.year) ? Number(item.year) : undefined;
      case "Runtime":
        return data?.runtime;
    }
  }

  return items.toSorted((a, b) => {
    const x = value(a),
      y = value(b);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return sort === "Runtime" ? x - y : y - x;
  });
}

const weights = { High: 3, Medium: 2, Low: 1 };

export function pick(items: Item[], random = Math.random()) {
  let ticket = random * items.reduce((total, item) => total + weights[item.tier], 0);
  return items.find((item) => (ticket -= weights[item.tier]) < 0);
}
