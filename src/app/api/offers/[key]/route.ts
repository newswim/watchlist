import { Effect as Ef } from "effect";
import { z } from "zod";
import { InvalidRequest, withCatalog } from "@/server/auth";
import { Catalog } from "@/server/tmdb";

const offerKey = z.string().regex(/^(movie|tv)-\d+-[A-Z]{2}$/);

export async function GET(request: Request, context: RouteContext<"/api/offers/[key]">) {
  const { key } = await context.params;
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  return withCatalog(
    request,
    Ef.gen(function* () {
      const parsed = offerKey.safeParse(key);
      if (!parsed.success) return yield* new InvalidRequest({ message: "Invalid title or region" });
      const catalog = yield* Catalog;
      return yield* catalog.lookup(parsed.data, refresh);
    }),
  );
}
