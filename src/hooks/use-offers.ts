import { useState, useRef, useEffect, useMemo, useEffectEvent } from "react";
import { type Availability, type Item, day, key } from "../lib/model";
import type { API } from "../lib/api";
import pLimit from "p-limit";

function current(value: Availability | null | undefined, now: number) {
  return value && now - value.checked >= day ? undefined : value;
}

export function useOffers(api: API, country: string, items: Item[]) {
  const [results, set] = useState<Record<string, Availability | null>>({});
  const [now, tick] = useState(Date.now);
  const limit = useMemo(() => pLimit(4), []);
  const pending = useRef(new Map<string, Promise<void>>());
  const wanted = useRef(new Set<string>());
  // A queued check may start between a completed fetch and React's next render.
  const latest = useRef(results);
  const ids = items.map(key).join(",");
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  function get(id: string) {
    return current(results[id + "-" + country], now);
  }

  function lookup(k: string, force: boolean) {
    const existing = pending.current.get(k);
    if (existing) return existing;
    const request = limit(async () => {
      if (
        !force &&
        (!wanted.current.has(k) || current(latest.current[k], Date.now()) !== undefined)
      )
        return;
      const a = await api
        .get<Availability>("offers/" + k + (force ? "?refresh=1" : ""))
        .catch(() => null);
      latest.current = { ...latest.current, [k]: a };
      set(latest.current);
    }).finally(() => pending.current.delete(k));
    pending.current.set(k, request);
    return request;
  }

  function refresh(id: string) {
    const k = id + "-" + country;
    const existing = pending.current.get(k);
    if (existing) return existing;
    const next = { ...latest.current };
    delete next[k];
    latest.current = next;
    set(next);
    return lookup(k, true);
  }

  const loadMissing = useEffectEvent((k: string) => {
    if (current(latest.current[k], now) === undefined) void lookup(k, false);
  });
  useEffect(() => {
    const keys = new Set(country && ids ? ids.split(",").map((id) => id + "-" + country) : []);
    wanted.current = keys;
    for (const k of keys) loadMissing(k);
    return () => {
      keys.clear();
    };
  }, [country, ids, now]);
  return { get, refresh };
}
