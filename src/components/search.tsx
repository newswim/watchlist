import { Metadata } from "./metadata";
import { useState, useEffect } from "react";
import type { Editor } from "@/hooks/use-watchlist";
import type { API } from "@/lib/api";
import { key, type Title, type Item } from "@/lib/model";
import { Poster } from "./title";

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
  const [source, setSource] = useState("");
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
  if (chosen) {
    const existing = items.find((item) => key(item) === key(chosen));

    const replaceNote = !!note.trim() && note !== existing?.note;
    const replaceSource = !!source.trim() && source.trim() !== existing?.source;
    const fields = replaceSource ? (replaceNote ? "note and source" : "source") : "note";

    async function add() {
      if (chosen && !existing && (await save({ action: "add", title: chosen, source, note })))
        close();
    }

    return (
      <>
        <button onClick={() => setChosen(undefined)}>← Results</button>
        <h2>{chosen.title}</h2>
        <small>
          <Metadata title={chosen} />
        </small>
        <p>{chosen.overview}</p>
        <label>
          Note (optional)
          <textarea
            autoFocus
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <label>
          Recommended by (optional)
          <input
            maxLength={150}
            value={source}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) void add();
            }}
            placeholder="Person, podcast or publication"
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        {existing ? (
          <>
            <p role="status">
              This title was saved elsewhere. <br />
              Saved note · {existing.note || "None"}
              <br />
              Saved source · {existing.source || "None"}
            </p>
            <div className="actions">
              <button onClick={close}>Keep saved {fields}</button>
              {(replaceNote || replaceSource) && (
                <button
                  className="primary"
                  onClick={async () => {
                    if (
                      await save({
                        action: "edit",
                        key: key(existing),
                        source: source.trim() || existing.source,
                        note: note.trim() ? note : existing.note,
                      })
                    )
                      close();
                  }}
                >
                  Replace saved {fields}
                </button>
              )}
            </div>
          </>
        ) : (
          <button className="primary" onClick={add}>
            Save to watchlist
          </button>
        )}
      </>
    );
  }
  return (
    <>
      <input
        autoFocus
        data-initial-focus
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
        <p role="status">Searching…</p>
      ) : results?.length === 0 ? (
        <p role="status">No titles found.</p>
      ) : (
        results?.map((t) => {
          const saved = items.find((i) => key(i) === key(t));
          return (
            <button
              className="entry result"
              key={key(t)}
              onClick={() => {
                if (saved) open(key(t));
                else {
                  setNote("");
                  setSource("");
                  setChosen(t);
                }
              }}
            >
              <Poster t={t} />
              <span>
                <em>
                  <Metadata title={t} />{" "}
                  {saved && (saved.watchedOn !== undefined ? "· Watched ↗" : "· Saved ↗")}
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
