import { Select } from "./select";
import { sorts, defaults, type Sort } from "@/lib/queue";
import type { Service } from "@/lib/model";

type Props = {
  sort: Sort;
  setSort: (sort: Sort) => void;
  filters: typeof defaults;
  update: (filters: typeof defaults) => void;
  open: boolean;
  toggle: () => void;
  genres: string[];
  providers: Service[];
  total: number;
  matches: number;
  checking: boolean;
  incomplete: boolean;
  filtered: boolean;
  choose?: () => void;
};

export function QueueTools({
  sort,
  setSort,
  filters,
  update,
  open,
  toggle,
  genres,
  providers,
  choose,
  total,
  matches,
  checking,
  incomplete,
  filtered,
}: Props) {
  const count = Object.values(filters).filter(Boolean).length;
  const service = providers.find((p) => p.id === filters.provider)?.name;
  const summary = [
    filters.minutes ? "Up to " + filters.minutes + " min" : "",
    filters.genre,
    service,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <div className="queue-tools">
        <Select
          id="queue-sort"
          aria-label="Sort by"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          {sorts.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <button aria-expanded={open} aria-controls="queue-filters" onClick={toggle}>
          Filters{count ? " · " + count : ""}
        </button>
        <button className="pick" onClick={choose} disabled={!choose}>
          Pick for me
        </button>
      </div>
      <div role="status" className="match-count" aria-atomic="true">
        {(open || filtered) && (
          <>
            <b>
              {checking
                ? "Checking matches…"
                : (incomplete ? "Confirmed " : "Showing ") +
                  matches +
                  " of " +
                  total +
                  (total === 1 ? " title" : " titles")}
            </b>
            {!open && summary && <span>{summary}</span>}
            {open && service && service.length > 18 && <span>{service}</span>}
          </>
        )}
      </div>
      <div id="queue-filters" hidden={!open}>
        <label>
          Runtime
          <Select
            aria-label="Runtime"
            value={filters.minutes}
            onChange={(e) => update({ ...filters, minutes: Number(e.target.value) })}
          >
            <option value="0">Any length</option>
            {[30, 60, 90, 120, 150, 180].map((m) => (
              <option key={m} value={m}>
                Up to {m} min
              </option>
            ))}
          </Select>
        </label>
        <label>
          Genre
          <Select
            aria-label="Genre"
            value={filters.genre}
            onChange={(e) => update({ ...filters, genre: e.target.value })}
          >
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </Select>
        </label>
        <div className="provider-filter">
          <label htmlFor="service-filter">Streaming service</label>
          <Select
            id="service-filter"
            value={filters.provider}
            onChange={(e) => update({ ...filters, provider: Number(e.target.value) })}
          >
            <option value="0">All services</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <button
          disabled={!count}
          onClick={() => {
            update(defaults);
            document.getElementById("queue-sort")?.focus();
          }}
        >
          Reset filters
        </button>
        <small>Series use episode length. Runtime and genre filters exclude unknown values.</small>
      </div>
    </>
  );
}
