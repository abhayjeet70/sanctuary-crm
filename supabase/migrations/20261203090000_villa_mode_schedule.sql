-- Villa selling mode by day of week.
--
-- Each villa carries a 7-slot schedule (index 1 = Sunday … 7 = Saturday) saying
-- whether that night is sold room-by-room or as the whole villa. Default:
-- Sun–Thu by room, Fri–Sat whole villa. A stay with any whole-villa night is a
-- whole-villa stay. `villas.mode` is no longer read by the booking paths.

alter table public.villas
  add column if not exists mode_schedule public.villa_mode[] not null
    default '{split,split,split,split,split,whole,whole}'
    check (cardinality(mode_schedule) = 7);

create or replace function public.villa_stay_mode(
  p_villa_id uuid, p_check_in date, p_check_out date
)
returns public.villa_mode
language sql
stable
security definer
set search_path = public
as $$
  select case when exists (
    select 1
    from public.villas v,
         generate_series(p_check_in, greatest(p_check_out - 1, p_check_in), interval '1 day') d
    where v.id = p_villa_id
      and v.mode_schedule[extract(dow from d)::int + 1] = 'whole'
  ) then 'whole'::public.villa_mode else 'split'::public.villa_mode end;
$$;

grant execute on function public.villa_stay_mode(uuid, date, date) to authenticated;

-- A stay touching a whole-villa night is whole, whatever the caller sent.
create or replace function public.bookings_apply_mode_schedule()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.villa_stay_mode(new.villa_id, new.check_in, new.check_out) = 'whole' then
    new.booking_mode := 'whole';
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_apply_mode_schedule_trg on public.bookings;

-- Room-wise night with no rooms named: staff are selling the whole villa.
create or replace function public.sync_booking_rooms(
  p_booking_id uuid,
  p_room_ids   uuid[] default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings%rowtype;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'Booking % not found', p_booking_id;
  end if;

  delete from public.booking_rooms where booking_id = p_booking_id;

  if b.booking_mode = 'whole' then
    -- BR1: the whole villa means every bedroom in it.
    insert into public.booking_rooms (booking_id, room_id, check_in, check_out, status)
    select b.id, r.id, b.check_in, b.check_out, b.status
    from public.rooms r
    where r.villa_id = b.villa_id;
  else
    if p_room_ids is null or cardinality(p_room_ids) = 0 then
      update public.bookings set booking_mode = 'whole' where id = b.id;
      perform public.sync_booking_rooms(p_booking_id, null);
      return;
      raise exception 'A split-mode booking must name at least one room'
        using errcode = 'check_violation';
    end if;

    insert into public.booking_rooms (booking_id, room_id, check_in, check_out, status)
    select b.id, r.id, b.check_in, b.check_out, b.status
    from public.rooms r
    where r.id = any (p_room_ids) and r.villa_id = b.villa_id;

    if (select count(*) from public.booking_rooms where booking_id = b.id)
       <> cardinality(p_room_ids) then
      raise exception 'Those rooms do not all belong to the chosen villa'
        using errcode = 'foreign_key_violation';
    end if;
  end if;
end;
$$;

-- Availability reports the mode the asked-for dates sell in.
create or replace function public.check_availability(
  p_check_in  date,
  p_check_out date
)
returns table (
  villa_id        uuid,
  villa_name      text,
  villa_mode      public.villa_mode,
  whole_available boolean,
  free_rooms      int,
  total_rooms     int,
  nightly_rate    int
)
language sql
stable
security definer
set search_path = public
as $$
  with held as (
    select br.room_id
    from public.booking_rooms br
    where public.holds_inventory(br.status)
      and public.stay_range(br.check_in, br.check_out)
          && public.stay_range(p_check_in, p_check_out)
  )
  select
    v.id,
    v.name,
    public.villa_stay_mode(v.id, p_check_in, p_check_out),
    -- A whole-villa stay needs every bedroom free.
    (count(*) filter (where r.id in (select room_id from held)) = 0) as whole_available,
    count(*) filter (where r.id not in (select room_id from held))::int as free_rooms,
    count(*)::int as total_rooms,
    v.base_rate
  from public.villas v
  join public.rooms r on r.villa_id = v.id
  where v.status = 'active'
  group by v.id, v.name, v.mode, v.base_rate;
$$;

create or replace function public.create_booking(
  p_customer_id       uuid,
  p_villa_id          uuid,
  p_room_ids          uuid[],
  p_check_in          date,
  p_check_out         date,
  p_adults            int,
  p_children          int,
  p_source            public.booking_source,
  p_nightly_rate      int,
  p_discount          int default 0,
  p_tax_rate          numeric default 0.180,
  p_advance           int default 0,
  p_special_requests  text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode      public.villa_mode;
  v_capacity  int;
  v_nights    int;
  v_booking   public.bookings%rowtype;
  v_conflicts text;
begin
  if not public.is_admin() then
    raise exception 'Only staff can create bookings' using errcode = '42501';
  end if;

  if p_check_out <= p_check_in then
    raise exception 'Check-out must be after check-in' using errcode = '22007';
  end if;

  if not exists (select 1 from public.customers where id = p_customer_id) then
    raise exception 'That guest does not exist yet — create the customer first'
      using errcode = '23503';
  end if;

  select public.villa_stay_mode(id, p_check_in, p_check_out), capacity into v_mode, v_capacity
  from public.villas where id = p_villa_id;
  if v_mode is null then
    raise exception 'Villa not found' using errcode = '23503';
  end if;

  if (p_adults + p_children) > v_capacity then
    raise exception 'That villa sleeps %, and this booking is for %',
      v_capacity, p_adults + p_children using errcode = '23514';
  end if;

  -- Name every clash, not just the first.
  select string_agg(
           reference || ' (' || check_in::text || ' to ' || check_out::text || ')', ', ')
    into v_conflicts
  from public.find_booking_conflicts(p_villa_id, p_room_ids, p_check_in, p_check_out, null);

  if v_conflicts is not null then
    raise exception 'Those dates are already held by %', v_conflicts
      using errcode = '23P01';
  end if;

  v_nights := p_check_out - p_check_in;

  -- Only these two statements can lose a race, so only these are guarded.
  begin
    insert into public.bookings (
      reference, customer_id, villa_id, booking_mode,
      check_in, check_out, adults, children, source,
      status, payment_status,
      nightly_rate, nights, discount, tax_rate, amount_paid, special_requests
    ) values (
      public.next_booking_reference(),
      p_customer_id, p_villa_id, v_mode,
      p_check_in, p_check_out, p_adults, p_children, p_source,
      case when p_advance > 0
        then 'confirmed'::public.booking_status
        else 'pending_payment'::public.booking_status
      end,
      case when p_advance > 0
        then 'partial'::public.payment_status
        else 'pending'::public.payment_status
      end,
      p_nightly_rate, v_nights, p_discount, p_tax_rate, p_advance, p_special_requests
    )
    returning * into v_booking;

    perform public.sync_booking_rooms(v_booking.id, p_room_ids);
  exception
    when exclusion_violation then
      raise exception 'Those dates were taken while you were filling the form — reload and try again'
        using errcode = '23P01';
  end;

  -- The advance may settle the booking outright; let the money decide (BR6).
  if p_advance > 0 then
    perform public.recalculate_payment_status(v_booking.id);
    select * into v_booking from public.bookings where id = v_booking.id;
  end if;

  return v_booking;
end;
$$;

create or replace function public.update_booking(
  p_booking_id        uuid,
  p_villa_id          uuid,
  p_room_ids          uuid[],
  p_check_in          date,
  p_check_out         date,
  p_adults            int,
  p_children          int,
  p_source            public.booking_source,
  p_nightly_rate      int,
  p_weekend_surcharge int default 0,
  p_seasonal_surcharge int default 0,
  p_extra_guest_charge int default 0,
  p_add_ons           int default 0,
  p_discount          int default 0,
  p_tax_rate          numeric default 0.180,
  p_special_requests  text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing  public.bookings%rowtype;
  v_mode      public.villa_mode;
  v_capacity  int;
  v_conflicts text;
  v_booking   public.bookings%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only staff can edit bookings' using errcode = '42501';
  end if;

  select * into v_existing from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'Booking not found' using errcode = '23503';
  end if;

  -- A stay that has already been released is history; re-dating it would
  -- silently resurrect a hold on inventory someone else may now have.
  if not public.holds_inventory(v_existing.status) then
    raise exception 'This booking is % and can no longer be edited',
      replace(v_existing.status::text, '_', ' ') using errcode = '23514';
  end if;

  if p_check_out <= p_check_in then
    raise exception 'Check-out must be after check-in' using errcode = '22007';
  end if;

  select public.villa_stay_mode(id, p_check_in, p_check_out), capacity into v_mode, v_capacity
  from public.villas where id = p_villa_id;
  if v_mode is null then
    raise exception 'Villa not found' using errcode = '23503';
  end if;

  if (p_adults + p_children) > v_capacity then
    raise exception 'That villa sleeps %, and this booking is for %',
      v_capacity, p_adults + p_children using errcode = '23514';
  end if;

  -- Ignoring itself is the whole difference from create_booking.
  select string_agg(
           reference || ' (' || check_in::text || ' to ' || check_out::text || ')', ', ')
    into v_conflicts
  from public.find_booking_conflicts(
    p_villa_id, p_room_ids, p_check_in, p_check_out, p_booking_id);

  if v_conflicts is not null then
    raise exception 'Those dates are already held by %', v_conflicts
      using errcode = '23P01';
  end if;

  begin
    update public.bookings
       set villa_id           = p_villa_id,
           booking_mode       = v_mode,
           check_in           = p_check_in,
           check_out          = p_check_out,
           nights             = p_check_out - p_check_in,
           adults             = p_adults,
           children           = p_children,
           source             = p_source,
           nightly_rate       = p_nightly_rate,
           weekend_surcharge  = p_weekend_surcharge,
           seasonal_surcharge = p_seasonal_surcharge,
           extra_guest_charge = p_extra_guest_charge,
           add_ons            = p_add_ons,
           discount           = p_discount,
           tax_rate           = p_tax_rate,
           special_requests   = p_special_requests
     where id = p_booking_id
    returning * into v_booking;

    perform public.sync_booking_rooms(p_booking_id, p_room_ids);
  exception
    when exclusion_violation then
      raise exception 'Those dates were taken while you were editing — reload and try again'
        using errcode = '23P01';
  end;

  -- Re-pricing can move a booking either side of settled (BR6).
  perform public.recalculate_payment_status(p_booking_id);
  select * into v_booking from public.bookings where id = p_booking_id;

  insert into public.activity_events (entity_id, kind, title, detail, actor)
  values (
    p_booking_id, 'booking', 'Booking edited',
    case
      when v_existing.check_in <> p_check_in or v_existing.check_out <> p_check_out
        then 'Dates changed to ' || p_check_in::text || ' to ' || p_check_out::text
      when v_existing.villa_id <> p_villa_id then 'Moved to another villa'
      else 'Details updated'
    end,
    coalesce(auth.email(), 'Staff')
  );

  return v_booking;
end;
$$;

create or replace function public.request_booking(
  p_villa_id        uuid,
  p_room_ids        uuid[],
  p_check_in        date,
  p_check_out       date,
  p_adults          int,
  p_children        int default 0,
  p_special_requests text default null,
  p_check_in_time   time default null,
  p_check_out_time  time default null,
  p_prefs           jsonb default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_villa       public.villas%rowtype;
  v_nights      int;
  v_rate        int;
  v_tax         numeric(4,3);
  v_conflicts   text;
  v_booking     public.bookings%rowtype;
  v_capacity    int;
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Sign in before booking' using errcode = '42501';
  end if;

  v_customer_id := public.current_customer_id();
  if v_customer_id is null then
    insert into public.customers (name, phone, email, guest_type)
    select
      coalesce(nullif(p.full_name, ''), split_part(u.email, '@', 1)),
      '',
      lower(u.email),
      'new'
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = auth.uid()
    returning id into v_customer_id;

    update public.profiles set customer_id = v_customer_id where id = auth.uid();
  end if;

  select * into v_villa from public.villas where id = p_villa_id;
  if not found then
    raise exception 'No such villa' using errcode = '23503';
  end if;
  if v_villa.status <> 'active' then
    raise exception 'That villa is not taking bookings' using errcode = '23514';
  end if;

  v_nights := p_check_out - p_check_in;
  if v_nights < 1 then
    raise exception 'The departure must be after the arrival' using errcode = '23514';
  end if;

  if public.villa_stay_mode(p_villa_id, p_check_in, p_check_out) = 'split' then
    if p_room_ids is null or cardinality(p_room_ids) = 0 then
      raise exception 'Choose at least one room' using errcode = '23514';
    end if;
    select coalesce(sum(base_rate), 0), coalesce(sum(capacity), 0)
      into v_rate, v_capacity
    from public.rooms
    where id = any (p_room_ids) and villa_id = p_villa_id;

    if v_rate = 0 then
      raise exception 'Those rooms do not belong to that villa' using errcode = '23503';
    end if;
  else
    v_rate := v_villa.base_rate;
    v_capacity := v_villa.capacity;
  end if;

  if (p_adults + p_children) > v_capacity then
    raise exception 'That sleeps %, and you have asked for %',
      v_capacity, p_adults + p_children using errcode = '23514';
  end if;

  v_tax := case when v_rate > 7500 then 0.180 else 0.120 end;

  select string_agg(reference, ', ') into v_conflicts
  from public.find_booking_conflicts(
    p_villa_id, case when public.villa_stay_mode(p_villa_id, p_check_in, p_check_out) = 'split' then p_room_ids else '{}'::uuid[] end,
    p_check_in, p_check_out, null);

  if v_conflicts is not null then
    raise exception 'Those dates are no longer available' using errcode = '23P01';
  end if;

  begin
    insert into public.bookings (
      reference, customer_id, villa_id, booking_mode,
      check_in, check_out, check_in_time, check_out_time,
      adults, children, source,
      status, payment_status, nightly_rate, nights, tax_rate,
      amount_paid, special_requests
    ) values (
      public.next_booking_reference(),
      v_customer_id, p_villa_id, public.villa_stay_mode(p_villa_id, p_check_in, p_check_out),
      p_check_in, p_check_out, p_check_in_time, p_check_out_time,
      p_adults, p_children, 'website',
      'pending_payment', 'pending', v_rate, v_nights, v_tax,
      0, left(coalesce(p_special_requests, ''), 1000)
    )
    returning * into v_booking;

    perform public.sync_booking_rooms(
      v_booking.id,
      case when public.villa_stay_mode(p_villa_id, p_check_in, p_check_out) = 'split' then p_room_ids else null end);
  exception
    when exclusion_violation then
      raise exception 'Those dates were taken a moment ago — please pick others'
        using errcode = '23P01';
  end;

  perform public.save_stay_preferences(v_booking.id, null, p_prefs);

  perform public.notify_staff(
    'booking', 'New booking from the guest portal',
    v_booking.reference || ' - ' || v_villa.name, v_booking.id);

  return v_booking;
end;
$$;
