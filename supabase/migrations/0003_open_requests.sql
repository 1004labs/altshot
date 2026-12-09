-- TEMPORARY, open for testing.
-- Anon may file a pending move request and read the public columns of pending
-- requests. No update, no delete. The match row itself never moves here.
-- When magic-link auth lands, drop the anon policies and grants and require
-- requested_by = auth.uid() instead of a typed name.

alter table time_change_requests
  add column if not exists requester_name text,
  add column if not exists from_slot_id uuid references slots (id),
  add column if not exists to_slot_id uuid references slots (id);

-- Public label only. One word stays (a first name). Two or more become initials.
alter table time_change_requests
  add column if not exists requester_label text
  generated always as (
    case
      when requester_name is null or btrim(requester_name) = '' then null
      when position(' ' in btrim(requester_name)) = 0 then left(btrim(requester_name), 24)
      else left(
        upper(left(split_part(btrim(requester_name), ' ', 1), 1))
        || upper(left(split_part(btrim(requester_name), ' ', 2), 1)),
        4
      )
    end
  ) stored;

alter table time_change_requests drop constraint if exists time_change_requests_name_len;
alter table time_change_requests
  add constraint time_change_requests_name_len
  check (requester_name is null or char_length(btrim(requester_name)) between 1 and 60);

alter table time_change_requests drop constraint if exists time_change_requests_note_len;
alter table time_change_requests
  add constraint time_change_requests_note_len
  check (note is null or char_length(note) between 1 and 240);

alter table time_change_requests drop constraint if exists time_change_requests_distinct_slots;
alter table time_change_requests
  add constraint time_change_requests_distinct_slots
  check (from_slot_id is null or to_slot_id is null or from_slot_id <> to_slot_id);

-- One pending request per match and target. A later auth cutover can
-- replace this with one pending request per match.
create unique index if not exists time_change_requests_one_pending_per_target
  on time_change_requests (match_id, to_slot_id)
  where status = 'pending';

revoke all on time_change_requests from anon, authenticated;

-- Status, requester id, and the full name are not insertable. Status stays
-- the column default ('pending'). The full name is write-only.
grant insert (match_id, from_slot_id, to_slot_id, requester_name, note)
  on time_change_requests to anon;

grant select (
  id,
  match_id,
  from_slot_id,
  to_slot_id,
  status,
  created_at,
  requester_label
) on time_change_requests to anon;

drop policy if exists time_change_requests_anon_insert on time_change_requests;
create policy time_change_requests_anon_insert
  on time_change_requests
  for insert
  to anon
  with check (
    status = 'pending'
    and requested_by is null
    and requester_name is not null
    and char_length(btrim(requester_name)) between 1 and 60
    and (note is null or char_length(note) between 1 and 240)
    and from_slot_id is not null
    and to_slot_id is not null
    and from_slot_id <> to_slot_id
    and exists (
      select 1
      from matches
      where matches.id = match_id
        and matches.slot_id = from_slot_id
    )
    and exists (
      select 1
      from slots as origin
      join slots as target on target.week_id = origin.week_id
      where origin.id = from_slot_id
        and target.id = to_slot_id
    )
  );

drop policy if exists time_change_requests_anon_read on time_change_requests;
create policy time_change_requests_anon_read
  on time_change_requests
  for select
  to anon
  using (status = 'pending');

comment on table time_change_requests is
  'TEMPORARY, open for testing. Anon can insert a pending request and read public columns. Matches do not move until an admin approves.';
