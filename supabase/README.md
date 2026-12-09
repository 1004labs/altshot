# Supabase

Apply the files in `migrations/` in order (`supabase db push`, or paste each file into the SQL editor).

- `0001_init.sql` is the league schema.
- `0002_courses.sql` adds public course facts. The site omits them if it hasn’t been applied.
- `0003_open_requests.sql` is temporary and open for testing. Anon can insert a pending move request and read a few public columns. The site still loads if it hasn’t been applied; sending a request shows an error in the sheet instead of crashing.
- `0004_swap_approvals.sql` is the group approval flow. Anon files a request and votes through a function. The function is the only thing that swaps matches. The site still loads if it hasn’t been applied.

`0002` includes scorecard numbers copied from public course pages. League rows (players, teams, results) are not in this repository. Load those separately, after the migrations, with the private seed script.

Row level security is on for every table. The anon role gets `SELECT` on the board tables. `players` exposes only `id`, `league_id`, `name`, `is_admin` (no email, no GHIN index). `0003` is the one temporary exception: anon may `INSERT` a pending row into `time_change_requests` and `SELECT` the public columns of pending requests. No update, no delete.

The site reads with the anon (publishable) key via `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
