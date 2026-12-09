# Scripts

- `npm test` — unit tests for standings and skins math, using made-up fixtures (Team A, Player 1).
- `npm run check` — recomputes standings and skins from real league data and verifies them. Needs data from one of:
  - `ALTSHOT_DATA_DIR=/path/to/private/dir` — a local, gitignored directory of CSV/JSON files (`league.json`, `teams.csv`, `weeks.csv`, `matches.csv`, `skins.csv`, `weekN-schedule.csv`).
  - `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the live database.
  - Neither: it prints a message and exits 0.

Optional `ALTSHOT_CHECK_FILE` (or `expectations.json` inside the data dir) pins league-specific expectations. Keys: `teamTotals`, `teamWeekly`, `presentOnBoard`, `absentFromStandings`, `skinTotals`, `absentFromSkins`, `featuredWeek` (date → week number or `"playoff"`), `cards` (week → `{matches, open, par}`), `referenceStandingsCsv` (path relative to the file; columns `flight, rank, team, wk1.., season_computed`).

`skinTotals` counts skins that are won. Week 1 holes against St Andrews stay pending through the end of the season, the last week’s `ends_on`, so they are not in `skinTotals` until the day after that date. `ALTSHOT_TODAY` pins “today” the same way the site does.
