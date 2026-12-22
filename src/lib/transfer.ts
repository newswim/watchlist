import Papa from "papaparse";
import { z } from "zod";
import type { API } from "./api.ts";
import { inQueue, key, tiers, type ImportedFilm, type Item, type Title } from "./model.ts";

export type Row = Record<string, string>;

export type Match = { label: string; issue?: string; film?: ImportedFilm };

const clean = (s: string) => s.normalize("NFKC").trim().toLowerCase();

const normalizeHeader = (s: string) => clean(s).replace(/[ _-]/g, "");

export function parseCSV(input: string) {
  const result = Papa.parse<Row>(input.replace(/^\uFEFF/, ""), {
    header: true,
    delimiter: ",",
    skipEmptyLines: "greedy",
    transformHeader: normalizeHeader,
    transform: (value) => value.trim(),
  });
  if (
    result.errors.length ||
    !result.meta.fields?.some((k) => ["tmdbid", "name", "title"].includes(k)) ||
    !result.data.length
  )
    throw Error("Use a watchlist or watched CSV with Name, Title or tmdbID.");
  if (result.data.length > 1000) throw Error("Choose up to 1,000 rows per import.");
  return result.data;
}

export async function resolveFilm(
  row: Row,
  watched: boolean,
  api: Pick<API, "get" | "details">,
): Promise<Match> {
  const name = row.title || row.name || "";
  const label = [name || row.tmdbid || "Untitled", row.year].filter(Boolean).join(" · ");
  const issue = (message: string) => ({ label, issue: message });
  if (row.type && !["movie", "film"].includes(clean(row.type))) return issue("Unsupported type");
  const date = row.watcheddate || null;
  if (
    watched &&
    date &&
    (!z.iso.date().safeParse(date).success || date > new Date().toLocaleDateString("sv-SE"))
  )
    return issue("Invalid watched date");
  try {
    let title: Title;
    if (row.tmdbid) {
      if (!/^[1-9]\d{0,9}$/.test(row.tmdbid)) return issue("Invalid TMDB ID");
      title = (await api.details("movie-" + row.tmdbid)).title;
      if (title.id !== Number(row.tmdbid) || title.type !== "movie") return issue("ID mismatch");
    } else {
      if (!name || !/^\d{4}$/.test(row.year)) return issue("Need title and year");
      const results = await api.get<Title[]>("search?q=" + encodeURIComponent(name));
      const matches = results.filter((t) => clean(t.title) === clean(name) && t.year === row.year);
      const films = matches.filter((t) => t.type === "movie");
      if (!films.length) return issue(matches.length ? "Series unsupported" : "No exact match");
      if (films.length > 1) return issue("Ambiguous film");
      title = films[0];
    }
    return { label, film: { ...title, type: "movie", watchedOn: watched ? date : undefined } };
  } catch {
    return issue("Lookup failed");
  }
}

export function previewMatches(matches: Match[], items: Item[]) {
  const seen = new Set(items.map(key));
  return matches.map((m) => {
    if (!m.film) return m;
    if (seen.has(key(m.film))) return { label: m.label, issue: "Duplicate" };
    seen.add(key(m.film));
    return m;
  });
}

export function exportFilms(items: Item[], watched: boolean) {
  const ordered = watched ? items : tiers.flatMap((t) => items.filter((i) => i.tier === t));
  const rows = ordered.filter((i) => i.type === "movie" && inQueue(i) !== watched);
  return Papa.unparse(
    {
      fields: ["tmdbID", "Title", "Year", ...(watched ? ["WatchedDate"] : [])],
      data: rows.map((i) => [i.id, i.title, i.year, ...(watched ? [i.watchedOn || ""] : [])]),
    },
    { escapeFormulae: true },
  );
}
