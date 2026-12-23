import { useEffect, useState } from "react";
import type { API } from "@/lib/api";
import type { Details } from "@/lib/catalog";
import { key, type Item } from "@/lib/model";

// Only fetch beyond the visible rows when a queue-wide comparison needs it.
export function useQueueDetails(api: API, items: Item[], country: string, enabled: boolean) {
  const ids = enabled ? items.map(key).sort().join(",") : "";
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ request: string; data: Record<string, Details | null> }>();
  const request = ids + ":" + country + ":" + attempt;
  useEffect(() => {
    if (!ids) return;
    let stale = false;
    const suffix = country ? "-" + country : "";
    void Promise.all(
      ids
        .split(",")
        .map(async (id) => [id, await api.details(id + suffix).catch(() => null)] as const),
    ).then((entries) => {
      if (!stale) setResult({ request, data: Object.fromEntries(entries) });
    });
    return () => {
      stale = true;
    };
  }, [api, country, ids, request]);
  const data = result?.request === request ? result.data : {};
  return {
    data,
    loading: !!ids && result?.request !== request,
    failed: Object.values(data).filter((x) => x === null).length,
    retry: () => retry((n) => n + 1),
  };
}
