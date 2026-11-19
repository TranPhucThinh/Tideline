\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select public.mutate_payables('settings', '{"day_start":25,"income":15000000}');
select public.mutate_payables('create', '{"id":"10000000-0000-0000-0000-000000000001","name":"Loan","provider":"","note":"","kind":"installment","amount":2200000,"first_due":"2026-10-31","count":6,"estimated":false}');
-- Replayed creation must not duplicate the item.
select public.mutate_payables('create', '{"id":"10000000-0000-0000-0000-000000000001","name":"Loan","provider":"","note":"","kind":"installment","amount":2200000,"first_due":"2026-10-31","count":6,"estimated":false}');
select public.mutate_payables('pay', '{"id":"10000000-0000-0000-0000-000000000001","sequence":0,"paid_on":"2020-01-01","amount":2200000}');
select public.mutate_payables('pay', '{"id":"10000000-0000-0000-0000-000000000001","sequence":0,"paid_on":"2020-01-02","amount":2500000}');
do $$ begin
  if (select count(*) from public.payable_items) <> 1 then raise exception 'duplicate item'; end if;
  if (select amount from public.payable_overrides limit 1) <> 2200000 then raise exception 'replay changed payment'; end if;
  begin
    perform public.mutate_payables('delete', '{"id":"10000000-0000-0000-0000-000000000001"}');
    raise exception 'paid item deleted';
  exception when check_violation then null; end;
  begin
    perform public.mutate_payables('amount', '{"id":"10000000-0000-0000-0000-000000000001","sequence":0,"amount":1}');
    raise exception 'paid amount edited';
  exception when check_violation then null; end;
  begin
    perform public.mutate_payables('pay', '{"id":"10000000-0000-0000-0000-000000000001","sequence":8,"paid_on":"2020-01-01"}');
    raise exception 'out-of-range occurrence accepted';
  exception when check_violation then null; end;
  begin
    perform public.mutate_payables('pay', jsonb_build_object('id','10000000-0000-0000-0000-000000000001','sequence',1,'paid_on',((now() at time zone 'Asia/Ho_Chi_Minh')::date + 7)::text));
    raise exception 'future payment accepted';
  exception when check_violation then null; end;
  begin
    update public.payable_items set amount = 1;
    raise exception 'direct write allowed';
  exception when insufficient_privilege then null; end;
end $$;
select public.mutate_payables('undo', '{"id":"10000000-0000-0000-0000-000000000001","sequence":0}');
do $$ begin
  if (select paid_on from public.payable_overrides limit 1) is not null then raise exception 'undo failed'; end if;
end $$;
select public.mutate_payables('create', '{"id":"10000000-0000-0000-0000-000000000003","name":"Sub","kind":"subscription","amount":500000,"first_due":"2026-01-31","count":null}');
select public.mutate_payables('stop', jsonb_build_object('id','10000000-0000-0000-0000-000000000003','stop_from',((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1)::text));
do $$ begin
  begin
    perform public.mutate_payables('stop', jsonb_build_object('id','10000000-0000-0000-0000-000000000003','stop_from',((now() at time zone 'Asia/Ho_Chi_Minh')::date + 40)::text));
    raise exception 'cancellation was extended and removed obligations resurrected';
  exception when check_violation then null; end;
end $$;
-- Exercise one-off correction, metadata, per-cycle income and subscription price paths.
select public.mutate_payables('create', '{"id":"10000000-0000-0000-0000-000000000004","name":"Order","kind":"once","amount":100000,"first_due":"2026-10-20","count":null}');
select public.mutate_payables('amount', '{"id":"10000000-0000-0000-0000-000000000004","sequence":0,"amount":120000}');
select public.mutate_payables('edit', '{"id":"10000000-0000-0000-0000-000000000004","name":"Renamed","provider":"Shopee","note":""}');
select public.mutate_payables('income', '{"cycle_start":"2026-10-25","amount":0}');
select public.mutate_payables('create', '{"id":"10000000-0000-0000-0000-000000000005","name":"Future sub","kind":"subscription","amount":500000,"first_due":"2090-01-31","count":null}');
select public.mutate_payables('pay', '{"id":"10000000-0000-0000-0000-000000000005","sequence":1,"paid_on":"2020-01-01"}');
select public.mutate_payables('price', '{"id":"10000000-0000-0000-0000-000000000005","sequence":0,"amount":600000}');
do $$ begin
  if (select amount from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000004') <> 120000 then raise exception 'metadata reset override'; end if;
  if (select amount from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000005') <> 500000 then raise exception 'price reset paid snapshot'; end if;
  if (select amount from public.payable_incomes where cycle_start = '2026-10-25') <> 0 then raise exception 'zero income lost'; end if;
end $$;
select public.mutate_payables('income', '{"cycle_start":"2026-10-25","amount":null}');
-- Removal dates follow the RPC's timezone, independently of the database timezone.
do $$
declare
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  cycle_start date := date_trunc('month', today)::date + 24;
  cycle_end date;
  action text;
  field text;
  bad_sequence integer;
  boundary integer;
  boundary_id uuid;
  boundary_date date;
begin
  if cycle_start > today then cycle_start := (cycle_start - interval '1 month')::date; end if;
  cycle_end := (cycle_start + interval '1 month')::date - 1;
  perform public.mutate_payables('create', jsonb_build_object(
    'id','10000000-0000-0000-0000-000000000006','name','Removal loan','kind','installment',
    'amount',300000,'first_due',(cycle_start - interval '1 month')::date,'count',3));
  perform public.mutate_payables('pay', jsonb_build_object(
    'id','10000000-0000-0000-0000-000000000006','sequence',0,'paid_on',today,'amount',310000));
  perform public.mutate_payables('amount', '{"id":"10000000-0000-0000-0000-000000000006","sequence":1,"amount":320000}');
  perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000006","sequence":1}');
  perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000006","sequence":1}');
  perform public.mutate_payables('amount', '{"id":"10000000-0000-0000-0000-000000000006","sequence":2,"amount":330000}');
  if not exists(select 1 from public.payable_items where id = '10000000-0000-0000-0000-000000000006' and count = 3 and stop_from is null) then
    raise exception 'removal deleted or changed recurring item'; end if;
  if (select count(*) from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000006') <> 3 or
     not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000006' and sequence = 0 and paid_on = today and amount = 310000 and not removed) or
     not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000006' and sequence = 1 and paid_on is null and amount = 320000 and removed) or
     not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000006' and sequence = 2 and paid_on is null and amount = 330000 and not removed) then
    raise exception 'removal changed history, snapshot, future occurrence or repeat marker'; end if;
  foreach bad_sequence in array array[-1,3,1212] loop
    begin
      perform public.mutate_payables('remove', jsonb_build_object('id','10000000-0000-0000-0000-000000000006','sequence',bad_sequence));
      raise exception 'invalid removal sequence accepted: %', bad_sequence;
    exception when check_violation then null; end;
  end loop;
  begin
    perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000006"}');
    raise exception 'missing removal sequence accepted';
  exception when check_violation then null; end;

  perform public.mutate_payables('create', jsonb_build_object(
    'id','10000000-0000-0000-0000-000000000007','name','Paid current','kind','once','amount',100000,'first_due',today));
  perform public.mutate_payables('pay', jsonb_build_object('id','10000000-0000-0000-0000-000000000007','sequence',0,'paid_on',today));
  begin
    perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000007","sequence":0}');
    raise exception 'paid current occurrence removed';
  exception when check_violation then null; end;
  if not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000007' and paid_on = today and not removed) then
    raise exception 'rejected removal changed paid history'; end if;

  perform public.mutate_payables('create', jsonb_build_object(
    'id','10000000-0000-0000-0000-000000000008','name','Removed one-off','kind','once','amount',100000,'first_due',today));
  perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000008","sequence":0}');
  foreach field in array array['amount','first_due'] loop
    begin
      perform public.mutate_payables('edit', jsonb_build_object('id','10000000-0000-0000-0000-000000000008','name','Correction')
        || case when field = 'amount' then jsonb_build_object(field,200000) else jsonb_build_object(field,today + 1) end);
      raise exception 'one-off edit erased removal: %', field;
    exception when check_violation then null; end;
  end loop;
  perform public.mutate_payables('edit', '{"id":"10000000-0000-0000-0000-000000000008","name":"Metadata correction","provider":"Store","note":"Keep marker"}');
  if not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000008' and removed) or
     not exists(select 1 from public.payable_items where id = '10000000-0000-0000-0000-000000000008' and first_due = today and amount = 100000 and name = 'Metadata correction') then
    raise exception 'one-off edit lost marker or changed schedule'; end if;
  begin
    perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000008","sequence":1}');
    raise exception 'one-off nonzero sequence accepted';
  exception when check_violation then null; end;

  -- Due today ensures price would otherwise be valid, not rejected as a past price.
  perform public.mutate_payables('create', jsonb_build_object(
    'id','10000000-0000-0000-0000-000000000009','name','Removed subscription','kind','subscription','amount',400000,'first_due',today));
  perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000009","sequence":0}');
  foreach action in array array['pay','amount','price','undo'] loop
    begin
      perform public.mutate_payables(action, jsonb_build_object('id','10000000-0000-0000-0000-000000000009','sequence',0,'amount',450000,'paid_on',today));
      raise exception 'removed occurrence accepted action: %', action;
    exception when check_violation then null; end;
  end loop;
  if not exists(select 1 from public.payable_overrides where item_id = '10000000-0000-0000-0000-000000000009' and removed and paid_on is null and amount = 400000) or
     exists(select 1 from public.payable_prices where item_id = '10000000-0000-0000-0000-000000000009') then
    raise exception 'rejected mutation changed removed occurrence'; end if;

  -- Inclusive cycle boundaries succeed; adjacent dates fail even though unpaid.
  for boundary in 0..3 loop
    boundary_id := ('10000000-0000-0000-0000-' || lpad((10 + boundary)::text,12,'0'))::uuid;
    boundary_date := case boundary when 0 then cycle_start when 1 then cycle_end when 2 then cycle_start - 1 else cycle_end + 1 end;
    perform public.mutate_payables('create', jsonb_build_object('id',boundary_id,'name','Cycle boundary','kind','once','amount',100000,'first_due',boundary_date));
    if boundary < 2 then
      perform public.mutate_payables('remove', jsonb_build_object('id',boundary_id,'sequence',0));
      if not exists(select 1 from public.payable_overrides where item_id = boundary_id and removed) then raise exception 'cycle boundary removal missing'; end if;
    else
      begin
        perform public.mutate_payables('remove', jsonb_build_object('id',boundary_id,'sequence',0));
        raise exception 'outside-cycle removal accepted: %', boundary_date;
      exception when check_violation then null; end;
      if exists(select 1 from public.payable_overrides where item_id = boundary_id) then raise exception 'outside-cycle removal wrote override'; end if;
    end if;
  end loop;
end $$;
select public.mutate_payables('settings', '{"day_start":10,"income":16000000}');
do $$ begin
  if exists(select 1 from public.payable_incomes) then raise exception 'income reset failed'; end if;
  if (select count(*) from public.payable_settings) <> 2 then raise exception 'setting history overwritten'; end if;
  if (select day_start from public.payable_settings where effective_from = '2000-01-01') <> 25 then raise exception 'old day changed'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$ begin
  if exists(select 1 from public.payable_items) then raise exception 'RLS leak'; end if;
  begin
    perform public.mutate_payables('delete', '{"id":"10000000-0000-0000-0000-000000000001"}');
    raise exception 'cross-user delete allowed';
  exception when no_data_found then null; end;
  if exists(select 1 from public.payable_overrides) then raise exception 'removal marker RLS leak'; end if;
  begin
    perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000006","sequence":1}');
    raise exception 'cross-user repeat removal allowed';
  exception when no_data_found then null; end;
  begin
    perform public.mutate_payables('remove', '{"id":"10000000-0000-0000-0000-000000000007","sequence":0}');
    raise exception 'cross-user removal allowed';
  exception when no_data_found then null; end;
end $$;
reset role;
-- The storage invariant holds even for a privileged writer, outside the RPC.
do $$ begin
  begin
    update public.payable_overrides set paid_on = (now() at time zone 'Asia/Ho_Chi_Minh')::date
      where item_id = '10000000-0000-0000-0000-000000000006' and sequence = 1;
    raise exception 'removed paid override accepted';
  exception when check_violation then null; end;
end $$;
-- Hand-calculated SQL date boundaries must match the UI's domain calculations.
delete from public.payable_settings where user_id = '00000000-0000-0000-0000-000000000002';
insert into public.payable_settings values ('00000000-0000-0000-0000-000000000002','2000-01-01',25,15000000), ('00000000-0000-0000-0000-000000000002','2026-11-25',10,16000000);
do $$ declare b record; begin
  if public.payable_month_date('2024-01-31',1) <> '2024-02-29'::date or public.payable_month_date('2024-01-31',2) <> '2024-03-31'::date then raise exception 'monthly anchor drift'; end if;
  select * into b from public.payable_period('2026-11-24','00000000-0000-0000-0000-000000000002');
  if b.start_date <> '2026-10-25'::date or b.end_date <> '2026-11-24'::date then raise exception 'old cycle changed'; end if;
  select * into b from public.payable_period('2026-11-25','00000000-0000-0000-0000-000000000002');
  if b.start_date <> '2026-11-25'::date or b.end_date <> '2026-12-09'::date then raise exception 'transition gap or overlap'; end if;
end $$;
rollback;
