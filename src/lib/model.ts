import { z } from "zod";

export const tiers = ["High", "Medium", "Low"] as const;

const tier = z.enum(tiers);
const text = z.string().max(2000);
const title = z.object({
  id: z.number().int().positive(),
  type: z.enum(["movie", "tv"]),
  title: text,
  year: text,
  poster: z
    .string()
    .regex(/^\/[\w.-]+$/)
    .nullable(),
  overview: text,
});
const item = title.extend({ note: text, tier });
const region = z.string().regex(/^[A-Z]{2}$/);

export const list = z.object({
  items: z.array(item),
  country: z.union([region, z.literal("")]),
  services: z.array(z.number().int().positive()),
});

export const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), title, note: text }),
  z.object({ action: z.literal("edit"), key: text, note: text }),
  z.object({ action: z.literal("tier"), key: text, tier }),
  z.object({
    action: z.literal("move"),
    key: text,
    by: z.union([z.literal(-1), z.literal(1)]),
  }),
  z.object({ action: z.literal("remove"), key: text }),
  z.object({
    action: z.literal("preferences"),
    country: region,
    services: list.shape.services,
  }),
]);

export type Command = z.infer<typeof command>;

export type Title = z.infer<typeof title>;

export type Item = z.infer<typeof item>;

export type List = z.infer<typeof list>;

export type Snapshot = { document: List; version: number };

export const empty: Snapshot = {
  version: 0,
  document: { items: [], services: [], country: "" },
};

export const key = (t: Title) => t.type + "-" + t.id;

export function change(doc: List, c: Command): List {
  const { items } = doc;
  if (c.action === "preferences") return { ...doc, country: c.country, services: c.services };
  if (c.action === "add")
    return items.some((i) => key(i) === key(c.title))
      ? doc
      : {
          ...doc,
          items: [...items, { ...c.title, tier: "Medium", note: c.note }],
        };
  const target = items.find((i) => key(i) === c.key);
  if (!target) return doc;
  const rest = items.filter((i) => i !== target);
  switch (c.action) {
    case "remove":
      return { ...doc, items: rest };
    case "edit":
      return {
        ...doc,
        items: items.map((i) => (i === target ? { ...i, note: c.note } : i)),
      };
    case "tier":
      return { ...doc, items: [...rest, { ...target, tier: c.tier }] };
    case "move": {
      const group = items.filter((i) => i.tier === target.tier);
      const swap = group[group.indexOf(target) + c.by];
      return swap
        ? {
            ...doc,
            items: items.map((i) => (i === target ? swap : i === swap ? target : i)),
          }
        : doc;
    }
  }
}

export const matches = (i: Item, q: string) =>
  [i.title, i.note].some((s) => s.toLowerCase().includes(q.trim().toLowerCase()));

export const labels = {
  flatrate: "Subscription",
  free: "Free",
  ads: "Free with ads",
  rent: "Rent",
  buy: "Buy",
};

export type Offer = { id: number; name: string; mode: keyof typeof labels };

export type Availability = { offers: Offer[]; link?: string; checked: number };

export const day = 86400000;

export function eligible(a: Availability | undefined, services: number[], now = Date.now()) {
  return a && now - a.checked < day
    ? a.offers.find(
        (o) =>
          o.mode === "free" ||
          o.mode === "ads" ||
          (o.mode === "flatrate" && services.includes(o.id)),
      )
    : undefined;
}
