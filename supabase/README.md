# Supabase

Apply `migrations/0001_init.sql`, then `migrations/0002_courses.sql`, to a fresh project (`supabase db push`, or paste each file into the SQL editor). `0001` is the league schema. `0002` adds course facts (location, yardage, par, rating) and is safe to skip until you are ready: the site omits those facts instead of crashing. Both files are public. `0002` includes the scorecard numbers, which are copied from public course pages and cited on each row.

It is schema only. League data (players, teams, results) is **not** in this repository. Load it separately, after the migration, with the private seed script.

Row level security is on for every table. The anon role gets `SELECT` on the board tables and nothing else: no inserts, updates, or deletes. `players` exposes only `id`, `league_id`, `name`, `is_admin` (no email, no GHIN index).

The site reads with the anon (publishable) key via `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
