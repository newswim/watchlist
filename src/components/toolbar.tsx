import { persist } from "./appearance";
import { Select } from "./select";

type Props = {
  filter: string;
  setFilter: (value: string) => void;
  kind: string;
  setKind: (value: string) => void;
  query: string;
  setQuery: (value: string) => void;
  compact: boolean;
  setCompact: (value: boolean) => void;
};

export function Toolbar({
  filter,
  setFilter,
  kind,
  setKind,
  query,
  setQuery,
  compact,
  setCompact,
}: Props) {
  return (
    <div className="toolbar">
      <div>
        {["All", "Watch tonight"].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      <Select aria-label="Title type" value={kind} onChange={(e) => setKind(e.target.value)}>
        <option>All titles</option>
        <option value="movie">Movies</option>
        <option value="tv">Series</option>
      </Select>
      <input
        type="search"
        id="library-search"
        aria-label="Search saved"
        placeholder="Title, note, source"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button
        className="density"
        aria-label="Compact view"
        aria-pressed={compact}
        onClick={() => {
          setCompact(!compact);
          persist("watchlist-density", compact ? "comfortable" : "compact");
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M1 3h14M1 8h14M1 13h14" />
        </svg>
        Compact
      </button>
    </div>
  );
}
