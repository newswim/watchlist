import { z } from "zod";

export const tiers = ["High", "Medium", "Low"] as const;

const tier = z.enum(tiers);
const text = z.string().max(2000);

export const title = z.object({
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

const watchedOn = z.iso.date().nullable();

const viewingId = z.string().min(1).max(64);
const feedback = z.object({ stars: z.int().min(1).max(5).nullable(), reflection: text });
const viewing = feedback.extend({ id: viewingId, date: watchedOn });

export type Viewing = z.infer<typeof viewing>;

export type Feedback = z.infer<typeof feedback>;

const source = z.string().trim().max(150).optional();

const item = title.extend({
  source,
  addedAt: z.int().nonnegative().optional(),
  note: text,
  tier,
  watchedOn: watchedOn.optional(),
  viewings: z.array(viewing).optional(),
});

const importedFilm = title.extend({ type: z.literal("movie"), watchedOn: watchedOn.optional() });

export type ImportedFilm = z.infer<typeof importedFilm>;

export const inQueue = (i: Item) => i.watchedOn === undefined;

export function viewingLog(item: Item): Viewing[] {
  if (item.watchedOn === undefined) return [];
  return item.viewings?.length
    ? item.viewings
    : [{ id: "legacy", date: item.watchedOn, stars: null, reflection: "" }];
}

export function matchingViewing(item: Item, query: string) {
  const term = query.trim().toLowerCase();
  const log = viewingLog(item);
  return log.find((v) => v.reflection.toLowerCase().includes(term)) ?? log[0];
}

export const region = z.string().regex(/^[A-Z]{2}$/);

export const list = z.object({
  items: z.array(item),
  country: z.union([region, z.literal("")]),
  services: z.array(z.number().int().positive()),
});

export const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), title, note: text, source }),
  z.object({
    action: z.literal("watch"),
    key: text,
    date: watchedOn,
    note: text,
    source,
    review: feedback.extend({ id: viewingId }).optional(),
    append: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("restore"),
    key: text,
    note: text,
    source,
    viewingId: viewingId.optional(),
  }),
  z.object({ action: z.literal("import"), films: z.array(importedFilm).min(1).max(1000) }),
  z.object({ action: z.literal("edit"), key: text, note: text, source }),
  z.object({ action: z.literal("place"), key: text, tier, before: text.nullable() }),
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

export const snapshot = z.object({ document: list, version: z.int().nonnegative() });

export const mutation = z.object({ version: snapshot.shape.version, command });

export type Snapshot = z.infer<typeof snapshot>;

export type Mutation = z.infer<typeof mutation>;

export const empty: Snapshot = {
  version: 0,
  document: { items: [], services: [], country: "" },
};

export const key = (t: Title) => t.type + "-" + t.id;

export function updateViewing(
  target: Item,
  c: Extract<Command, { action: "watch" | "restore" }>,
): Item {
  const log = viewingLog(target);
  let viewings: Viewing[];
  if (c.action === "restore") {
    if (!c.viewingId && log.length !== 1) return target;
    viewings = log.filter((v) => v.id !== (c.viewingId ?? log[0].id));
    if (viewings.length === log.length) return target;
  } else {
    const review = c.review ?? log[0] ?? { id: "legacy", stars: null, reflection: "" };
    const record = { ...review, date: c.date };
    const index = log.findIndex((v) => v.id === record.id);
    if (c.append || !log.length) {
      if (index >= 0 || (c.append && !log.length)) return target;
      viewings = [record, ...log];
    } else {
      if (index < 0) return target;
      viewings = log.with(index, record);
    }
  }
  return {
    ...target,
    source: c.source ?? target.source,
    note: c.note,
    watchedOn: viewings[0]?.date,
    viewings: viewings.length ? viewings : undefined,
  };
}

export function change(doc: List, c: Command, now = Date.now()): List {
  const { items } = doc;
  if (c.action === "preferences") return { ...doc, country: c.country, services: c.services };
  if (c.action === "import") {
    const seen = new Set(items.map(key));
    const additions = c.films.flatMap((film): Item[] => {
      if (seen.has(key(film))) return [];
      seen.add(key(film));
      return [{ ...film, addedAt: now, tier: "Medium", note: "" }];
    });
    return { ...doc, items: [...items, ...additions] };
  }
  if (c.action === "add")
    return items.some((i) => key(i) === key(c.title))
      ? doc
      : {
          ...doc,
          items: [
            ...items,
            { ...c.title, source: c.source, addedAt: now, tier: "Medium", note: c.note },
          ],
        };
  const target = items.find((i) => key(i) === c.key);
  if (!target) return doc;
  const rest = items.filter((i) => i !== target);
  switch (c.action) {
    case "watch":
    case "restore": {
      const updated = updateViewing(target, c);
      if (updated === target) return doc;
      return { ...doc, items: items.map((i) => (i === target ? updated : i)) };
    }
    case "remove":
      return { ...doc, items: rest };
    case "edit":
      return {
        ...doc,
        items: items.map((i) =>
          i === target ? { ...i, source: c.source ?? i.source, note: c.note } : i,
        ),
      };
    case "place": {
      if (!inQueue(target)) return doc;
      const index =
        c.before === null
          ? rest.length
          : rest.findIndex((i) => inQueue(i) && i.tier === c.tier && key(i) === c.before);
      if (index < 0) return doc;
      if (target.tier === c.tier) {
        const next = items
          .slice(items.indexOf(target) + 1)
          .find((i) => inQueue(i) && i.tier === c.tier);
        if (next ? key(next) === c.before : c.before === null) return doc;
      }
      return { ...doc, items: rest.toSpliced(index, 0, { ...target, tier: c.tier }) };
    }
    case "tier":
      return { ...doc, items: [...rest, { ...target, tier: c.tier }] };
    case "move": {
      if (!inQueue(target)) return doc;
      const group = items.filter((i) => inQueue(i) && i.tier === target.tier);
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
  [i.title, i.note, i.source ?? "", ...viewingLog(i).map((v) => v.reflection)].some((s) =>
    s.toLowerCase().includes(q.trim().toLowerCase()),
  );

export const labels = {
  flatrate: "Subscription",
  free: "Free",
  ads: "Free with ads",
  rent: "Rent",
  buy: "Buy",
};

export const service = z.object({ id: z.int().positive(), name: z.string() });

export const modes = Object.keys(labels) as (keyof typeof labels)[];

export const offer = service.extend({ mode: z.enum(modes) });

export const availability = z.object({
  offers: z.array(offer),
  link: z.string().optional(),
  checked: z.number(),
});

export type Service = z.infer<typeof service>;

export type Offer = z.infer<typeof offer>;

export type Availability = z.infer<typeof availability>;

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
