import { json, withAccount } from "@/server/auth";
import { regions } from "@/server/tmdb";

export function GET(request: Request) {
  return withAccount(request, async () => json(await regions()));
}
