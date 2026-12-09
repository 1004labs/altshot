-- TEMPORARY, open for testing. Honor-system player picker, not magic-link auth.
-- Anon can file a request and its target slots, and can cast a vote only
-- through cast_move_vote(). That function re-checks every approval and is
-- the only thing that moves matches. Anon has no UPDATE on matches.
-- Do not drop time_change_requests. Older one-off requests stay where they are.
-- When auth lands, drop the anon policies and grants and require auth.uid().

create table move_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references matches (id) on delete cascade,
  from_slot_id uuid not null references slots (id),
  requester_player_id uuid not null references players (id),
  note text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'declined')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint move_requests_note_len check (note is null or char_length(note) between 1 and 240)
);

create unique index move_requests_one_pending
  on move_requests (match_id)
  where status = 'pending';

create table move_request_targets (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references move_requests (id) on delete cascade,
  slot_id uuid not null references slots (id),
  opponent_match_id uuid references matches (id),
  -- True when the bay is empty or only holds the open placeholder.
  -- Those options need no opposing votes. The placeholder still swaps slots.
  is_empty boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'declined', 'accepted', 'expired')),
  sort_order integer not null default 0,
  unique (request_id, slot_id)
);

create table move_request_votes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references move_requests (id) on delete cascade,
  -- Null votes on the requester's own match. Otherwise a target option.
  target_id uuid references move_request_targets (id) on delete cascade,
  player_id uuid not null references players (id),
  decision text not null check (decision in ('approve', 'decline')),
  comment text,
  created_at timestamptz not null default now(),
  constraint move_request_votes_comment_len check (comment is null or char_length(comment) between 1 and 240)
);

create unique index move_request_votes_own
  on move_request_votes (request_id, player_id)
  where target_id is null;

create unique index move_request_votes_target
  on move_request_votes (request_id, target_id, player_id)
  where target_id is not null;

create table move_request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references move_requests (id) on delete cascade,
  kind text not null,
  match_id uuid,
  other_match_id uuid,
  from_slot_id uuid,
  to_slot_id uuid,
  detail text,
  created_at timestamptz not null default now()
);

alter table move_requests enable row level security;
alter table move_request_targets enable row level security;
alter table move_request_votes enable row level security;
alter table move_request_events enable row level security;

revoke all on move_requests, move_request_targets, move_request_votes, move_request_events
  from anon, authenticated;

grant select on move_requests, move_request_targets, move_request_votes, move_request_events to anon;

grant insert (match_id, from_slot_id, requester_player_id, note)
  on move_requests to anon;
grant insert (request_id, slot_id, opponent_match_id, is_empty, sort_order)
  on move_request_targets to anon;

-- Votes are not granted. cast_move_vote() writes them and then resolves.

create policy move_requests_read on move_requests for select to anon using (true);
create policy move_request_targets_read on move_request_targets for select to anon using (true);
create policy move_request_votes_read on move_request_votes for select to anon using (true);
create policy move_request_events_read on move_request_events for select to anon using (true);

create policy move_requests_insert on move_requests
  for insert to anon
  with check (
    status = 'pending'
    and (note is null or char_length(note) between 1 and 240)
    and exists (
      select 1 from matches
      where matches.id = match_id
        and matches.slot_id = from_slot_id
    )
    and exists (
      select 1
      from matches
      join team_players on team_players.team_id in (matches.team_a_id, matches.team_b_id)
      where matches.id = match_id
        and team_players.player_id = requester_player_id
    )
  );

create policy move_request_targets_insert on move_request_targets
  for insert to anon
  with check (
    exists (
      select 1
      from move_requests
      join matches on matches.id = move_requests.match_id
      join slots on slots.id = slot_id and slots.week_id = matches.week_id
      where move_requests.id = request_id
        and move_requests.status = 'pending'
        and slots.id <> move_requests.from_slot_id
    )
    and (
      opponent_match_id is null
      or exists (
        select 1 from matches
        where matches.id = opponent_match_id
          and matches.slot_id = slot_id
      )
    )
    and (
      (
        is_empty
        and (
          opponent_match_id is null
          or exists (
            select 1 from matches
            where matches.id = opponent_match_id
              and matches.is_open
          )
        )
      )
      or (
        not is_empty
        and opponent_match_id is not null
        and exists (
          select 1 from matches
          where matches.id = opponent_match_id
            and not matches.is_open
        )
      )
    )
  );

-- Players rostered on a match. Used only inside the definer functions.
create or replace function public.match_player_ids(p_match_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select distinct team_players.player_id
  from matches
  join team_players on team_players.team_id in (matches.team_a_id, matches.team_b_id)
  where matches.id = p_match_id;
$$;

revoke all on function public.match_player_ids(uuid) from public, anon, authenticated;

create or replace function public.resolve_move_request(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req move_requests%rowtype;
  v_target move_request_targets%rowtype;
  v_own_declined boolean;
  v_own_complete boolean;
  v_target_complete boolean;
  v_still boolean;
begin
  select * into v_req from move_requests where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    return jsonb_build_object('status', coalesce(v_req.status, 'missing'), 'swapped', false);
  end if;

  select exists (
    select 1
    from public.match_player_ids(v_req.match_id) as roster(player_id)
    join move_request_votes v
      on v.request_id = v_req.id
     and v.target_id is null
     and v.player_id = roster.player_id
     and v.decision = 'decline'
  ) into v_own_declined;

  if v_own_declined then
    update move_requests set status = 'declined', resolved_at = now() where id = v_req.id;
    update move_request_targets set status = 'expired' where request_id = v_req.id and status = 'pending';
    insert into move_request_events (request_id, kind, match_id, detail)
    values (v_req.id, 'declined', v_req.match_id, 'A player in the requester match declined.');
    return jsonb_build_object('status', 'declined', 'swapped', false);
  end if;

  update move_request_targets t
  set status = 'declined'
  where t.request_id = v_req.id
    and t.status = 'pending'
    and not t.is_empty
    and exists (
      select 1
      from public.match_player_ids(t.opponent_match_id) as roster(player_id)
      join move_request_votes v
        on v.request_id = v_req.id
       and v.target_id = t.id
       and v.player_id = roster.player_id
       and v.decision = 'decline'
    );

  select not exists (
    select 1
    from public.match_player_ids(v_req.match_id) as roster(player_id)
    where roster.player_id <> v_req.requester_player_id
      and not exists (
        select 1 from move_request_votes v
        where v.request_id = v_req.id
          and v.target_id is null
          and v.player_id = roster.player_id
          and v.decision = 'approve'
      )
  ) into v_own_complete;

  if not v_own_complete then
    return jsonb_build_object('status', 'pending', 'swapped', false);
  end if;

  for v_target in
    select * from move_request_targets
    where request_id = v_req.id and status = 'pending'
    order by sort_order, id
  loop
    if v_target.is_empty then
      v_target_complete := true;
    else
      select not exists (
        select 1
        from public.match_player_ids(v_target.opponent_match_id) as roster(player_id)
        where not exists (
          select 1 from move_request_votes v
          where v.request_id = v_req.id
            and v.target_id = v_target.id
            and v.player_id = roster.player_id
            and v.decision = 'approve'
        )
      ) into v_target_complete;
    end if;

    if not v_target_complete then
      continue;
    end if;

    select exists (
      select 1 from matches where id = v_req.match_id and slot_id = v_req.from_slot_id
    ) into v_still;
    if not v_still then
      update move_requests set status = 'declined', resolved_at = now() where id = v_req.id;
      update move_request_targets set status = 'expired' where request_id = v_req.id and status = 'pending';
      insert into move_request_events (request_id, kind, match_id, detail)
      values (v_req.id, 'stale', v_req.match_id, 'The match had already left its bay.');
      return jsonb_build_object('status', 'declined', 'swapped', false);
    end if;

    if v_target.opponent_match_id is not null then
      select exists (
        select 1 from matches
        where id = v_target.opponent_match_id and slot_id = v_target.slot_id
      ) into v_still;
      if not v_still then
        update move_request_targets set status = 'expired' where id = v_target.id;
        continue;
      end if;
    end if;

    perform 1 from matches
    where id = v_req.match_id
       or id = v_target.opponent_match_id
    for update;

    update matches set slot_id = v_target.slot_id where id = v_req.match_id;
    if v_target.opponent_match_id is not null then
      update matches set slot_id = v_req.from_slot_id where id = v_target.opponent_match_id;
    end if;

    update move_request_targets set status = 'accepted' where id = v_target.id;
    update move_request_targets set status = 'expired'
    where request_id = v_req.id and id <> v_target.id and status = 'pending';
    update move_requests set status = 'completed', resolved_at = now() where id = v_req.id;
    insert into move_request_events (
      request_id, kind, match_id, other_match_id, from_slot_id, to_slot_id, detail
    ) values (
      v_req.id,
      'swapped',
      v_req.match_id,
      v_target.opponent_match_id,
      v_req.from_slot_id,
      v_target.slot_id,
      case when v_target.is_empty then 'Moved into an empty bay.' else 'Swapped with the match in the target bay.' end
    );
    return jsonb_build_object('status', 'completed', 'swapped', true, 'target_id', v_target.id);
  end loop;

  return jsonb_build_object('status', 'pending', 'swapped', false);
end;
$$;

create or replace function public.cast_move_vote(
  p_request_id uuid,
  p_player_id uuid,
  p_target_id uuid,
  p_decision text,
  p_comment text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req move_requests%rowtype;
  v_target move_request_targets%rowtype;
begin
  if p_decision not in ('approve', 'decline') then
    raise exception 'decision' using errcode = '22023';
  end if;
  if p_comment is not null and (char_length(btrim(p_comment)) < 1 or char_length(p_comment) > 240) then
    raise exception 'comment' using errcode = '22023';
  end if;

  select * into v_req from move_requests where id = p_request_id for update;
  if not found or v_req.status <> 'pending' then
    raise exception 'request' using errcode = '22023';
  end if;

  if p_target_id is null then
    if p_player_id = v_req.requester_player_id and p_decision = 'decline' then
      raise exception 'requester' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.match_player_ids(v_req.match_id) as roster(player_id)
      where roster.player_id = p_player_id
    ) then
      raise exception 'player' using errcode = '22023';
    end if;
  else
    select * into v_target from move_request_targets
    where id = p_target_id and request_id = v_req.id;
    if not found or v_target.status <> 'pending' or v_target.is_empty then
      raise exception 'target' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.match_player_ids(v_target.opponent_match_id) as roster(player_id)
      where roster.player_id = p_player_id
    ) then
      raise exception 'player' using errcode = '22023';
    end if;
  end if;

  delete from move_request_votes
  where request_id = p_request_id
    and player_id = p_player_id
    and target_id is not distinct from p_target_id;

  insert into move_request_votes (request_id, target_id, player_id, decision, comment)
  values (p_request_id, p_target_id, p_player_id, p_decision, nullif(btrim(p_comment), ''));

  return public.resolve_move_request(p_request_id);
end;
$$;

create or replace function public.create_move_request(
  p_match_id uuid,
  p_player_id uuid,
  p_note text,
  p_targets jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from uuid;
  v_week uuid;
  v_request uuid;
  v_elem jsonb;
  v_slot uuid;
  v_sort integer;
  v_opp uuid;
  v_open boolean;
  v_result jsonb;
begin
  if p_note is not null and char_length(p_note) > 240 then
    raise exception 'note' using errcode = '22023';
  end if;
  if jsonb_typeof(p_targets) <> 'array'
     or jsonb_array_length(p_targets) < 1
     or jsonb_array_length(p_targets) > 8 then
    raise exception 'targets' using errcode = '22023';
  end if;

  select slot_id, week_id into v_from, v_week from matches where id = p_match_id;
  if v_from is null then
    raise exception 'match' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.match_player_ids(p_match_id) as roster(player_id)
    where roster.player_id = p_player_id
  ) then
    raise exception 'player' using errcode = '22023';
  end if;
  if exists (select 1 from move_requests where match_id = p_match_id and status = 'pending') then
    raise exception 'pending' using errcode = '23505';
  end if;

  insert into move_requests (match_id, from_slot_id, requester_player_id, note)
  values (p_match_id, v_from, p_player_id, nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_request;

  for v_elem in select value from jsonb_array_elements(p_targets)
  loop
    v_slot := (v_elem->>'slot_id')::uuid;
    v_sort := coalesce((v_elem->>'sort_order')::integer, 0);
    if v_slot = v_from or not exists (
      select 1 from slots where id = v_slot and week_id = v_week
    ) then
      raise exception 'slot' using errcode = '22023';
    end if;
    select id, is_open into v_opp, v_open
    from matches
    where slot_id = v_slot and id <> p_match_id
    limit 1;
    insert into move_request_targets (request_id, slot_id, opponent_match_id, is_empty, sort_order)
    values (
      v_request,
      v_slot,
      v_opp,
      v_opp is null or coalesce(v_open, false),
      v_sort
    );
  end loop;

  insert into move_request_votes (request_id, target_id, player_id, decision)
  values (v_request, null, p_player_id, 'approve');

  v_result := public.resolve_move_request(v_request);
  return v_result || jsonb_build_object('request_id', v_request);
end;
$$;

revoke all on function public.resolve_move_request(uuid) from public;
revoke all on function public.cast_move_vote(uuid, uuid, uuid, text, text) from public;
revoke all on function public.create_move_request(uuid, uuid, text, jsonb) from public;
grant execute on function public.resolve_move_request(uuid) to anon;
grant execute on function public.cast_move_vote(uuid, uuid, uuid, text, text) to anon;
grant execute on function public.create_move_request(uuid, uuid, text, jsonb) to anon;

comment on table move_requests is
  'TEMPORARY, open for testing. A pending swap request. Matches move only inside resolve_move_request().';
