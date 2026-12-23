import { Effect as Ef } from "effect";
import { operation } from "@/lib/mdblist";
import { InvalidRequest, withAccount } from "@/server/auth";
import { mdblist, settings } from "@/server/mdblist";
import { StorageError } from "@/server/watchlists";

export function POST(request: Request) {
  return withAccount(request, (account) =>
    Ef.gen(function* () {
      const input = yield* Ef.tryPromise({
        try: async () => operation.parse(await request.json()),
        catch: () => new InvalidRequest({ message: "Invalid MDBList operation" }),
      });
      return yield* Ef.tryPromise({
        try: async () => {
          const config = settings();
          if (!config || new URL(config.redirect_uri).origin !== request.headers.get("origin"))
            return { status: "disabled" };
          return mdblist(account, input, config);
        },
        catch: () => new StorageError(),
      });
    }),
  );
}
