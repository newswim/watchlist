import { useEffect, useState } from "react";
import { z } from "zod";
import type { Title } from "@/lib/model";

const response = z.object({
  ratings: z.array(
    z.object({ source: z.string(), value: z.number().nullish(), votes: z.number().nullish() }),
  ),
});

export function Scores({
  title,
  token,
  connect,
}: {
  title: Title;
  token: string;
  connect: (key: string) => void;
}) {
  const [input, setInput] = useState("");
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<z.infer<typeof response>>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!token) return;
    const abort = new AbortController();
    const url = new URL(
      "https://api.mdblist.com/tmdb/" +
        (title.type === "movie" ? "movie" : "show") +
        "/" +
        title.id +
        "/",
    );
    url.searchParams.set("apikey", token);
    fetch(url, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]),
    })
      .then(async (r) => {
        if (!r.ok) {
          if (!abort.signal.aborted)
            setError(
              [401, 403].includes(r.status)
                ? "Check your MDBList key."
                : r.status === 429
                  ? "MDBList limit reached. Try again later."
                  : "Scores unavailable.",
            );
          return;
        }
        const parsed = response.parse(await r.json());
        if (!abort.signal.aborted) setData(parsed);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError("Scores unavailable.");
      });
    return () => abort.abort();
  }, [title.id, title.type, token, retry]);
  const score = (source: string, max: number) => {
    const r = data?.ratings.find((r) => r.source === source);
    return r && r.value != null && r.value >= 0 && r.value <= max && r.votes !== 0
      ? r.value
      : undefined;
  };
  const lb = score("letterboxd", 5);
  const rt = score("tomatoes", 100);
  return (
    <div className="scores">
      <div className="sources">
        {title.type === "movie" && (
          <a target="_blank" rel="noreferrer" href={"https://letterboxd.com/tmdb/" + title.id}>
            Letterboxd {lb != null && <b>{lb.toFixed(1)}/5 </b>}↗
          </a>
        )}
        <a
          target="_blank"
          rel="noreferrer"
          href={"https://www.rottentomatoes.com/search?search=" + encodeURIComponent(title.title)}
        >
          Rotten Tomatoes {rt != null && <b>{rt}% </b>}↗
        </a>
      </div>
      {token ? (
        <small>
          {error ? (
            <>
              {error}{" "}
              <button
                onClick={() => {
                  setError("");
                  setRetry(retry + 1);
                }}
              >
                Retry
              </button>
            </>
          ) : !data ? (
            "Loading scores… "
          ) : (
            <>
              {lb == null && rt == null && "No scores listed. "}
              <a href="https://mdblist.com/" target="_blank" rel="noreferrer">
                Data via MDBList
              </a>{" "}
            </>
          )}
          <button
            onClick={() => {
              connect("");
              setData(undefined);
              setError("");
            }}
          >
            Disconnect MDBList
          </button>
        </small>
      ) : (
        <details>
          <summary>Connect MDBList for scores</summary>
          <p>
            Use your{" "}
            <a href="https://mdblist.com/preferences/" target="_blank" rel="noreferrer">
              personal API key ↗
            </a>
            . This tab sends the key and the title ID directly to MDBList when you open details.
            Reload or sign out to forget the key.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (input.trim()) {
                connect(input.trim());
                setInput("");
              }
            }}
          >
            <label>
              MDBList API key
              <input
                type="password"
                autoComplete="off"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
            </label>
            <button disabled={!input.trim()} className="primary">
              Show scores
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
