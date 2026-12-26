import {
  type Title,
  type Snapshot,
  type Availability,
  type Offer,
  change,
  type Command,
} from "./model.ts";

const samples = [
  [
    "Perfect Days",
    "2023",
    "movie",
    "A Tokyo cleaner finds unexpected connections in his daily routine.",
    "flatrate",
  ],
  [
    "Severance",
    "2022",
    "tv",
    "Office workers live separate lives inside and outside their workplace.",
    "flatrate",
  ],
  [
    "The Conversation",
    "1974",
    "movie",
    "A surveillance specialist struggles with a troubling recording.",
    "rent",
  ],
  [
    "Aftersun",
    "2022",
    "movie",
    "A daughter looks back on a summer holiday with her father.",
    "ads",
  ],
  [
    "The Bear",
    "2022",
    "tv",
    "A chef returns to Chicago to run the family sandwich shop.",
    "flatrate",
  ],
  ["Paris, Texas", "1984", "movie", "A wanderer returns to his family after years away.", "free"],
  [
    "Arrival",
    "2016",
    "movie",
    "A linguist attempts contact with visitors from another world.",
    "buy",
  ],
  [
    "Dune",
    "2021",
    "movie",
    "Two powerful families compete for control of a desert world.",
    "flatrate",
  ],
  ["Dune", "1984", "movie", "A young heir faces his destiny on Arrakis.", "rent"],
  ["Dark", "2017", "tv", "A disappearance ties four families together across time.", "flatrate"],
  ["Past Lives", "2023", "movie", "Two childhood friends meet again in New York.", "ads"],
  ["Ripley", "2024", "tv", "An assignment in Italy takes a dark turn.", "free"],
] as const;
// TMDB sample snapshot, December 22, 2026. Regional listings below are fictional.
const ratings: Record<number, { score: number; certificates: Record<string, string> }> = {
  "592": { score: 7.49, certificates: { US: "PG", GB: "12" } },
  "655": { score: 8.084, certificates: { US: "R", GB: "15" } },
  "841": { score: 6.201, certificates: { US: "PG-13", GB: "PG" } },
  "70523": { score: 8.428, certificates: { US: "TV-MA", GB: "15", CA: "18+" } },
  "94028": { score: 7.881, certificates: { US: "TV-MA", GB: "15", CA: "18+" } },
  "95396": { score: 8.385, certificates: { US: "TV-MA", GB: "15", CA: "18+" } },
  "136315": { score: 8.145, certificates: { US: "TV-MA", GB: "15", CA: "18+" } },
  "329865": { score: 7.64, certificates: { US: "PG-13", GB: "12A", CA: "PG" } },
  "438631": { score: 7.789, certificates: { US: "PG-13", GB: "12A" } },
  "666277": { score: 7.696, certificates: { US: "PG-13", GB: "12A", CA: "18A" } },
  "965150": { score: 7.652, certificates: { US: "R", GB: "12A", CA: "PG" } },
  "976893": { score: 7.832, certificates: { US: "PG", GB: "PG" } },
};

const ids = [976893, 95396, 592, 965150, 136315, 655, 329865, 438631, 841, 70523, 666277, 94028];
const catalog: Title[] = samples.map(([title, year, type, overview], i) => ({
  title,
  year,
  type,
  overview,
  id: ids[i],
  poster: null,
}));
const initial: Snapshot = {
  version: 0,
  document: {
    country: "US",
    services: [1, 2],
    items: catalog.slice(0, 6).map((t, i) => ({
      ...t,
      note:
        ["Sam recommended this for a quiet Sunday.", "", "", "For the next rainy evening."][i] ||
        "",
      tier: i < 3 ? "High" : i < 5 ? "Medium" : "Low",
    })),
  },
};
const previewKey = "watchlist-preview-v1";

function read(): Snapshot {
  const saved: Snapshot | null = JSON.parse(localStorage.getItem(previewKey) || "null");
  if (!saved) return initial;
  // Preserve previews saved when the sample catalog used sequential IDs.
  return {
    ...saved,
    document: {
      ...saved.document,
      items: saved.document.items.map((i) =>
        catalog[i.id - 1]?.title === i.title ? { ...i, id: ids[i.id - 1] } : i,
      ),
    },
  };
}

export function previewSave(version: number, c: Command) {
  return navigator.locks.request(previewKey, () => {
    const state = read();
    if (state.version !== version) return { conflict: true, state };
    const document = change(state.document, c);
    if (["place", "watch", "restore"].includes(c.action) && document === state.document)
      return { conflict: true, state };
    const next = { version: version + 1, document };
    localStorage.setItem(previewKey, JSON.stringify(next));
    return { conflict: false, state: next };
  });
}

const services = ["MUBI", "Apple TV", "Prime Video", "Tubi", "Hulu", "Kanopy", "Netflix"].map(
  (name, i) => ({ name, id: i + 1 }),
);

export function preview(path: string) {
  if (path === "list") return read();
  if (path === "regions")
    return [
      { id: "US", name: "United States" },
      { id: "GB", name: "United Kingdom" },
      { id: "CA", name: "Canada" },
    ];
  if (path.startsWith("services/")) return path.endsWith("US") ? services : services.slice(1, 4);
  if (path.startsWith("search?"))
    return catalog.filter((t) =>
      t.title.toLowerCase().includes(decodeURIComponent(path.slice(9)).toLowerCase()),
    );
  const [, raw, region] = path.split("?")[0].split("-");
  const id = ids.indexOf(Number(raw)) + 1;
  if (path.startsWith("title/")) {
    const title = catalog[id - 1];
    if (!title || title.type !== path.slice(6).split("-")[0]) throw Error("Outside sample catalog");
    const rating = ratings[title.id];
    const runtime = [124, 50, 113, 101, 30, 145, 116, 155, 137, 52, 106, 58][id - 1];
    const genres = [
      ["Drama"],
      ["Drama", "Mystery"],
      ["Thriller"],
      ["Drama"],
      ["Comedy", "Drama"],
      ["Drama"],
      ["Science Fiction"],
      ["Science Fiction"],
      ["Science Fiction"],
      ["Mystery"],
      ["Romance"],
      ["Drama"],
    ][id - 1];
    return {
      title,
      runtime,
      genres,
      score: rating.score,
      classification: rating.certificates[region],
    };
  }
  if (!id) return { checked: Date.now(), offers: [] };

  const main = services[(id - 1) % 7];
  const offers: Offer[] =
    region === "US" ? [{ ...main, mode: samples[id - 1][4] }] : [{ ...services[2], mode: "rent" }];
  if (id === 1) offers.push({ ...services[2], mode: "rent" }, { ...services[1], mode: "buy" });
  return { checked: Date.now(), offers } satisfies Availability;
}
