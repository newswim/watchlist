import { History } from "./history";
import { Release } from "./release";
import { Transfer } from "./transfer";
import { MetadataContext } from "./metadata";
import type { API } from "@/lib/api";
import { useLayoutEffect, useRef, useState } from "react";
import { inQueue, type Item, tiers, key, matches, eligible } from "@/lib/model";
import { useWatchlist } from "@/hooks/use-watchlist";
import { useOffers } from "@/hooks/use-offers";
import { Logo, ThemeToggle } from "./appearance";
import { Search } from "./search";
import { Credits } from "./credits";
import { Modal } from "./modal";
import { Detail } from "./detail";
import { Preferences } from "./preferences";
import { Toolbar } from "./toolbar";
import { RankedList } from "./ranked-list";

export function Shelf({ api }: { api: API }) {
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem("watchlist-density") === "compact";
    } catch {
      return false;
    }
  });
  const { state, error, busy, view, show, save, close, load, warn } = useWatchlist(api);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("All titles");
  const [history, setHistory] = useState(false);
  const [token, connect] = useState("");
  const [recent, remember] = useState<Item>();
  const { items: all = [], services = [], country = "" } = state?.document ?? {};
  const items = all.filter(inQueue);
  const watched = all.filter((i) => !inQueue(i));
  const undo =
    recent &&
    watched.find(
      (i) => key(i) === key(recent) && i.watchedOn === recent.watchedOn && i.note === recent.note,
    );
  const undoButton = useRef<HTMLButtonElement>(null);
  const restored = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (recent) undoButton.current?.focus();
    else if (restored.current) {
      document.getElementById(restored.current)?.focus();
      restored.current = null;
    }
  }, [recent]);
  const selected = all.find((i) => key(i) === view);
  const tonight = filter === "Watch tonight";
  const filtered = tonight || !!query || kind !== "All titles";
  const base = tiers.flatMap((t) =>
    items.filter(
      (i) => i.tier === t && matches(i, query) && (kind === "All titles" || i.type === kind),
    ),
  );
  const targets = history ? [] : base;
  const { get, refresh } = useOffers(
    api,
    country,
    selected && !targets.includes(selected) ? [selected, ...targets] : targets,
  );
  const visible = base.filter((i) => !tonight || eligible(get(key(i)) ?? undefined, services));

  const clear = () => {
    setFilter("All");
    setQuery("");
    setKind("All titles");
  };
  const choosingServices = view === "services" || view === "tonight";

  function chooseFilter(next: string) {
    if (next === "Watch tonight" && !country) show("tonight");
    else setFilter(next);
  }

  const alert = error && (
    <p role="alert">
      {error}{" "}
      <button
        onClick={() => {
          warn("");
          load();
        }}
      >
        Refresh
      </button>
    </p>
  );
  const pending = base.filter((i) => get(key(i)) === undefined).length,
    failed = base.filter((i) => get(key(i)) === null);
  const logout = api.client && (
    <button
      onClick={async () => {
        const { error } = await api.client!.auth.signOut({ scope: "local" });
        if (error) warn(error.message);
      }}
    >
      Sign out
    </button>
  );
  return (
    <MetadataContext.Provider value={{ api, country }}>
      <main className={compact ? "compact" : undefined}>
        <nav>
          <Logo />
          <div>
            {!api.client && <small className="sample">Sample data</small>}
            <button onClick={() => show("services")} disabled={!state}>
              {country || "Set country"} · Services
            </button>
            <ThemeToggle />
            {logout}
          </div>
        </nav>
        <header className="hero">
          <h1>
            {history ? "Watched" : "My watchlist"}
            <sup>{history ? watched.length : items.length}</sup>
          </h1>
          <button className="primary" onClick={() => show("add")} disabled={!state}>
            ＋ Add title
          </button>
        </header>
        {!view && alert}
        {state && (
          <>
            <div className="library">
              <button aria-pressed={!history} onClick={() => setHistory(false)}>
                Queue
              </button>
              <button aria-pressed={history} onClick={() => setHistory(true)}>
                Watched ({watched.length})
              </button>
              <button onClick={() => show("transfer")}>Import / export</button>
            </div>
            {undo && (
              <div className="notice" role="status">
                <span>{undo.title} marked watched.</span>
                <button
                  ref={undoButton}
                  disabled={busy}
                  onClick={async () => {
                    if (await save({ action: "restore", key: key(undo), note: undo.note })) {
                      restored.current = "entry-" + key(undo);
                      remember(undefined);
                      setHistory(false);
                      clear();
                    }
                  }}
                >
                  Undo
                </button>
                <button aria-label="Dismiss" onClick={() => remember(undefined)}>
                  ×
                </button>
              </div>
            )}
            {history ? (
              <History compact={compact} items={watched} show={show} />
            ) : (
              <>
                {items.length > 0 && (
                  <Toolbar
                    filter={filter}
                    setFilter={chooseFilter}
                    query={query}
                    setQuery={setQuery}
                    kind={kind}
                    setKind={setKind}
                    compact={compact}
                    setCompact={setCompact}
                  />
                )}
                {!country && items.length > 0 && (
                  <p className="setup">
                    <button onClick={() => show("services")}>Choose a country</button> to see where
                    to watch.
                  </p>
                )}
                {tonight && country && pending > 0 && (
                  <p role="status">Checking {pending} titles…</p>
                )}
                {failed.length > 0 && (
                  <p className="coverage" role="status">
                    Incomplete coverage · {failed.length} unverified.{" "}
                    <button onClick={() => failed.forEach((i) => void refresh(key(i)))}>
                      Retry
                    </button>
                  </p>
                )}
                {filtered && visible.length > 0 && (
                  <p className="hint">
                    <button onClick={clear}>Show full list to reorder ↗</button>
                  </p>
                )}
                <RankedList
                  visible={visible}
                  get={get}
                  services={services}
                  country={country}
                  compact={compact}
                  busy={busy}
                  filtered={filtered}
                  show={show}
                  save={save}
                />
                {!items.length ? (
                  <div className="empty">
                    <h2>What’s on your mind?</h2>
                    <p>
                      Save a movie or series, then choose your country to see where it’s streaming.
                    </p>
                    <button onClick={() => show("add")}>Add your first title</button>
                  </div>
                ) : (
                  !visible.length &&
                  (!tonight || !pending) && (
                    <div className="empty" role="status">
                      <h2>{failed.length ? "No confirmed matches" : "No matching titles"}</h2>
                      {tonight && base.length > 0 && (
                        <p>
                          {failed.length
                            ? "Some listings couldn’t be checked. Retry to see what’s available."
                            : "Nothing here is free or included with your services."}
                        </p>
                      )}
                      {tonight && base.length > 0 && !failed.length && (
                        <button onClick={() => show("services")}>Review services</button>
                      )}
                      <button onClick={clear}>Show all titles</button>
                    </div>
                  )
                )}
              </>
            )}
            {view && (
              <Modal
                busy={busy}
                title={
                  view === "transfer"
                    ? "Letterboxd CSV"
                    : view === "credits"
                      ? "Credits"
                      : selected?.title ||
                        (view === "add"
                          ? "Add a title"
                          : choosingServices
                            ? "Where you watch"
                            : "Title removed")
                }
                close={close}
              >
                {alert}
                {view === "transfer" ? (
                  <Transfer
                    api={api}
                    items={all}
                    save={save}
                    done={(watched) => {
                      clear();
                      setHistory(watched);
                      close();
                    }}
                  />
                ) : view === "credits" ? (
                  <Credits />
                ) : view === "add" ? (
                  <Search
                    api={api}
                    items={all}
                    open={show}
                    save={save}
                    close={() => {
                      setHistory(false);
                      clear();
                      close();
                    }}
                  />
                ) : choosingServices ? (
                  <Preferences
                    api={api}
                    services={services}
                    country={country}
                    save={save}
                    close={() => {
                      if (view === "tonight") setFilter("Watch tonight");
                      close();
                    }}
                  />
                ) : selected ? (
                  <Detail
                    key={key(selected)}
                    item={selected}
                    token={token}
                    connect={connect}
                    onWatched={remember}
                    onRestore={() => {
                      remember(undefined);
                      clear();
                      setHistory(false);
                    }}
                    availability={get(view)}
                    services={services}
                    country={country}
                    save={save}
                    close={close}
                    refresh={() => refresh(view)}
                  />
                ) : (
                  <p>This title was removed on another device.</p>
                )}
              </Modal>
            )}
          </>
        )}
        <footer>
          {api.client
            ? "Availability by JustWatch"
            : "Preview · Sample catalog and fictional listings · Stored in this browser"}
          <Release />
          <button onClick={() => show("credits")} disabled={!state}>
            Credits
          </button>
        </footer>
      </main>
    </MetadataContext.Provider>
  );
}
