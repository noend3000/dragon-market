import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** A real Postgres (compiled to WebAssembly) with the actual setup.sql applied. */
export async function createDatabase() {
  const pg = await PGlite.create({ extensions: { pg_trgm } });
  await pg.exec(read('./supabase-stub.sql'));
  await pg.exec(read('../../supabase/setup.sql'));

  /** Run a query exactly as the API would: with the visitor's role and id. null = signed out. */
  const as = async <T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) =>
    pg.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
      return (await tx.query<T>(sql, params)).rows;
    });

  const signUp = async (email: string, name: string, confirmed = true) => {
    const r = await pg.query<{ id: string }>(
      `insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, $2, $3) returning id`,
      [email, confirmed ? new Date().toISOString() : null, { full_name: name }],
    );
    return r.rows[0].id;
  };

  const call = async <T = any>(user: string | null, fn: string, ...args: unknown[]) =>
    (await as<{ r: T }>(user, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(', ')}) as r`, args))[0].r;

  return { pg, as, call, signUp };
}
