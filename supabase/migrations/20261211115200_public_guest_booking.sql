alter table public.booking_details
  alter column user_id drop not null,
  add column guest_name text,
  add column guest_token uuid;

alter table public.booking_details
  drop constraint booking_details_cancellation_pair,
  add constraint booking_details_guest_identity check (
    (user_id is not null and guest_name is null and guest_token is null) or
    (user_id is null and guest_name is not null and length(btrim(guest_name)) between 2 and 100 and guest_token is not null)
  ),
  add constraint booking_details_cancellation_pair check (
    (cancelled_at is null and cancelled_by is null) or
    (cancelled_at is not null and (cancelled_by is not null or user_id is null))
  );

create policy rooms_read_active_anon
  on public.rooms
  for select
  to anon
  using (removed_at is null);

create policy bookings_read_schedule_anon
  on public.bookings
  for select
  to anon
  using (status = 'confirmed');

grant usage on schema public to anon;
grant select on public.rooms, public.bookings to anon;

create function private.create_guest_booking(
  p_room_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_meeting_name text,
  p_attendee_count integer,
  p_guest_name text,
  p_guest_token uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz;
  v_room public.rooms%rowtype;
  v_local_start timestamp without time zone;
  v_local_end timestamp without time zone;
  v_booking_id uuid;
begin
  if p_guest_token is null then
    raise exception using errcode = '22004', message = 'Guest booking session is missing.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_guest_token::text, 0));

  if p_starts_at is null or p_ends_at is null or p_room_id is null then
    raise exception using errcode = '22004', message = 'Choose a room and a start and end time.';
  end if;

  if p_guest_name is null or length(btrim(p_guest_name)) not between 2 and 100 then
    raise exception using errcode = '22023', message = 'Name must be between 2 and 100 characters.';
  end if;

  if p_meeting_name is null or length(btrim(p_meeting_name)) not between 2 and 120 then
    raise exception using errcode = '22023', message = 'Meeting name must be between 2 and 120 characters.';
  end if;

  if p_attendee_count is null or p_attendee_count < 1 then
    raise exception using errcode = '22023', message = 'Number of people must be at least one.';
  end if;

  v_now := clock_timestamp();
  if exists (
    select 1
    from public.booking_details as d
    join public.bookings as b on b.id = d.booking_id
    where d.guest_token = p_guest_token
      and b.status = 'confirmed'
      and b.ends_at > v_now
  ) then
    raise exception using errcode = '23505', message = 'You already have an active or upcoming booking.';
  end if;

  if p_starts_at <= v_now or p_starts_at > v_now + interval '24 hours' then
    raise exception using errcode = '22023', message = 'Booking start must be within the next 24 hours.';
  end if;

  v_local_start := p_starts_at at time zone 'Asia/Bangkok';
  v_local_end := p_ends_at at time zone 'Asia/Bangkok';

  if p_ends_at <= p_starts_at then
    raise exception using errcode = '22023', message = 'Start time must be before end time.';
  end if;

  if extract(epoch from (p_ends_at - p_starts_at)) / 60 not in (30, 60, 90, 120) then
    raise exception using errcode = '22023', message = 'Choose a duration of 30, 60, 90, or 120 minutes.';
  end if;

  if date_trunc('minute', v_local_start) <> v_local_start or
     extract(minute from v_local_start)::integer % 30 <> 0 or
     date_trunc('minute', v_local_end) <> v_local_end or
     extract(minute from v_local_end)::integer % 30 <> 0 then
    raise exception using errcode = '22023', message = 'Booking times must align to 30-minute intervals.';
  end if;

  if v_local_start::date <> v_local_end::date then
    raise exception using errcode = '22023', message = 'A booking must start and end on the same local day.';
  end if;

  if v_local_start::time < time '06:00' or v_local_end::time > time '18:00' then
    raise exception using errcode = '22023', message = 'Booking hours are 06:00–18:00 Bangkok time.';
  end if;

  select r.*
    into v_room
    from public.rooms as r
    where r.id = p_room_id
      and r.removed_at is null
    for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'This room is no longer available for booking.';
  end if;

  if v_room.status <> 'available' then
    raise exception using errcode = '22023', message = 'This room is under maintenance.';
  end if;

  if p_attendee_count > v_room.capacity then
    raise exception using errcode = '22023', message = 'Number of people exceeds this room’s capacity.';
  end if;

  v_now := clock_timestamp();
  if p_starts_at <= v_now or p_starts_at > v_now + interval '24 hours' then
    raise exception using errcode = '22023', message = 'Booking start must be within the next 24 hours.';
  end if;

  if exists (
    select 1
    from public.bookings as b
    where b.room_id = p_room_id
      and b.status = 'confirmed'
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts_at, p_ends_at, '[)')
  ) then
    raise exception using errcode = '23P01', message = 'That time was just booked. Choose another slot.';
  end if;

  insert into public.bookings (room_id, room_name_snapshot, starts_at, ends_at)
  values (p_room_id, v_room.name, p_starts_at, p_ends_at)
  returning id into v_booking_id;

  insert into public.booking_details (booking_id, guest_name, guest_token, meeting_name, attendee_count)
  values (v_booking_id, btrim(p_guest_name), p_guest_token, btrim(p_meeting_name), p_attendee_count);

  return v_booking_id;
end;
$$;

create function private.cancel_guest_booking(p_booking_id uuid, p_guest_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starts_at timestamptz;
  v_status public.booking_status;
  v_stored_token uuid;
  v_now timestamptz;
begin
  select d.guest_token
    into v_stored_token
    from public.booking_details as d
    where d.booking_id = p_booking_id
      and d.user_id is null
    for update;

  if not found or v_stored_token is distinct from p_guest_token then
    raise exception using errcode = 'P0002', message = 'Booking not found.';
  end if;

  select b.starts_at, b.status
    into v_starts_at, v_status
    from public.bookings as b
    where b.id = p_booking_id
    for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'Booking not found.';
  end if;

  v_now := clock_timestamp();
  if v_status <> 'confirmed' then
    raise exception using errcode = '22023', message = 'This booking has already been cancelled.';
  end if;

  if v_now > v_starts_at - interval '30 minutes' then
    raise exception using errcode = '22023', message = 'Cancellation closes 30 minutes before the meeting.';
  end if;

  update public.bookings
    set status = 'cancelled'
    where id = p_booking_id;

  update public.booking_details
    set cancelled_by = null,
        cancelled_at = v_now
    where booking_id = p_booking_id;

  return p_booking_id;
end;
$$;

create function private.get_guest_booking(p_booking_id uuid, p_guest_token uuid)
returns table (
  booking_id uuid,
  room_name_snapshot text,
  starts_at timestamptz,
  ends_at timestamptz,
  meeting_name text,
  attendee_count integer,
  guest_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.room_name_snapshot, b.starts_at, b.ends_at,
         d.meeting_name, d.attendee_count, d.guest_name
  from public.booking_details as d
  join public.bookings as b on b.id = d.booking_id
  where d.booking_id = p_booking_id
    and d.user_id is null
    and d.guest_token = p_guest_token
    and b.status = 'confirmed'
    and b.ends_at > statement_timestamp();
$$;

create function public.create_guest_booking(
  p_room_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_meeting_name text,
  p_attendee_count integer,
  p_guest_name text,
  p_guest_token uuid
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.create_guest_booking(
    p_room_id,
    p_starts_at,
    p_ends_at,
    p_meeting_name,
    p_attendee_count,
    p_guest_name,
    p_guest_token
  );
$$;

create function public.cancel_guest_booking(p_booking_id uuid, p_guest_token uuid)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.cancel_guest_booking(p_booking_id, p_guest_token);
$$;

create function public.get_guest_booking(p_booking_id uuid, p_guest_token uuid)
returns table (
  booking_id uuid,
  room_name_snapshot text,
  starts_at timestamptz,
  ends_at timestamptz,
  meeting_name text,
  attendee_count integer,
  guest_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.get_guest_booking(p_booking_id, p_guest_token);
$$;

revoke all on function private.create_guest_booking(uuid, timestamptz, timestamptz, text, integer, text, uuid) from public, anon, authenticated;
revoke all on function private.cancel_guest_booking(uuid, uuid) from public, anon, authenticated;
revoke all on function private.get_guest_booking(uuid, uuid) from public, anon, authenticated;
revoke all on function public.create_guest_booking(uuid, timestamptz, timestamptz, text, integer, text, uuid) from public, anon, authenticated;
revoke all on function public.cancel_guest_booking(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_guest_booking(uuid, uuid) from public, anon, authenticated;

grant execute on function public.create_guest_booking(uuid, timestamptz, timestamptz, text, integer, text, uuid) to anon;
grant execute on function public.cancel_guest_booking(uuid, uuid) to anon;
grant execute on function public.get_guest_booking(uuid, uuid) to anon;

comment on table public.booking_details is 'Student-owned and public guest meeting details, with cancellation audit fields.';
comment on function public.create_guest_booking(uuid, timestamptz, timestamptz, text, integer, text, uuid) is 'Atomic public booking creation with guest identity, timing, capacity, room-state, overlap, and active-booking checks.';
