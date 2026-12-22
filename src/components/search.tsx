import { useState, useEffect } from "react";
import type { Editor } from "@/hooks/use-watchlist";
import type { API } from "@/lib/api";
import { key, type Title, type Item } from "@/lib/model";
import { Poster, meta } from "./title";

export function Search({
  api,
  items,
  open,
  save,
  close,
}: Editor & { api: API; items: Item[]; open: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Title[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [chosen, setChosen] = useState<Title>();
  const [note, setNote] = useState("");
  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      if (query.trim())
        api
          .get<Title[]>("search?q=" + encodeURIComponent(query.trim()))
          .then((r) => {
            if (!stale) setResults(r);
          })
          .catch(() => {
            if (!stale) setError(true);
          });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [api, query, retry]);
  if (chosen)
    return (
      <>
        <button onClick={() => setChosen(undefined)}>← Results</button>
        <h2>{chosen.title}</h2>
        <small>{meta(chosen)}</small>
        <p>{chosen.overview}</p>
        <label>
          Note (optional)
          <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button
          className="primary"
          onClick={async () => {
            if (await save({ action: "add", title: chosen, note })) close();
          }}
        >
          Save to watchlist
        </button>
      </>
    );
  return (
    <>
      <input
        autoFocus
        type="search"
        aria-label="Search catalog"
        placeholder="Search movies and series"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setError(false);
          setResults(undefined);
        }}
      />
      {!api.client && <p>Sample catalog · Try Dune, Arrival, Past Lives or Dark.</p>}
      {error ? (
        <button
          onClick={() => {
            setError(false);
            setRetry(retry + 1);
          }}
        >
          Search unavailable · Retry
        </button>
      ) : query.trim() && !results ? (
        <p>Searching…</p>
      ) : results?.length === 0 ? (
        <p>No titles found.</p>
      ) : (
        results?.map((t) => {
          const saved = items.some((i) => key(i) === key(t));
          return (
            <button
              className="entry result"
              key={key(t)}
              onClick={() => {
                if (saved) open(key(t));
                else {
                  setNote("");
                  setChosen(t);
                }
              }}
            >
              <Poster t={t} />
              <span>
                <em>
                  {meta(t)} {saved && "· Saved ↗"}
                </em>
                <strong>{t.title}</strong>
                <small>{t.overview}</small>
              </span>
            </button>
          );
        })
      )}
    </>
  );
}
