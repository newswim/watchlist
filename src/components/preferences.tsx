import { useState, useEffect } from "react";
import type { Editor } from "@/hooks/use-watchlist";
import type { API } from "@/lib/api";
import { Select } from "./select";

type Option<T> = { name: string; id: T };

export function Preferences({
  api,
  country,
  services,
  save,
  close,
}: Editor & { api: API; country: string; services: number[] }) {
  const [region, setRegion] = useState(country);
  const [selected, setSelected] = useState(services);
  const [regions, setRegions] = useState<Option<string>[]>([]);
  const [options, setOptions] = useState<Option<number>[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    let stale = false;
    Promise.all([
      api.get<Option<string>[]>("regions"),
      region ? api.get<Option<number>[]>("services/" + region) : Promise.resolve([]),
    ])
      .then(([r, o]) => {
        if (!stale) {
          setRegions(r.sort((a, b) => a.name.localeCompare(b.name)));
          setOptions(o);
        }
      })
      .catch(() => {
        if (!stale) setError(true);
      });
    return () => {
      stale = true;
    };
  }, [api, region, retry]);
  const valid = selected.filter((id) => options?.some((o) => o.id === id));
  return (
    <>
      <label>
        Country
        <Select
          data-initial-focus
          value={region}
          onChange={(e) => {
            setRegion(e.target.value);
            setError(false);
            setOptions(undefined);
            setQuery("");
          }}
        >
          <option value="">Choose a country</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
      </label>
      {error ? (
        <button
          onClick={() => {
            setError(false);
            setRetry(retry + 1);
          }}
        >
          Could not load services · Retry
        </button>
      ) : region && options ? (
        <>
          <p>
            Choose subscriptions you already pay for. Free and ad-supported titles are always
            included in Watch tonight.
          </p>
          <input
            aria-label="Filter services"
            placeholder="Filter services"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="checks">
            {options
              .filter((s) => s.name.toLowerCase().includes(query.toLowerCase()))
              .map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={valid.includes(s.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, s.id]
                          : selected.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.name}
                </label>
              ))}
          </div>
          {valid.length < selected.length && (
            <p>Saving will clear subscriptions unavailable in this region.</p>
          )}
          <button
            className="primary"
            onClick={async () => {
              if (
                await save({
                  action: "preferences",
                  country: region,
                  services: valid,
                })
              )
                close();
            }}
          >
            Save services ({valid.length})
          </button>
        </>
      ) : null}
    </>
  );
}
