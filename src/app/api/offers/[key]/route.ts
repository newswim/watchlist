import { json, withAccount } from "@/server/auth";
import { lookup } from "@/server/tmdb";

export function GET(request: Request, context: RouteContext<"/api/offers/[key]">) {
  return withAccount(request, async () => {
    const { key } = await context.params;
    if (!/^(movie|tv)-\d+-[A-Z]{2}$/.test(key))
      return json({ error: "Invalid title or region" }, 400);
    return json(await lookup(key, new URL(request.url).searchParams.get("refresh") === "1"));
  });
}
