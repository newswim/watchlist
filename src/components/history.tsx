import { Metadata } from "./metadata";
import { Recommendation } from "./recommendation";
import { key, matches, matchingViewing, viewingLog, type Item } from "@/lib/model";
import { Poster } from "./title";

function ReviewSnippet({ reflection, query }: { reflection: string; query: string }) {
  const term = query.trim();
  const index = reflection.toLowerCase().indexOf(term.toLowerCase());
  if (!term || index < 0) return <small className="reflection-preview">{reflection}</small>;
  return (
    <small className="reflection-preview match-line">
      {index > 12 ? "…" : ""}
      {reflection.slice(Math.max(0, index - 12), index)}
      <mark>{reflection.slice(index, index + term.length)}</mark>
      {reflection.slice(index + term.length, index + term.length + 18)}
      {reflection.length > index + term.length + 18 ? "…" : ""}
    </small>
  );
}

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
          placeholder="Title, notes or source"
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
          {rows.map((i) => {
            const log = viewingLog(i);
            const review = matchingViewing(i, query);
            return (
              <button className="entry history-row" key={key(i)} onClick={() => show(key(i))}>
                {!compact && <Poster t={i} />}
                <span>
                  <em>
                    <Metadata title={i} />
                  </em>
                  <strong>{i.title}</strong>
                  <span className="review-line">
                    {review.stars && <span className="my-score">My rating ★ {review.stars}/5</span>}
                    {log.length > 1 && <span>{log.length} viewings</span>}
                  </span>
                  {review.reflection && (!compact || query.trim()) && (
                    <ReviewSnippet reflection={review.reflection} query={query} />
                  )}
                  <Recommendation item={i} query={query} compact={compact} />
                </span>
                <time dateTime={review.date || undefined}>
                  {review.date
                    ? new Date(review.date + "T00:00:00").toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : "Date unknown"}
                </time>
              </button>
            );
          })}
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
