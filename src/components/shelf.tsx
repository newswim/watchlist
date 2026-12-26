import { QueueTools } from "./queue-tools";
import { defaults, filterQueue, sorted, pick, streaming, type Sort } from "@/lib/queue";
import { useQueueDetails } from "@/hooks/use-queue-details";
import { History } from "./history";
import { Release } from "./release";
import { Transfer } from "./transfer";
import { MetadataContext } from "./metadata";
import type { API } from "@/lib/api";
import { useLayoutEffect, useRef, useState } from "react";
import { inQueue, type Item, type Service, tiers, key, matches, viewingLog } from "@/lib/model";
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
  const { state, error, busy, moving, view, show, save, close, load, warn } = useWatchlist(api);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [notice, setNotice] = useState("");
  const [chosenService, selectService] = useState<Service>();
  const focusSearch = useRef(false);
  useLayoutEffect(() => {
    if (!view && focusSearch.current) {
      focusSearch.current = false;
      document.getElementById("library-search")?.focus();
    }
  }, [view]);

  function afterEdit(item: Item) {
    if (!matches(item, history ? historyQuery : query)) {
      focusSearch.current = true;
      setNotice(item.title + " saved. It no longer matches your search.");
    }
  }

  const [kind, setKind] = useState("All titles");
  const [sort, setSort] = useState<Sort>("My priorities");
  const [filters, setFilters] = useState(defaults);
  const [expanded, toggle] = useState(false);
  const [history, setHistory] = useState(false);
  const [token, connect] = useState("");
  const [recent, remember] = useState<Item>();
  const { items: all = [], services = [], country = "" } = state?.document ?? {};
  const items = all.filter(inQueue);
  const watched = all.filter((i) => !inQueue(i));
  const undo =
    recent &&
    watched.find(
      (i) =>
        key(i) === key(recent) &&
        i.note === recent.note &&
        viewingLog(i).length === 1 &&
        viewingLog(i).every((v) => {
          const original = viewingLog(recent)[0];
          return (
            original?.id === v.id &&
            original.date === v.date &&
            original.stars === v.stars &&
            original.reflection === v.reflection
          );
        }),
    );
  const undoButton = useRef<HTMLButtonElement>(null);
  const restored = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (recent) undoButton.current?.focus();
  }, [recent]);
  useLayoutEffect(() => {
    if (restored.current) {
      document.getElementById(restored.current)?.focus();
      restored.current = null;
    }
  }, [recent, history]);
  const selected = all.find((i) => key(i) === view);
  const tonight = filter === "Watch tonight";
  const custom = sort === "My priorities";
  const filtered =
    tonight || !!query || kind !== "All titles" || Object.values(filters).some(Boolean);
  const needsDetails =
    !!filters.minutes || !!filters.genre || sort === "Runtime" || sort === "TMDB rating";
  const details = useQueueDetails(api, items, country, !history && (expanded || needsDetails));
  const base = tiers.flatMap((t) =>
    items.filter(
      (i) => i.tier === t && matches(i, query) && (kind === "All titles" || i.type === kind),
    ),
  );
  const targets = history ? [] : expanded || filters.provider ? items : base;
  const { get, refresh } = useOffers(
    api,
    country,
    selected && !targets.includes(selected) ? [selected, ...targets] : targets,
  );
  const providers = new Map<number, Service>(
    items.flatMap(
      (i) =>
        get(key(i))
          ?.offers.filter(streaming)
          .map((o) => [o.id, o] as const) ?? [],
    ),
  );
  if (chosenService && filters.provider === chosenService.id && !providers.has(chosenService.id))
    providers.set(chosenService.id, chosenService);
  const genres = new Set(Object.values(details.data).flatMap((d) => d?.genres ?? []));
  if (filters.genre) genres.add(filters.genre);
  const provider = country ? filters.provider : 0;
  const visible = sorted(
    filterQueue(base, { ...filters, provider }, details.data, get, tonight, services),
    sort,
    details.data,
  );
  const checking = needsDetails && details.loading;
  const availabilityFilter = tonight || !!provider;

  const clear = () => {
    setNotice("");
    setHistoryQuery("");
    setFilters(defaults);
    setSort("My priorities");
    setFilter("All");
    setQuery("");
    setKind("All titles");
  };

  function resetQueue() {
    clear();
    document.getElementById("queue-sort")?.focus();
  }

  const choosingServices = view === "services" || view === "tonight";

  function chooseFilter(next: string) {
    if (next === "Watch tonight" && !country) show("tonight");
    else setFilter(next);
  }

  const renderAlert = (shortcut?: React.ReactNode) =>
    error && (
      <p role="alert">
        {error} {shortcut}
        <button
          onClick={() => {
            warn("");
            load();
          }}
        >
          Refresh list
        </button>
      </p>
    );
  const pending = country ? base.filter((i) => get(key(i)) === undefined).length : 0,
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
    <MetadataContext.Provider value={{ api, country, queue: details.data }}>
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
        {!view && renderAlert()}
        {state && (
          <>
            <div className="library">
              <button
                aria-pressed={!history}
                onClick={() => {
                  setHistory(false);
                  setHistoryQuery("");
                  setNotice("");
                }}
              >
                Queue
              </button>
              <button
                aria-pressed={history}
                onClick={() => {
                  setHistory(true);
                  setNotice("");
                }}
              >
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
            <div role="status" className="edit-status">
              {notice}
            </div>
            {history ? (
              <History
                compact={compact}
                items={watched}
                show={show}
                query={historyQuery}
                setQuery={(v) => {
                  setHistoryQuery(v);
                  setNotice("");
                }}
              />
            ) : (
              <>
                {items.length > 0 && (
                  <Toolbar
                    filter={filter}
                    setFilter={chooseFilter}
                    query={query}
                    setQuery={(v) => {
                      setQuery(v);
                      setNotice("");
                    }}
                    kind={kind}
                    setKind={setKind}
                    compact={compact}
                    setCompact={setCompact}
                  />
                )}
                {items.length > 0 && (
                  <QueueTools
                    sort={sort}
                    setSort={setSort}
                    filters={filters}
                    update={(next) => {
                      selectService(providers.get(next.provider));
                      setFilters(next);
                    }}
                    total={items.length}
                    matches={visible.length}
                    filtered={filtered}
                    checking={checking || (availabilityFilter && pending > 0)}
                    incomplete={
                      !!((filters.genre || filters.minutes) && details.failed) ||
                      (availabilityFilter && failed.length > 0)
                    }
                    open={expanded}
                    toggle={() => toggle(!expanded)}
                    genres={[...genres].sort()}
                    providers={[...providers.values()].sort((a, b) => a.name.localeCompare(b.name))}
                    choose={
                      visible.length && !checking && !(availabilityFilter && pending)
                        ? () => {
                            const selection = pick(visible);
                            if (selection) show(key(selection));
                          }
                        : undefined
                    }
                  />
                )}
                {details.loading && <p role="status">Checking title details…</p>}
                {!!details.failed && (
                  <p className="coverage" role="status">
                    {details.failed} title details unavailable.{" "}
                    <button onClick={details.retry}>Retry details</button>
                  </p>
                )}
                {!country && items.length > 0 && (
                  <p className="setup">
                    <button onClick={() => show("services")}>Choose a country</button> to see where
                    to watch.
                  </p>
                )}
                {(availabilityFilter || expanded || retrying) && country && pending > 0 && (
                  <div className="listing-progress">
                    <progress
                      aria-label="Listings checked"
                      value={base.length - pending}
                      max={base.length}
                    />
                    <small>
                      Checking listings · {base.length - pending} of {base.length}
                    </small>
                  </div>
                )}
                {(failed.length > 0 || retrying) && (
                  <p className="coverage" role="status">
                    {!retrying && <>Incomplete coverage · {failed.length} unverified. </>}
                    <button
                      aria-disabled={retrying}
                      onClick={async (event) => {
                        if (retrying) return;
                        const trigger = event.currentTarget;
                        setRetrying(true);
                        await Promise.all(failed.map((i) => refresh(key(i))));
                        if (document.activeElement === trigger)
                          document.getElementById("queue-sort")?.focus();
                        setRetrying(false);
                      }}
                    >
                      {retrying ? "Retrying listings…" : "Retry"}
                    </button>
                  </p>
                )}
                {(filtered || !custom) && visible.length > 0 && (
                  <p className="hint">
                    <button onClick={resetQueue}>Show full list to reorder ↗</button>
                  </p>
                )}
                <RankedList
                  moving={moving}
                  version={state.version}
                  blocked={!!view}
                  visible={visible}
                  query={query}
                  get={get}
                  services={services}
                  country={country}
                  compact={compact}
                  busy={busy}
                  provider={provider}
                  sort={sort}
                  filtered={filtered || !custom}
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
                  !checking &&
                  (!availabilityFilter || !pending) && (
                    <div className="empty" role="status">
                      <h2>
                        {failed.length || details.failed
                          ? "No confirmed matches"
                          : provider
                            ? "No matching titles on " + providers.get(provider)?.name
                            : "No matching titles"}
                      </h2>
                      {tonight &&
                        !provider &&
                        !filters.minutes &&
                        !filters.genre &&
                        base.length > 0 && (
                          <p>
                            {failed.length
                              ? "Some listings couldn’t be checked. Retry to see what’s available."
                              : "Nothing here is free or included with your services."}
                          </p>
                        )}
                      {tonight && base.length > 0 && !failed.length && (
                        <button onClick={() => show("services")}>Review services</button>
                      )}
                      <button onClick={resetQueue}>Show all titles</button>
                    </div>
                  )
                )}
              </>
            )}
            {selected ? (
              <Detail
                historyQuery={history ? historyQuery : ""}
                key={key(selected)}
                item={selected}
                saving={busy}
                renderAlert={renderAlert}
                token={token}
                connect={connect}
                onWatched={remember}
                onSaved={afterEdit}
                onRestore={() => {
                  restored.current = "entry-" + key(selected);
                  remember(undefined);
                  clear();
                  setNotice(selected.title + " marked unwatched and returned to your queue.");
                  setHistory(false);
                }}
                availability={get(key(selected))}
                services={services}
                country={country}
                save={save}
                close={close}
                refresh={() => refresh(key(selected))}
              />
            ) : (
              view && (
                <Modal
                  busy={busy}
                  title={
                    view === "transfer"
                      ? "Letterboxd CSV"
                      : view === "credits"
                        ? "Credits"
                        : view === "add"
                          ? "Add a title"
                          : choosingServices
                            ? "Where you watch"
                            : "Title removed"
                  }
                  close={close}
                >
                  {renderAlert()}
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
                        setFilters((f) => ({ ...f, provider: 0 }));
                        if (view === "tonight") setFilter("Watch tonight");
                        close();
                      }}
                    />
                  ) : (
                    <p>This title was removed on another device.</p>
                  )}
                </Modal>
              )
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
