import { Context as Ctx, Data as D, Effect as Ef } from "effect";
import type { SupabaseClient } from "@supabase/supabase-js";
import { change, empty, snapshot, type Mutation, type Snapshot } from "../lib/model.ts";

export class StorageError extends D.TaggedError("StorageError") {}

export class Conflict extends D.TaggedError("Conflict")<{ current: Snapshot }> {}

export class Watchlists extends Ctx.Service<
  Watchlists,
  {
    readonly read: Ef.Effect<Snapshot, StorageError>;
    save(input: Mutation): Ef.Effect<Snapshot, StorageError | Conflict>;
  }
>()("watchlist/server/Watchlists") {
  static forOwner(db: SupabaseClient, owner: string) {
    const table = () => db.from("watchlists");
    const read = Ef.gen(function* () {
      const { data, error } = yield* Ef.tryPromise({
        try: (signal) =>
          table().select("version,document").eq("owner", owner).abortSignal(signal).maybeSingle(),
        catch: () => new StorageError(),
      });
      if (error) return yield* new StorageError();
      if (!data) return empty;
      const parsed = snapshot.safeParse(data);
      if (!parsed.success) return yield* new StorageError();
      return parsed.data;
    });

    const save = Ef.fn("Watchlists.save")(function* ({ version, command }: Mutation) {
      const current = yield* read;
      if (version !== current.version) return yield* new Conflict({ current });
      const document = change(current.document, command);
      if (["place", "watch", "restore"].includes(command.action) && document === current.document)
        return yield* new Conflict({ current });
      const row = { document, version: version + 1 };
      const write = version
        ? table().update(row).eq("owner", owner).eq("version", version)
        : table().insert({ ...row, owner });
      const { data, error } = yield* Ef.tryPromise({
        try: (signal) => write.select("version").abortSignal(signal).maybeSingle(),
        catch: () => new StorageError(),
      });
      if (error && error.code !== "23505") return yield* new StorageError();
      if (!data) return yield* new Conflict({ current: yield* read });
      return row;
    });
    return Watchlists.of({ read, save });
  }
}
