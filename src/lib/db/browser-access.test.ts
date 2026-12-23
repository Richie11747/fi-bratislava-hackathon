import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * What the public anon key can do, checked on a real Postgres with every migration applied.
 * The Supabase parts the migrations expect (roles, auth.uid(), storage.buckets, open default grants) are stubbed.
 */
const ME = "00000000-0000-4000-a000-000000000001";
const OTHER = "00000000-0000-4000-a000-000000000002";
const client = new PGlite();

const SUPABASE_STUB = `
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  grant usage on schema public, auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

beforeAll(async () => {
  await client.exec(SUPABASE_STUB);
  const dir = path.join(process.cwd(), "drizzle");
  const files = fs.readdirSync(dir).filter((n) => n.endsWith(".sql"));
  for (const f of files.sort())
    await client.exec(fs.readFileSync(path.join(dir, f), "utf8").replaceAll("--> statement-breakpoint", ""));
  await client.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ME}', 'me@example.com', '{"full_name":"Ja"}'),
      ('${OTHER}', 'other@example.com', '{"full_name":"${"x".repeat(500)}","avatar_url":"javascript:alert(1)"}');
    insert into hackathons (slug, title, status) values ('live', 'Live', 'live'), ('draft', 'Draft', 'draft');
    insert into announcements (hackathon_id, body) select id, slug from hackathons;
  `);
});

async function as<T>(role: "anon" | "authenticated", query: string): Promise<T[]> {
  return client.transaction(async (tx) => {
    await tx.exec(`set local role ${role}; set local test.uid = '${role === "anon" ? "" : ME}';`);
    return (await tx.query<T>(query)).rows;
  });
}

describe("access with the public Supabase key", () => {
  it("opens nothing but announcements and the own profile", async () => {
    const { rows } = await client.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' order by 1",
    );
    expect(rows.length).toBeGreaterThan(15);
    for (const role of ["anon", "authenticated"] as const)
      for (const { tablename } of rows) {
        if (tablename === "announcements") continue;
        await expect(as(role, `select * from public.${tablename}`), `${role} ${tablename}`).rejects.toThrow(
          /permission denied/,
        );
      }
  });

  it("reads the own profile without the e-mail, nobody else's", async () => {
    expect(await as("authenticated", "select id, full_name from public.profiles")).toEqual([
      { id: ME, full_name: "Ja" },
    ]);
    await expect(as("authenticated", "select email from public.profiles")).rejects.toThrow(/permission denied/);
    await expect(as("anon", "select id from public.profiles")).rejects.toThrow(/permission denied/);
  });

  it("cannot write, not even the own profile", async () => {
    for (const q of [
      `update public.profiles set linkedin_url = 'javascript:alert(1)' where id = '${ME}'`,
      `update public.profiles set role = 'admin' where id = '${ME}'`,
      "insert into public.announcements (hackathon_id, body) select hackathon_id, 'x' from public.announcements",
      "delete from public.announcements",
    ])
      await expect(as("authenticated", q), q).rejects.toThrow(/permission denied/);
  });

  it("still delivers announcements for the lobby, but not those of drafts", async () => {
    for (const role of ["anon", "authenticated"] as const)
      expect(await as(role, "select body from public.announcements")).toEqual([{ body: "live" }]);
  });

  it("keeps tables of future migrations closed", async () => {
    await client.exec("create table public.later (id int)");
    await expect(as("authenticated", "select * from public.later")).rejects.toThrow(/permission denied/);
  });

  it("limits what sign-up metadata can put into a profile", async () => {
    const { rows } = await client.query<{ n: number; avatar_url: string | null }>(
      `select length(full_name) as n, avatar_url from public.profiles where id = '${OTHER}'`,
    );
    expect(rows).toEqual([{ n: 80, avatar_url: null }]);
  });
});
