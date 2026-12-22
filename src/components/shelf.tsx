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
              <button onClick={() => show("services")}>Choose a country</button> to see where to
              watch.
            </p>
          )}
          {tonight && country && pending > 0 && <p role="status">Checking {pending} titles…</p>}
          {failed.length > 0 && (
            <p className="coverage" role="status">
              Incomplete coverage · {failed.length} unverified.{" "}
              <button onClick={() => failed.forEach((i) => void refresh(key(i)))}>Retry</button>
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
              <p>Save a movie or series, then choose your country to see where it’s streaming.</p>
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
          {view && (
            <Modal
              busy={busy}
              title={
                view === "credits"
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
