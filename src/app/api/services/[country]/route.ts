import { Effect as Ef } from "effect";
import { region } from "@/lib/model";
import { InvalidRequest, withCatalog } from "@/server/auth";
import { Catalog } from "@/server/tmdb";

export async function GET(request: Request, context: RouteContext<"/api/services/[country]">) {
  const { country } = await context.params;
  return withCatalog(
    request,
    Ef.gen(function* () {
      const parsed = region.safeParse(country);
      if (!parsed.success) return yield* new InvalidRequest({ message: "Invalid country" });
      const catalog = yield* Catalog;
      return yield* catalog.services(parsed.data);
    }),
  );
}
