-- AltShot base schema.
-- One self-contained migration for a fresh database. Tables, RLS, grants only.
-- It holds no league data: rows are loaded separately (kept outside this repo).
-- Magic-link auth (slice 2) maps auth.users.email to players.email.
-- This file does not create anything in the auth schema.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- League structure. Multi-league ready: one seeded league in slice 1.
-- ---------------------------------------------------------------------------

create table leagues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  club text,
  location text,
  format text,
  -- Display and scoring settings, so nothing about a league lives in code.
  nine_label text not null default '',
  tiebreaker text not null default '',
  bay_count integer not null default 2 check (bay_count > 0),
  points_win numeric(3, 1) not null default 1,
  points_halved numeric(3, 1) not null default 0.5,
  points_unfinished numeric(3, 1) not null default 0,
  admin_role text not null default '',
  created_at timestamptz not null default now()
);

comment on column leagues.nine_label is 'Display label for the nine being played.';
comment on column leagues.tiebreaker is 'Display-only tiebreaker label. Ties share a rank.';
comment on column leagues.admin_role is 'Display-only role of the league admin (the player with is_admin).';

create table seasons (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references leagues (id) on delete cascade,
  name text not null,
  starts_on date,
  ends_on date,
  unique (league_id, name)
);

create table flights (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons (id) on delete cascade,
  name text not null,
  sort_order integer not null,
  unique (season_id, name)
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons (id) on delete cascade,
  flight_id uuid references flights (id) on delete set null,
  name text not null,
  is_ghost boolean not null default false,
  exclude_from_standings boolean not null default false,
  exclude_from_skins boolean not null default false,
  note text,
  unique (season_id, name)
);

create table players (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references leagues (id) on delete cascade,
  name text not null,
  ghin_index numeric(4, 1),
  email text,
  is_admin boolean not null default false
);

create unique index players_email_unique
  on players (league_id, lower(email))
  where email is not null;

create table team_players (
  team_id uuid not null references teams (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (team_id, player_id)
);

create table weeks (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons (id) on delete cascade,
  week_number integer,
  kind text not null default 'regular' check (kind in ('regular', 'playoff')),
  played_on date not null,
  ends_on date,
  course text,
  nine text not null default 'back' check (nine in ('front', 'back', 'full')),
  par_course text,
  format_note text,
  schedule_note text,
  unique (season_id, played_on)
);

create table slots (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references weeks (id) on delete cascade,
  tee_time time not null,
  bay text,
  note text
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references weeks (id) on delete cascade,
  slot_id uuid references slots (id) on delete set null,
  team_a_id uuid references teams (id),
  team_b_id uuid references teams (id),
  is_par_match boolean not null default false,
  is_open boolean not null default false,
  result_text text,
  winner_team_id uuid references teams (id),
  team_a_points numeric(3, 1) not null default 0,
  team_b_points numeric(3, 1) not null default 0,
  status text not null check (status in ('scheduled', 'completed', 'unfinished', 'open')),
  -- Team handicaps. Null until posted. handicaps_overridden marks an admin edit.
  team_a_handicap numeric(4, 1),
  team_b_handicap numeric(4, 1),
  handicaps_overridden boolean not null default false,
  note text,
  sort_order integer not null default 0,
  constraint matches_points_nonnegative check (team_a_points >= 0 and team_b_points >= 0),
  constraint matches_open_shape check (
    (is_open and team_a_id is null and team_b_id is null and status = 'open')
    or not is_open
  )
);

create index matches_week_idx on matches (week_id);
create index matches_slot_idx on matches (slot_id);

create table skins (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references weeks (id) on delete cascade,
  course_type text not null check (course_type in ('regular', 'par')),
  course text,
  hole integer not null check (hole between 1 and 18),
  lowest_net numeric(4, 1),
  winner_team_id uuid references teams (id),
  skin_awarded integer not null default 0 check (skin_awarded >= 0),
  -- Optional. The seed has no dollar amounts.
  payout numeric(8, 2),
  status text not null check (status in ('won', 'tied', 'awaiting')),
  unique (week_id, course_type, hole),
  constraint skins_status_shape check (
    (status = 'won' and winner_team_id is not null and skin_awarded > 0)
    or (status in ('tied', 'awaiting') and winner_team_id is null and skin_awarded = 0)
  )
);

create index skins_week_idx on skins (week_id, course_type);

-- ---------------------------------------------------------------------------
-- Slice 2+ stubs. The public site does not read these yet.
-- ---------------------------------------------------------------------------

create table time_change_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches (id) on delete cascade,
  requested_by uuid references players (id) on delete set null,
  requested_time time,
  requested_bay text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  created_at timestamptz not null default now()
);

create table sub_notices (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches (id) on delete cascade,
  player_id uuid references players (id) on delete set null,
  sub_name text not null,
  note text,
  created_at timestamptz not null default now()
);

create table extras_rounds (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null references weeks (id) on delete cascade,
  course text,
  note text,
  fee_cents integer,
  created_at timestamptz not null default now()
);

create table extras_opt_ins (
  id uuid primary key default gen_random_uuid(),
  extras_round_id uuid not null references extras_rounds (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (extras_round_id, player_id)
);

create table extras_pairings (
  id uuid primary key default gen_random_uuid(),
  extras_round_id uuid not null references extras_rounds (id) on delete cascade,
  player_a_id uuid references players (id) on delete set null,
  player_b_id uuid references players (id) on delete set null,
  slot_label text
);

create table extras_payments (
  id uuid primary key default gen_random_uuid(),
  extras_round_id uuid not null references extras_rounds (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  amount_cents integer not null,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'waived')),
  note text,
  created_at timestamptz not null default now()
);

create table awards (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references seasons (id) on delete cascade,
  name text not null,
  description text,
  sort_order integer not null default 0
);

-- Anonymous on purpose: no player_id and no user id.
create table award_votes (
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references awards (id) on delete cascade,
  nominee_team_id uuid references teams (id) on delete set null,
  nominee_player_id uuid references players (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint award_vote_one_nominee check (
    num_nonnulls(nominee_team_id, nominee_player_id) = 1
  )
);

create table one_liners (
  id uuid primary key default gen_random_uuid(),
  season_id uuid references seasons (id) on delete cascade,
  week_id uuid references weeks (id) on delete set null,
  body text not null,
  author_name text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Public read on the board. Writes wait for slice 2 auth.
-- Stub tables stay locked (RLS on, no policies, no grants).
-- No anon INSERT/UPDATE/DELETE anywhere: no grants and no write policies.
-- ---------------------------------------------------------------------------

alter table leagues enable row level security;
alter table seasons enable row level security;
alter table flights enable row level security;
alter table teams enable row level security;
alter table players enable row level security;
alter table team_players enable row level security;
alter table weeks enable row level security;
alter table slots enable row level security;
alter table matches enable row level security;
alter table skins enable row level security;
alter table time_change_requests enable row level security;
alter table sub_notices enable row level security;
alter table extras_rounds enable row level security;
alter table extras_opt_ins enable row level security;
alter table extras_pairings enable row level security;
alter table extras_payments enable row level security;
alter table awards enable row level security;
alter table award_votes enable row level security;
alter table one_liners enable row level security;

-- Supabase hands new public tables broad default grants. Lock them down: the
-- board tables are SELECT-only, and players only exposes columns that are safe
-- to publish (never email or GHIN index).
revoke all on leagues, seasons, flights, teams, players, team_players, weeks, slots, matches, skins,
  time_change_requests, sub_notices, extras_rounds, extras_opt_ins, extras_pairings,
  extras_payments, awards, award_votes, one_liners
  from anon, authenticated;

grant select on leagues, seasons, flights, teams, team_players, weeks, slots, matches, skins
  to anon, authenticated;
grant select (id, league_id, name, is_admin) on players to anon, authenticated;

create policy leagues_public_read on leagues for select to anon, authenticated using (true);
create policy seasons_public_read on seasons for select to anon, authenticated using (true);
create policy flights_public_read on flights for select to anon, authenticated using (true);
create policy teams_public_read on teams for select to anon, authenticated using (true);
create policy players_public_read on players for select to anon, authenticated using (true);
create policy team_players_public_read on team_players for select to anon, authenticated using (true);
create policy weeks_public_read on weeks for select to anon, authenticated using (true);
create policy slots_public_read on slots for select to anon, authenticated using (true);
create policy matches_public_read on matches for select to anon, authenticated using (true);
create policy skins_public_read on skins for select to anon, authenticated using (true);
