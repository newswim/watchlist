import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ratings, type Operation, type Result } from "../lib/mdblist.ts";

const pending = z.object({ state: z.string(), verifier: z.string(), expires: z.number() });
const credentials = z.object({ access: z.string(), refresh: z.string(), expires: z.number() });
const grant = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number().positive(),
});
const provider = "https://api.mdblist.com";

type Account = { db: SupabaseClient; owner: string };

export function settings() {
  const {
    MDBLIST_CLIENT_ID: client_id,
    MDBLIST_REDIRECT_URI: redirect_uri,
    MDBLIST_ENCRYPTION_KEY: key,
  } = process.env;
  if (!client_id || !redirect_uri || !key) return null;
  const url = new URL(redirect_uri);
  if (
    url.href !== url.origin + "/api/mdblist/callback" ||
    (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname))
  )
    throw Error("Invalid MDBList callback");
  const secret = Buffer.from(key, "base64");
  if (secret.length !== 32) throw Error("Invalid MDBList encryption key");
  return { client_id, redirect_uri, secret };
}

type Settings = NonNullable<ReturnType<typeof settings>>;

// Bind each encrypted envelope to its purpose, application and authenticated owner.
function vault(config: Settings, owner: string, purpose: "flow" | "tokens") {
  const context = Buffer.from(
    JSON.stringify([purpose, owner, config.client_id, config.redirect_uri]),
  );
  return {
    seal(value: unknown) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", config.secret, iv);
      cipher.setAAD(context);
      const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
    },
    open(text: string): unknown {
      const raw = Buffer.from(text, "base64url");
      const decipher = createDecipheriv("aes-256-gcm", config.secret, raw.subarray(0, 12));
      decipher.setAAD(context);
      decipher.setAuthTag(raw.subarray(12, 28));
      return JSON.parse(
        Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString(),
      );
    },
  };
}

function post(path: string, fields: Record<string, string>) {
  return fetch(provider + path, {
    method: "POST",
    body: new URLSearchParams(fields),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  });
}

async function exchange(client_id: string, fields: Record<string, string>) {
  const response = await post("/oauth/token/", { client_id, ...fields });
  if (!response.ok) {
    if (response.status === 400 || response.status === 401) return null;
    throw Error("MDBList token exchange unavailable");
  }
  const data = grant.parse(await response.json());
  const refresh = data.refresh_token ?? fields.refresh_token;
  if (!refresh) throw Error("Missing refresh token");
  return { access: data.access_token, refresh, expires: Date.now() + data.expires_in * 1000 };
}

export async function mdblist(
  { db, owner }: Account,
  input: Operation,
  config: Settings,
): Promise<Result> {
  const { client_id, redirect_uri } = config;
  const flow = vault(config, owner, "flow");
  const tokens = vault(config, owner, "tokens");
  const table = () => db.from("mdblist_connections");
  if (input.action === "start") {
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const ticket = flow.seal({ state, verifier, expires: Date.now() + 600000 });
    const url = new URL("https://mdblist.com/oauth/authorize/");
    url.search = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: "code",
      scope: "write",
      state,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    }).toString();
    return { status: "authorize", url: url.href, state, ticket };
  }
  if (input.action === "finish") {
    let saved;
    try {
      saved = pending.parse(flow.open(input.ticket));
    } catch {
      return { status: "expired" };
    }
    if (saved.state !== input.state || saved.expires <= Date.now()) return { status: "expired" };
    const result = await exchange(client_id, {
      grant_type: "authorization_code",
      redirect_uri,
      code: input.code,
      code_verifier: saved.verifier,
    });
    if (!result) return { status: "expired" };
    await table()
      .upsert({
        owner,
        client_id,
        sealed: tokens.seal(result),
        revision: randomUUID(),
        refresh_until: null,
      })
      .throwOnError();
    return { status: "connected" };
  }
  if (input.action === "disconnect") {
    const { data } = await table()
      .delete()
      .eq("owner", owner)
      .eq("client_id", client_id)
      .select("sealed")
      .maybeSingle()
      .throwOnError();
    if (data) {
      // Local disconnect is final even when the provider is unreachable.
      try {
        const { refresh } = credentials.parse(tokens.open(data.sealed));
        await post("/oauth/revoke_token/", {
          client_id,
          token: refresh,
          token_type_hint: "refresh_token",
        });
      } catch {
        /* The settings panel also links to MDBList's revocation page. */
      }
    }
    return { status: "disconnected" };
  }
  const { data } = await table()
    .select("sealed,revision")
    .eq("owner", owner)
    .eq("client_id", client_id)
    .maybeSingle()
    .throwOnError();
  if (!data) return { status: "disconnected" };
  let session = credentials.parse(tokens.open(data.sealed));
  if (session.expires <= Date.now() + 60000) {
    // One device refreshes at a time. A disconnect or relink supersedes the lease.
    const { data: lease } = await table()
      .update({ refresh_until: new Date(Date.now() + 20000).toISOString() })
      .eq("owner", owner)
      .eq("client_id", client_id)
      .eq("revision", data.revision)
      .or("refresh_until.is.null,refresh_until.lt." + new Date().toISOString())
      .select("owner")
      .maybeSingle()
      .throwOnError();
    if (!lease) return { status: "unavailable" };
    const next = await exchange(client_id, {
      grant_type: "refresh_token",
      refresh_token: session.refresh,
    });
    if (!next) return { status: "expired" };
    const { data: updated } = await table()
      .update({ sealed: tokens.seal(next), revision: randomUUID(), refresh_until: null })
      .eq("owner", owner)
      .eq("client_id", client_id)
      .eq("revision", data.revision)
      .select("owner")
      .maybeSingle()
      .throwOnError();
    if (!updated) return { status: "unavailable" };
    session = next;
  }
  const res = await fetch(
    provider + "/tmdb/" + (input.type === "movie" ? "movie" : "show") + "/" + input.id + "/",
    {
      headers: { Authorization: "Bearer " + session.access },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (res.status === 429) return { status: "limited" };
  if (res.status === 401 || res.status === 403) return { status: "expired" };
  if (!res.ok) return { status: "unavailable" };
  const parsed = ratings.parse(await res.json());
  return {
    status: "connected",
    ratings: parsed.ratings.filter((r) => r.source === "letterboxd" || r.source === "tomatoes"),
  };
}
