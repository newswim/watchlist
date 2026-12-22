import type { API } from "@/lib/api";
import { useState } from "react";
import { tiers, key, matches, eligible } from "@/lib/model";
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
  const { items = [], services = [], country = "" } = state?.document ?? {};
  const tonight = filter === "Watch tonight";
  const filtered = tonight || !!query || kind !== "All titles";
  const base = tiers.flatMap((t) =>
    items.filter(
      (i) => i.tier === t && matches(i, query) && (kind === "All titles" || i.type === kind),
    ),
  );
  const { get, refresh } = useOffers(api, country, base);
  const visible = base.filter((i) => !tonight || eligible(get(key(i)) ?? undefined, services));
  const selected = items.find((i) => key(i) === view);
  const clear = () => {
    setFilter("All");
    setQuery("");
    setKind("All titles");
  };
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
          My watchlist<sup>{items.length}</sup>
        </h1>
        <button className="primary" onClick={() => show("add")} disabled={!state}>
          ＋ Add title
        </button>
      </header>
      {!view && alert}
      {state && (
        <>
          <Toolbar
            filter={filter}
            setFilter={setFilter}
            query={query}
            setQuery={setQuery}
            kind={kind}
            setKind={setKind}
            compact={compact}
            setCompact={setCompact}
          />
          {!country ? (
            <p>
              <button onClick={() => show("services")}>Choose a country</button> to see where to
              watch.
            </p>
          ) : (
            <>
              {tonight && pending > 0 && <p>Checking {pending} titles…</p>}
              {!!failed.length && (
                <p>
                  Incomplete coverage · {failed.length} unverified.{" "}
                  <button onClick={() => failed.forEach((i) => void refresh(key(i)))}>Retry</button>
                </p>
              )}
            </>
          )}
          {filtered && (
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
          {!visible.length && (!tonight || !pending) && (
            <div className="empty">
              <h2>{items.length ? "No matching titles" : "What’s on your mind?"}</h2>
              <button onClick={items.length ? clear : () => show("add")}>
                {items.length ? "Show all titles" : "Add your first title"}
              </button>
            </div>
          )}
          {view && (
            <Modal
              title={
                view === "credits"
                  ? "Credits"
                  : selected?.title ||
                    (view === "add"
                      ? "Add a title"
                      : view === "services"
                        ? "Where you watch"
                        : "Title removed")
              }
              close={close}
            >
              {alert}
              {view === "credits" ? (
                <Credits />
              ) : view === "add" ? (
                <Search
                  api={api}
                  items={items}
                  open={show}
                  save={save}
                  close={() => {
                    clear();
                    close();
                  }}
                />
              ) : view === "services" ? (
                <Preferences
                  api={api}
                  services={services}
                  country={country}
                  save={save}
                  close={close}
                />
              ) : selected ? (
                <Detail
                  item={selected}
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
        <button onClick={() => show("credits")} disabled={!state}>
          Credits
        </button>
      </footer>
    </main>
  );
}
