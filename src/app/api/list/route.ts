import { z } from "zod";
import { change, command, empty, list } from "@/lib/model";
import { withAccount, json } from "@/server/auth";

const mutation = z.object({ version: z.number().int().nonnegative(), command });

async function handle(request: Request) {
  return withAccount(request, async ({ db, owner }) => {
    const table = () => db.from("watchlists");

    async function read() {
      const { data, error } = await table()
        .select("version,document")
        .eq("owner", owner)
        .maybeSingle();
      if (error) throw error;
      return data ? { version: data.version, document: list.parse(data.document) } : empty;
    }

    const current = await read();
    if (request.method === "GET") return json(current);
    const parsed = mutation.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid change" }, 400);
    const { version } = parsed.data;
    if (version !== current.version) return json(current, 409);
    const row = { document: change(current.document, parsed.data.command), version: version + 1 };
    const write = version
      ? table().update(row).eq("owner", owner).eq("version", version)
      : table().insert({ ...row, owner });
    const { data, error } = await write.select("version").maybeSingle();
    if (error && error.code !== "23505") throw error;
    return data ? json(row) : json(await read(), 409);
  });
}

export { handle as GET, handle as POST };
