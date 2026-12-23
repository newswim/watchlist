import type { Operation, Result } from "./mdblist";
import type { Details } from "./catalog.ts";
import pLimit from "p-limit";
import type { Command, Snapshot } from "./model.ts";

export type ClientConfig = { url: string; pk: string } | null;

// Share client initialization across mounts, including Strict Mode effect replays.
let cachedApi: { url: string; pk: string; promise: ReturnType<typeof createAPI> } | undefined;

export function connect(config: ClientConfig) {
  if (!config) return createAPI(null);
  if (!cachedApi || cachedApi.url !== config.url || cachedApi.pk !== config.pk) {
    cachedApi = { ...config, promise: createAPI(config) };
  }
  return cachedApi.promise;
}

async function createAPI(config: ClientConfig) {
  const client = config
    ? (await import("@supabase/supabase-js")).createClient(config.url, config.pk)
    : null;

  async function request(path: string, body?: unknown) {
    const session = (await client!.auth.getSession()).data.session;
    if (!session) throw Error("Sign in again.");
    const r = await fetch("/api/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + session.access_token,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok && r.status !== 409)
      throw Error(
        r.status === 401
          ? "Session expired. Sign in again."
          : "Unable to reach the service. Try again.",
      );
    return r;
  }

  const lookups = new Map<string, { until: number; result: Promise<Details> }>();
  const limit = pLimit(4);
  return {
    client,
    async mdblist(input: Operation): Promise<Result> {
      if (!client) return { status: "disabled" };
      return (await request("mdblist", input)).json();
    },
    details(id: string): Promise<Details> {
      const hit = lookups.get(id);
      if (hit && hit.until > Date.now()) return hit.result;
      const result = limit(async (): Promise<Details> => {
        if (!client) return (await import("./preview")).preview("title/" + id) as Details;
        return (await request("title/" + id)).json();
      });
      lookups.set(id, { until: Date.now() + 3600000, result });
      if (lookups.size > 1000) lookups.delete(lookups.keys().next().value!);
      void result.catch(() => lookups.delete(id));
      return result;
    },
    async get<T>(path: string): Promise<T> {
      return client
        ? (await request(path)).json()
        : ((await import("./preview")).preview(path) as T);
    },
    async save(version: number, command: Command) {
      if (!client) return (await import("./preview")).previewSave(version, command);
      const r = await request("list", { version, command });
      return {
        conflict: r.status === 409,
        state: (await r.json()) as Snapshot,
      };
    },
  };
}

export type API = Awaited<ReturnType<typeof connect>>;
