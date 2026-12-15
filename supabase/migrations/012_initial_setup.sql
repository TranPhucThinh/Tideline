-- Initial setup for new users: ask cycle start day + daily limit on first use and apply
-- them from the signup date, so a user joining mid-cycle starts from zero.

-- Existing users already configured the app; only users created after this migration see setup.
alter table public.profiles
  add column if not exists setup_done boolean not null default false;
update public.profiles set setup_done = true where setup_done = false;

-- The signup date is the ledger start, so use the app's business date, not UTC.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, default_limit)
  values (new.id, 100000)
  on conflict (id) do nothing;

  insert into public.limit_settings (user_id, default_limit, day_start, effective_from)
  values (new.id, 100000, 1, (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  on conflict do nothing;

  return new;
end;
$$;

-- Save the initial settings effective from the user's first day and mark setup done, atomically.
create or replace function public.complete_setup(
  p_default_limit numeric,
  p_day_start integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_start date;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select min(effective_from) into v_start
  from public.limit_settings
  where user_id = v_user_id;

  perform public.save_limit_settings(
    p_default_limit,
    p_day_start,
    coalesce(v_start, (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  );

  update public.profiles set setup_done = true where id = v_user_id;
end;
$$;

revoke all on function public.complete_setup(numeric, integer) from public;
grant execute on function public.complete_setup(numeric, integer) to authenticated;
