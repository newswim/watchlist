import { useState, useEffect, useMemo, useEffectEvent } from "react";
import { type Availability, type Item, day, key } from "../lib/model";
import type { API } from "../lib/api";
import pLimit from "p-limit";

export function useOffers(api: API, country: string, items: Item[]) {
  const [results, set] = useState<Record<string, Availability | null>>({});
  const [now, tick] = useState(Date.now);
  const limit = useMemo(() => pLimit(4), []);
  const ids = items.map(key).join(",");
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  function get(id: string) {
    const a = results[id + "-" + country];
    return a && now - a.checked >= day ? undefined : a;
  }

  async function refresh(id: string, force = true) {
    const k = id + "-" + country;
    const a = await api
      .get<Availability>("offers/" + k + (force ? "?refresh=1" : ""))
      .catch(() => null);
    set((old) => ({ ...old, [k]: a }));
  }

  const loadMissing = useEffectEvent((id: string) => {
    if (get(id) === undefined) return refresh(id, false);
  });
  useEffect(() => {
    if (!country || !ids) return;
    let stopped = false;
    for (const id of ids.split(",")) void limit(() => (stopped ? undefined : loadMissing(id)));
    return () => {
      stopped = true;
    };
  }, [country, ids, now, limit]);
  return { get, refresh };
}
