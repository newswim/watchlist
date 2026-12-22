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
const catalog: Title[] = samples.map(([title, year, type, overview], i) => ({
  title,
  year,
  type,
  overview,
  id: i + 1,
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
  return JSON.parse(localStorage.getItem(previewKey) || "null") ?? initial;
}

export function previewSave(version: number, c: Command) {
  return navigator.locks.request(previewKey, () => {
    const state = read();
    if (state.version !== version) return { conflict: true, state };
    const next = { version: version + 1, document: change(state.document, c) };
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
  const id = Number(raw);
  const main = services[(id - 1) % 7];
  const offers: Offer[] =
    region === "US" ? [{ ...main, mode: samples[id - 1][4] }] : [{ ...services[2], mode: "rent" }];
  if (id === 1) offers.push({ ...services[2], mode: "rent" }, { ...services[1], mode: "buy" });
  return { checked: Date.now(), offers } satisfies Availability;
}
