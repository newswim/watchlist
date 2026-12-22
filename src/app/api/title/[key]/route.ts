import { Effect as Ef } from "effect";
import { InvalidRequest, withCatalog } from "@/server/auth";
import { Catalog } from "@/server/tmdb";

export async function GET(request: Request, context: RouteContext<"/api/title/[key]">) {
  const { key } = await context.params;
  return withCatalog(
    request,
    Ef.gen(function* () {
      if (!/^(movie|tv)-[1-9]\d{0,9}(-[A-Z]{2})?$/.test(key))
        return yield* new InvalidRequest({ message: "Invalid title" });
      return yield* (yield* Catalog).details(key);
    }),
  );
}
