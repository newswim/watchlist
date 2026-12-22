import { withCatalog } from "@/server/auth";
import { Catalog } from "@/server/tmdb";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 150) ?? "";
  return withCatalog(
    request,
    Catalog.use((catalog) => catalog.search(q)),
  );
}
