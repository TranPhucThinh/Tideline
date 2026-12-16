-- Mark payables paid from daily spending money: they still remind until paid,
-- but stay out of the payables fund totals so the two modules never double count.
begin;
alter table public.payable_items
  add column if not exists paid_from_spending boolean not null default false;

-- Keep the owner lock and all validation inside the security-definer RPC.
create or replace function public.mutate_payables(p_action text, p_payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  i public.payable_items;
  o public.payable_overrides;
  item_id uuid;
  seq integer;
  amount_value bigint;
  due_date date;
  paid_date date;
  effective date;
  start_day integer;
  cycle record;
begin
  if u is null then raise exception 'Bạn cần đăng nhập.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 91009));
  if p_action = 'settings' then
    start_day := (p_payload->>'day_start')::integer;
    amount_value := (p_payload->>'income')::bigint;
    if start_day is null or start_day not between 1 and 31 or amount_value < 0 or amount_value > 1000000000000 then
      raise exception 'Ngày kỳ lương hoặc thu nhập không hợp lệ.' using errcode = '23514';
    end if;
    if exists(select 1 from public.payable_settings where user_id = u) then
      select end_date + 1 into effective from public.payable_period(today, u);
    else effective := '2000-01-01'; end if;
    insert into public.payable_settings values(u, effective, start_day, amount_value)
      on conflict(user_id, effective_from) do update set day_start = excluded.day_start, default_income = excluded.default_income;
    return;
  elsif p_action = 'income' then
    effective := (p_payload->>'cycle_start')::date;
    if effective is null or effective not between '2000-01-01' and '2100-12-31' or
       effective <> (select start_date from public.payable_period(effective, u)) then
      raise exception 'Kỳ lương không hợp lệ.' using errcode = '23514'; end if;
    amount_value := (p_payload->>'amount')::bigint;
    if amount_value is null then delete from public.payable_incomes where user_id = u and cycle_start = effective;
    else insert into public.payable_incomes values(u, effective, amount_value)
      on conflict(user_id, cycle_start) do update set amount = excluded.amount;
    end if;
    return;
  end if;
  item_id := (p_payload->>'id')::uuid;
  if item_id is null then raise exception 'Thiếu mã khoản.' using errcode = '23514'; end if;
  if p_action = 'create' then
    insert into public.payable_items(id,user_id,name,provider,note,kind,amount,first_due,count,estimated,paid_from_spending)
    values(item_id,u,trim(p_payload->>'name'),coalesce(p_payload->>'provider',''),coalesce(p_payload->>'note',''),
      p_payload->>'kind',(p_payload->>'amount')::bigint,(p_payload->>'first_due')::date,
      (p_payload->>'count')::integer,coalesce((p_payload->>'estimated')::boolean,false),
      coalesce((p_payload->>'paid_from_spending')::boolean,false))
    on conflict(id) do nothing;
    if not exists(select 1 from public.payable_items where id = item_id and user_id = u) then
      raise exception 'Không tìm thấy khoản.' using errcode = 'P0002'; end if;
    return;
  end if;
  select * into i from public.payable_items where id = item_id and user_id = u for update;
  if not found then raise exception 'Không tìm thấy khoản.' using errcode = 'P0002'; end if;
  if p_action = 'delete' then
    if exists(select 1 from public.payable_overrides where payable_overrides.item_id = i.id and paid_on is not null) then
      raise exception 'Khoản có lịch sử thanh toán không thể xóa. Hãy ngừng gia hạn hoặc hoàn tác lần đánh dấu nhầm.' using errcode = '23514'; end if;
    delete from public.payable_items where id = i.id;
    return;
  elsif p_action = 'edit' then
    -- A schedule correction must not erase a paid snapshot or removal marker.
    if i.kind = 'once' and (p_payload ? 'first_due' or p_payload ? 'amount') then
      if exists(select 1 from public.payable_overrides where payable_overrides.item_id = i.id and (paid_on is not null or removed)) then
        raise exception 'Không sửa lịch hoặc số tiền đã trả hoặc đã xóa khỏi kỳ.' using errcode = '23514'; end if;
      update public.payable_items set first_due = coalesce((p_payload->>'first_due')::date, first_due),
        amount = coalesce((p_payload->>'amount')::bigint, amount) where id = i.id;
      delete from public.payable_overrides where payable_overrides.item_id = i.id;
    end if;
    update public.payable_items set name = trim(p_payload->>'name'), provider = coalesce(p_payload->>'provider',''),
      note = coalesce(p_payload->>'note',''), estimated = coalesce((p_payload->>'estimated')::boolean,estimated),
      paid_from_spending = coalesce((p_payload->>'paid_from_spending')::boolean,paid_from_spending) where id = i.id;
    return;
  elsif p_action = 'stop' then
    if i.stop_from is not null then raise exception 'Khoản này đã được đặt lịch ngừng gia hạn.' using errcode = '23514'; end if;
    effective := (p_payload->>'stop_from')::date;
    if i.kind <> 'subscription' or effective is null or effective <= today or effective > '2100-12-31' then
      raise exception 'Chỉ ngừng khoản định kỳ từ một ngày trong tương lai.' using errcode = '23514'; end if;
    update public.payable_items set stop_from = effective where id = i.id;
    return;
  end if;
  seq := (p_payload->>'sequence')::integer;
  if seq is null or seq < 0 or seq > 1211 or (i.kind = 'once' and seq <> 0) or (i.kind = 'installment' and seq >= i.count) then
    raise exception 'Lần thanh toán không hợp lệ.' using errcode = '23514'; end if;
  due_date := public.payable_month_date(i.first_due, seq);
  select * into o from public.payable_overrides where payable_overrides.item_id = i.id and sequence = seq;
  if i.stop_from is not null and due_date >= i.stop_from and o.paid_on is null then
    raise exception 'Lần thanh toán này đã ngừng gia hạn.' using errcode = '23514'; end if;
  if p_action = 'remove' then
    select * into cycle from public.payable_period(today, u);
    if due_date < cycle.start_date or due_date > cycle.end_date then
      raise exception 'Chỉ xóa lần thanh toán trong kỳ lương hiện tại.' using errcode = '23514'; end if;
    if o.paid_on is not null then
      raise exception 'Không xóa lần thanh toán đã trả.' using errcode = '23514'; end if;
    if o.removed then return; end if;
    amount_value := coalesce(o.amount,
      (select amount from public.payable_prices where payable_prices.item_id = i.id and from_sequence <= seq order by from_sequence desc limit 1), i.amount);
    insert into public.payable_overrides(user_id,item_id,sequence,amount,paid_on,removed)
      values(u,i.id,seq,amount_value,null,true)
      on conflict on constraint payable_overrides_pkey do update set removed = true;
    return;
  end if;
  if o.removed then
    raise exception 'Lần thanh toán này đã xóa khỏi kỳ.' using errcode = '23514'; end if;
  if p_action = 'undo' then
    update public.payable_overrides set paid_on = null where payable_overrides.item_id = i.id and sequence = seq;
    return;
  end if;
  if p_action = 'pay' and o.paid_on is not null then return; end if;
  if o.paid_on is not null then raise exception 'Không sửa số tiền đã thanh toán.' using errcode = '23514'; end if;
  amount_value := coalesce((p_payload->>'amount')::bigint, o.amount,
    (select amount from public.payable_prices where payable_prices.item_id = i.id and from_sequence <= seq order by from_sequence desc limit 1), i.amount);
  if amount_value is null or amount_value < 1 or amount_value > 1000000000000 then
    raise exception 'Số tiền không hợp lệ.' using errcode = '23514'; end if;
  if p_action = 'price' then
    if i.kind <> 'subscription' or due_date < today then raise exception 'Chỉ đổi giá các lần định kỳ từ hôm nay trở đi.' using errcode = '23514'; end if;
    delete from public.payable_prices where payable_prices.item_id = i.id and from_sequence >= seq;
    insert into public.payable_prices values(u,i.id,seq,amount_value);
  elsif p_action in ('amount','pay') then
    paid_date := case when p_action = 'pay' then (p_payload->>'paid_on')::date else null end;
    if p_action = 'pay' and (paid_date is null or paid_date > today or paid_date < '2000-01-01') then
      raise exception 'Ngày trả phải từ năm 2000 đến hôm nay.' using errcode = '23514'; end if;
    insert into public.payable_overrides(user_id,item_id,sequence,amount,paid_on) values(u,i.id,seq,amount_value,paid_date)
      on conflict on constraint payable_overrides_pkey do update set amount = excluded.amount, paid_on = excluded.paid_on;
  else raise exception 'Thao tác không hợp lệ.' using errcode = '23514';
  end if;
end $$;

revoke all on function public.mutate_payables(text,jsonb) from public;
grant execute on function public.mutate_payables(text,jsonb) to authenticated;
commit;
