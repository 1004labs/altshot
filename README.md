# AltShot

Public, read-only board for a winter indoor golf-simulator league: alternate shot, back nine, auto putts, two bays. Standings, results, skins, schedule, and teams. No login yet.

A 10:04 Labs side project.

## League data is not in this repo

The repo is public, so it holds code only. League data (players, teams, results) lives in a Supabase Postgres database and is read with the public anon key. Row level security allows `SELECT` only; the anon role cannot write.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

| Env var | What |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public (anon / publishable) key |
| `ALTSHOT_TODAY` | Optional. `YYYY-MM-DD` pins "this week" (America/New_York) |

With the two Supabase vars missing, the site still builds and every page shows a friendly "league data not connected" state.

Production build (what Vercel runs): `npm run build`. Set the two vars in the Vercel project settings, then redeploy (they are read at build time).

## How data flows

- `src/lib/data/fetch-bundle.ts` reads one season from Supabase (plain `@supabase/supabase-js`, anon key, server side).
- `src/lib/data/index.ts` wraps that in a `"use cache"` function that revalidates about every 60 seconds, so pages are static-fast and refresh on their own.
- Standings and skin tallies are **computed** from match results (`compute-standings.ts`, `compute-skins.ts`): win 1, halved 0.5, unfinished 0. Excluded entries stay off the board. Ties share a rank.
- Pages only import `data` from `src/lib/data`.

## Database

Migrations live in `supabase/migrations/`. `0001` is the schema, `0002` is public course facts, and `0003` is a temporary open insert for move requests. See `supabase/README.md`. League data is loaded separately and privately. The site still runs if `0002` or `0003` has not been applied.

## Checks

- `npm test` — math unit tests on made-up fixtures.
- `npm run check` — recomputes standings and skins from real data and verifies them. Runs against Supabase when the env vars are set, or a private local CSV directory via `ALTSHOT_DATA_DIR`; otherwise it skips with a message. See `scripts/README.md`.
- `npm run lint`
