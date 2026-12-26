import { useState, useEffect, useRef } from "react";
import pLimit from "p-limit";
import type { Save } from "@/hooks/use-watchlist";
import type { API } from "@/lib/api";
import { inQueue, type Item } from "@/lib/model";
import { parseCSV, resolveFilm, previewMatches, exportFilms, type Match } from "@/lib/transfer";

function download(items: Item[], watched: boolean) {
  const link = document.createElement("a");
  link.download = watched ? "watched.csv" : "watchlist.csv";
  link.href = URL.createObjectURL(
    new Blob([exportFilms(items, watched)], { type: "text/csv;charset=utf-8" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Transfer({
  items,
  api,
  save,
  done,
}: {
  items: Item[];
  api: API;
  save: Save;
  done: (watched: boolean) => void;
}) {
  const [watched, setWatched] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const rows = previewMatches(matches, items);
  const films = rows.flatMap((r) => (r.film ? [r.film] : []));
  const skipped = items.filter((i) => i.type === "tv").length;

  async function read(file: File, toHistory: boolean) {
    const id = ++request.current;
    setMatches([]);
    setError("");
    setProgress("Reading file…");
    try {
      if (file.size > 2000000) throw Error("Choose a CSV smaller than 2 MB.");
      const records = parseCSV(await file.text());
      const limit = pLimit(3);
      let count = 0;
      const resolved = await Promise.all(
        records.map((row) =>
          limit(async () => {
            if (request.current !== id) return { label: "Cancelled" };
            const match = await resolveFilm(row, toHistory, api);
            if (request.current === id) {
              count += 1;
              setProgress("Checked " + count + " of " + records.length);
            }
            return match;
          }),
        ),
      );
      if (request.current === id) setMatches(resolved);
    } catch (e) {
      if (request.current === id) setError(e instanceof Error ? e.message : "Could not read file.");
    } finally {
      if (request.current === id) setProgress("");
    }
  }

  return (
    <div className="transfer">
      <p>
        Movies only. One row per title using the last logged date. Ratings and notes stay private.
        Import checks film IDs or title and year against{" "}
        {api.client ? "TMDB" : "the sample catalog"}. Existing entries are skipped. Up to 1,000 rows
        and 2 MB per file.
      </p>
      <h3>Import into</h3>
      <div className="library">
        {["Queue", "Watched"].map((name, i) => (
          <button
            key={name}
            disabled={!!progress}
            aria-pressed={watched === !!i}
            onClick={() => {
              const toHistory = name === "Watched";
              if (watched === toHistory) return;
              setWatched(toHistory);
              const file = picker.current?.files?.[0];
              if (file) void read(file, toHistory);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {watched && (
        <small>Only WatchedDate sets the viewing date. A list entry’s Date is ignored.</small>
      )}
      <label>
        Choose CSV
        <input
          ref={picker}
          type="file"
          accept=".csv,text/csv"
          disabled={!!progress}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void read(file, watched);
            else {
              setMatches([]);
              setError("");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {progress && <p role="status">{progress}</p>}
      {rows.length > 0 && (
        <>
          <p role="status">
            {films.length} matched · {rows.length - films.length} skipped
          </p>
          <ol className="matches">
            {rows.map((row, i) => (
              <li key={i}>
                {row.label} —{" "}
                {row.film
                  ? [row.film.title, row.film.year, row.film.watchedOn].filter(Boolean).join(" · ")
                  : row.issue}
              </li>
            ))}
          </ol>
          <button
            className="primary"
            disabled={!films.length}
            onClick={async () => {
              if (await save({ action: "import", films })) done(watched);
            }}
          >
            Import {films.length} to {watched ? "watched" : "queue"}
          </button>
        </>
      )}
      <h3>Export movies</h3>
      {skipped > 0 && <p>{skipped} series excluded from exports.</p>}
      {["watchlist.csv", "watched.csv"].map((name, i) => (
        <button
          key={name}
          disabled={!items.some((t) => t.type === "movie" && inQueue(t) !== !!i)}
          onClick={() => download(items, !!i)}
        >
          ↓ {name}
        </button>
      ))}
    </div>
  );
}
