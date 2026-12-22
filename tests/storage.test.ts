import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

test("only the account owner can read and update a document", async () => {
  const db = new PGlite();
  const me = crypto.randomUUID(),
    other = crypto.randomUUID();
  await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key); insert into auth.users values ('${me}'),('${other}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 ${readFileSync("supabase/migrations/202612220001_watchlists.sql", "utf8")}
 set role authenticated; set test.uid='${me}'; insert into watchlists values ('${me}',1,'{}');`);
  const read = "select * from watchlists",
    write = "update watchlists set version=2 where version=1 returning *";
  assert.equal((await db.query(read)).rows.length, 1);
  await db.exec(`set test.uid='${other}'`);
  for (const sql of [read, write]) assert.deepEqual((await db.query(sql)).rows, []);
  await assert.rejects(
    db.exec(`insert into watchlists values ('${me}',1,'{}')`),
    /row-level security/,
  );
  await db.exec("set role anon");
  for (const sql of [read, write]) await assert.rejects(db.query(sql), /permission denied/);
  await db.exec(`set role authenticated; set test.uid='${me}'`);
  assert.equal((await db.query(write)).rows.length, 1);
  assert.equal((await db.query(write)).rows.length, 0);
  await db.close();
});
