import { Effect as Ef } from "effect";
import { mutation } from "@/lib/model";
import { InvalidRequest, withWatchlists } from "@/server/auth";
import { Watchlists } from "@/server/watchlists";

export function GET(request: Request) {
  return withWatchlists(
    request,
    Watchlists.use((repo) => repo.read),
  );
}

export function POST(request: Request) {
  return withWatchlists(
    request,
    Ef.gen(function* () {
      const invalid = new InvalidRequest({ message: "Invalid change" });
      const body: unknown = yield* Ef.tryPromise({
        try: () => request.json(),
        catch: () => invalid,
      });
      const parsed = mutation.safeParse(body);
      if (!parsed.success) return yield* invalid;
      const repo = yield* Watchlists;
      return yield* repo.save(parsed.data);
    }),
  );
}
