import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Cause, Exit, Data as D, Effect as Ef, Layer as L, ManagedRuntime as MR } from "effect";
import { FetchHttpClient as Fetch } from "effect/http";
import { readConfig } from "./config.ts";
import { Catalog, type CatalogError } from "./tmdb.ts";
import { Watchlists, type Conflict, type StorageError } from "./watchlists.ts";

const config = readConfig();
const runtime = config && MR.make(Catalog.layer(config.token).pipe(L.provide(Fetch.layer)));

export class InvalidRequest extends D.TaggedError("InvalidRequest")<{ message: string }> {}

class Unauthorized extends D.TaggedError("Unauthorized") {}

class AuthUnavailable extends D.TaggedError("AuthUnavailable") {}

type RequestError = InvalidRequest | Conflict | StorageError | CatalogError;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

const authenticate = Ef.fn("authenticate")(function* (
  authorization: string,
  settings: NonNullable<typeof config>,
) {
  const db = createClient(settings.url, settings.pk, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = yield* Ef.tryPromise({
    try: () => db.auth.getUser(authorization.slice(7)),
    catch: () => new AuthUnavailable(),
  });
  if (error && (!error.status || error.status >= 500)) return yield* new AuthUnavailable();
  if (error || !data.user || data.user.is_anonymous) return yield* new Unauthorized();
  return { db, owner: data.user.id };
});

function failure(error: RequestError | Unauthorized | AuthUnavailable) {
  switch (error._tag) {
    case "InvalidRequest":
      return json({ error: error.message }, 400);
    case "Unauthorized":
      return json({ error: "Invalid session" }, 401);
    case "Conflict":
      return json(error.current, 409);
    case "RateLimited":
      return json({ error: "Catalog rate limit reached" }, 503);
    case "CatalogTimeout":
      return json({ error: "Catalog timed out" }, 504);
    case "InvalidResponse":
    case "CatalogUnavailable":
    case "StorageError":
    case "AuthUnavailable":
      return json({ error: "Service unavailable" }, 502);
  }
}

export async function withAccount(
  request: Request,
  handle: (account: {
    db: SupabaseClient;
    owner: string;
  }) => Ef.Effect<unknown, RequestError, Catalog>,
) {
  const authorization = request.headers.get("authorization");
  if (!config || !runtime || !authorization?.startsWith("Bearer "))
    return json({ error: "Sign in required" }, 401);

  const program = authenticate(authorization, config).pipe(
    Ef.flatMap(handle),
    Ef.match({ onFailure: failure, onSuccess: (data) => json(data) }),
  );
  const exit = await runtime.runPromiseExit(program, { signal: request.signal });
  if (Exit.isSuccess(exit)) return exit.value;
  if (request.signal.aborted && Cause.hasInterruptsOnly(exit.cause))
    return new Response(null, { status: 499 });
  throw Cause.squash(exit.cause);
}

// Keep the request's authenticated database client out of shared catalog fibers.
export function withCatalog(
  request: Request,
  action: Ef.Effect<unknown, InvalidRequest | CatalogError, Catalog>,
) {
  return withAccount(request, () => action);
}

export function withWatchlists(
  request: Request,
  action: Ef.Effect<unknown, InvalidRequest | StorageError | Conflict, Watchlists>,
) {
  return withAccount(request, ({ db, owner }) =>
    Ef.provideService(action, Watchlists, Watchlists.forOwner(db, owner)),
  );
}
