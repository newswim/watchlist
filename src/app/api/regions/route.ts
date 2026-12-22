import { withCatalog } from "@/server/auth";
import { Catalog } from "@/server/tmdb";

export function GET(request: Request) {
  return withCatalog(
    request,
    Catalog.use((catalog) => catalog.regions),
  );
}
