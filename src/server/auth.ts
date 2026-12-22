import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readConfig } from "./config";

type Account = { db: SupabaseClient; owner: string };

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function withAccount(
  request: Request,
  handle: (account: Account) => Promise<Response>,
) {
  try {
    const config = readConfig();
    const authorization = request.headers.get("authorization");
    if (!config || !authorization?.startsWith("Bearer "))
      return json({ error: "Sign in required" }, 401);
    const db = createClient(config.url, config.pk, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.auth.getUser(authorization.slice(7));
    if (error || !data.user || data.user.is_anonymous)
      return json({ error: "Invalid session" }, 401);
    return await handle({ db, owner: data.user.id });
  } catch {
    return json({ error: "Service unavailable" }, 502);
  }
}
