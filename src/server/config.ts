import "server-only";

export function readConfig() {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: pk, TMDB_TOKEN: token } = process.env;
  if (!url && !pk && !token) return null;
  if (!url || !pk?.startsWith("sb_publishable_") || !token)
    throw Error("Check the Supabase URL, publishable key and TMDB read token.");
  return { url, pk, token };
}
