import { useContext, useEffect, useRef, useState } from "react";
import type { Title } from "@/lib/model";
import { ratings, type Result } from "@/lib/mdblist";
import { authorize } from "@/lib/authorize-mdblist";
import { MetadataContext } from "./metadata";

async function personalScores(
  title: Pick<Title, "id" | "type">,
  token: string,
  signal: AbortSignal,
): Promise<Result> {
  const url = new URL(
    "https://api.mdblist.com/tmdb/" +
      (title.type === "movie" ? "movie" : "show") +
      "/" +
      title.id +
      "/",
  );
  url.searchParams.set("apikey", token);
  const res = await fetch(url, {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
  });
  if (res.status === 429) return { status: "limited" };
  if (res.status === 401 || res.status === 403) return { status: "expired" };
  if (!res.ok) return { status: "unavailable" };
  return { status: "connected", ...ratings.parse(await res.json()) };
}

export function Scores({
  title,
  token,
  connect,
}: {
  title: Title;
  token: string;
  connect: (key: string) => void;
}) {
  const { api } = useContext(MetadataContext)!;
  const [input, setInput] = useState("");
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<Result>();
  const [waiting, setWaiting] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const auth = useRef<AbortController | null>(null);
  useEffect(() => () => auth.current?.abort(), []);
  useEffect(() => {
    const abort = new AbortController();
    const request = token
      ? personalScores({ type: title.type, id: title.id }, token, abort.signal)
      : api.mdblist({ action: "scores", type: title.type, id: title.id });
    void request
      .catch((): Result => ({ status: "unavailable" }))
      .then((result) => {
        if (!abort.signal.aborted) setData(result);
      });
    return () => abort.abort();
  }, [api, title.id, title.type, token, retry]);

  function reload() {
    setData(undefined);
    setRetry((n) => n + 1);
  }

  async function link(disconnect: boolean) {
    const controller = new AbortController();
    auth.current = controller;
    setMessage("");
    setWorking(true);
    try {
      if (disconnect) {
        if (token) connect("");
        else if ((await api.mdblist({ action: "disconnect" })).status !== "disconnected")
          throw Error("Could not disconnect. Try again.");
      } else {
        setWaiting(true);
        await authorize(api, controller.signal, () => setWaiting(false));
      }
      if (!controller.signal.aborted) {
        panel.current?.hidePopover();
        reload();
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(error instanceof Error ? error.message : "Could not update the connection.");
    } finally {
      setWaiting(false);
      setWorking(false);
    }
  }

  const status = data?.status;
  const linked = !!token || status === "connected" || status === "expired" || status === "limited";
  const error =
    status === "expired"
      ? token
        ? "Check your MDBList key."
        : "Reconnect MDBList for scores."
      : status === "limited"
        ? "MDBList limit reached. Try again later."
        : status === "unavailable"
          ? "Scores unavailable."
          : "";

  function score(source: string, max: number) {
    const r =
      data?.status === "connected" ? data.ratings?.find((r) => r.source === source) : undefined;
    return r && r.value != null && r.value >= 0 && r.value <= max && r.votes !== 0
      ? r.value
      : undefined;
  }

  const lb = title.type === "movie" ? score("letterboxd", 5) : undefined;
  const rt = score("tomatoes", 100);
  return (
    <div className="scores">
      <div className="score-row">
        <div className="sources">
          {title.type === "movie" && (
            <a
              target="_blank"
              rel="noreferrer"
              href={"https://letterboxd.com/tmdb/" + title.id}
              title="Letterboxd"
              aria-label={lb == null ? "Letterboxd" : "Letterboxd " + lb.toFixed(1) + "/5"}
            >
              <span className="letterboxd-icon" aria-hidden="true" />
              {lb != null && <b>{lb.toFixed(1)}/5</b>}
            </a>
          )}
          <a
            target="_blank"
            rel="noreferrer"
            title="Rotten Tomatoes"
            aria-label={rt == null ? "Rotten Tomatoes" : "Rotten Tomatoes " + rt + "%"}
            href={"https://www.rottentomatoes.com/search?search=" + encodeURIComponent(title.title)}
          >
            <span className="tomato-icon" aria-hidden="true">
              🍅
            </span>
            {rt != null && <b>{rt}%</b>}
          </a>
        </div>
        <button
          className="score-info"
          popoverTarget="score-settings"
          aria-label="MDBList scores and settings"
          title="MDBList scores and settings"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="8.5" />
            <path d="M10 9v6M10 5v2" />
          </svg>
        </button>
      </div>
      {error ? (
        <small role="status">
          {error} <button onClick={reload}>Retry</button>
        </small>
      ) : status === "connected" && lb == null && rt == null ? (
        <small>No scores listed.</small>
      ) : null}
      <div
        popover="auto"
        ref={panel}
        id="score-settings"
        role="dialog"
        aria-label="MDBList settings"
        onToggle={(e) => {
          if (e.newState === "closed") setInput("");
        }}
      >
        <div className="score-heading">
          <strong>MDBList scores</strong>
          <button
            popoverTarget="score-settings"
            popoverTargetAction="hide"
            aria-label="Close score settings"
          >
            ×
          </button>
        </div>
        {linked && (
          <>
            <p>
              <a href="https://mdblist.com/" target="_blank" rel="noreferrer">
                Data via MDBList ↗
              </a>
            </p>
            <p>
              {token
                ? "This key lasts until you reload or sign out."
                : "Your Watchlist account uses this connection across devices."}
            </p>
            <button disabled={working} onClick={() => link(true)}>
              Disconnect MDBList
            </button>
            {!token && (
              <p>
                <a href="https://mdblist.com/preferences/#api" target="_blank" rel="noreferrer">
                  Manage access at MDBList ↗
                </a>
              </p>
            )}
          </>
        )}
        {!token && (status === "disconnected" || status === "expired") && (
          <>
            <p>
              Connect once for scores on all your devices. MDBList requires full read and write
              access. Watchlist only reads ratings for titles you open.
            </p>
            <button className="primary" disabled={working} onClick={() => link(false)}>
              {status === "expired" ? "Reconnect MDBList" : "Connect MDBList"}
            </button>
          </>
        )}
        {!linked && status === "disabled" && <strong>Connect MDBList for scores</strong>}
        {!linked && (status === "disabled" || status === "disconnected") && (
          <details open={status === "disabled"}>
            <summary>Use a temporary key</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!input.trim()) return;
                connect(input.trim());
                setData(undefined);
                setInput("");
                panel.current?.hidePopover();
              }}
            >
              <p>
                Use a{" "}
                <a href="https://mdblist.com/preferences/#api" target="_blank" rel="noreferrer">
                  personal API key ↗
                </a>{" "}
                for this tab only. It goes directly to MDBList with each title ID and clears on
                reload or sign-out.
              </p>
              <label>
                MDBList API key
                <input
                  type="password"
                  autoComplete="off"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
              </label>
              <button disabled={working || !input.trim()}>Show scores</button>
            </form>
          </details>
        )}
        {(!data || working) && (
          <small role="status">{working ? "Updating connection…" : "Checking connection…"}</small>
        )}
        {waiting && <button onClick={() => auth.current?.abort()}>Cancel connection</button>}
        {message && <p role="alert">{message}</p>}
        {status === "unavailable" && <button onClick={reload}>Retry connection</button>}
      </div>
    </div>
  );
}
