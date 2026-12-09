# Supabase

Apply `migrations/0001_init.sql` to a fresh project (`supabase db push`, or paste it into the SQL editor). It is one self-contained file: tables, row level security, public read-only policies.

It is schema only. League data (players, teams, results) is **not** in this repository. Load it separately, after the migration, with the private seed script.

Row level security is on for every table. The anon role gets `SELECT` on the board tables and nothing else: no inserts, updates, or deletes. `players` exposes only `id`, `league_id`, `name`, `is_admin` (no email, no GHIN index).

The site reads with the anon (publishable) key via `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
