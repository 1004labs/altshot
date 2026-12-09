# AltShot

Public, read-only board for the Club Walden (Aurora, OH) Wednesday Night Men’s Indoor Trackman league. Alternate shot, back nine, auto putts, two bays. Slice 1 has no login.

A 10:04 Labs side project for Jon. the shop runs the golf shop. This app just reads the card.

## Run it

```bash
npm install
npm run dev
```

Production build, the thing Vercel runs:

```bash
npm run build
npm start
```

`npm run check` recomputes the board from `data/matches.csv` and fails if Team F’s season total is anything other than **1.5**.

The app is a stock Next.js App Router project (TypeScript, Tailwind). Connect the repo to Vercel’s free tier and leave the framework preset on Next.js. No environment variables are required.

`ALTSHOT_TODAY=YYYY-MM-DD` pins “this week” to a calendar date in America/New_York. Without it, the home page follows the league clock and refreshes about hourly.

## Where the data lives

| Path | What it is |
| --- | --- |
| `data/league.json` | League, season name, scoring, the shop |
| `data/teams.csv` | 13 teams, PAR (the ghost), and the unknown Team N entry |
| `data/weeks.csv` | Nov 4 through Jan 6, plus playoffs Jan 13–14 |
| `data/matches.csv` | Weeks 1–4 results, transcribed from the leaderboard PDFs |
| `data/week5-schedule.csv` | Dec 9 card, transcribed from the group text |
| `data/skins.csv` | Hole-by-hole skins, field and PAR course kept separate |
| `data/reference/standings_computed.csv` | A check oracle only. The site does not read it |

Pages import `data` from `src/lib/data`. That module is the seed repository today. It parses the files, then `computeStandings` sums match points: win 1, halved 0.5, unfinished 0. Team N is stored so the results page can show it, and dropped before the board is ranked. PAR stays in Flight 1 on zero and is left out of skins.

Ties share a rank. The tiebreaker label is head-to-head, and it is display-only.

Weeks with no posted matchups (Dec 16, Jan 6, and the playoffs) say “TBD. the shop’s still cooking.”

## Slice 2: Supabase

Draft schema, not applied:

`supabase/migrations/0001_init.sql`

It covers leagues, seasons, flights, teams, players (`ghin_index`, `email`, `is_admin`), team membership, weeks, slots, matches (points, status, nullable handicaps, an admin-override flag), and skins (optional payout). Later features are real tables with no policies yet: time-change requests, sub notices, extras rounds / opt-ins / pairings / payments, awards, anonymous award votes (no voter id), and one-liners.

No Supabase project, account, or remote database was created for this slice.

To plug it in without touching the UI:

1. Apply the migration.
2. Load `/data` into those tables. Stable names in the CSVs are the natural keys.
3. Add email magic-link auth and map `auth.users.email` to `players.email`.
4. Write a `LeagueRepository` (see `src/lib/data/repository.ts`) that runs the same reads against Postgres. Standings can keep using `computeStandings`, or move into SQL, as long as the returned shape matches.
5. Point the export in `src/lib/data/index.ts` at that implementation.

Public read policies are already drafted on the board tables. Stub tables are locked until slice 2 decides who can write.
