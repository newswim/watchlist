import { Metadata } from "./metadata";
import { Recommendation } from "./recommendation";
import { key, matches, type Item } from "@/lib/model";
import { Poster } from "./title";

export function History({
  items,
  query,
  setQuery,
  show,
  compact,
}: {
  items: Item[];
  query: string;
  setQuery: (query: string) => void;
  show: (id: string) => void;
  compact: boolean;
}) {
  const rows = items
    .filter((i) => matches(i, query))
    .sort((a, b) => (b.watchedOn ?? "").localeCompare(a.watchedOn ?? ""));
  return (
    <>
      {items.length > 0 && (
        <input
          type="search"
          placeholder="Title, note or source"
          id="library-search"
          aria-label="Search watched"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {rows.length ? (
        <section className="history">
          <h3>
            Watched <span>{rows.length}</span>
          </h3>
          {rows.map((i) => (
            <button className="entry history-row" key={key(i)} onClick={() => show(key(i))}>
              {!compact && <Poster t={i} />}
              <span>
                <em>
                  <Metadata title={i} />
                </em>
                <strong>{i.title}</strong>
                <Recommendation item={i} query={query} compact={compact} />
              </span>
              <time dateTime={i.watchedOn || undefined}>
                {i.watchedOn
                  ? new Date(i.watchedOn + "T00:00:00").toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })
                  : "Date unknown"}
              </time>
            </button>
          ))}
        </section>
      ) : (
        <div className="empty">
          <h2>{items.length ? "No matches" : "No watched titles yet"}</h2>
          <p>
            {items.length
              ? "Try a different title or note."
              : "Open a saved title and choose Mark watched to move it here."}
          </p>
        </div>
      )}
    </>
  );
}
