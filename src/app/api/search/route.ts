import { json, withAccount } from "@/server/auth";
import { search } from "@/server/tmdb";

export function GET(request: Request) {
  return withAccount(request, async () => {
    const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 150) ?? "";
    return json(await search(q));
  });
}
