-- Store kredit (11.12.2026, vlasnik): kupac dobija 10% od plaćenog iznosa nazad kao
-- dinare na svom računu, važe 30 dana od preuzimanja paketa.
--
-- Model je "novčanik + knjiga": jedan novčanik po broju telefona kupca (kupci nemaju naloge,
-- telefon je obavezan u kasi), svaki upis kredita je zaseban red sa svojim rokom
-- (credit_grants), a svako trošenje je red u credit_spends. Isti model kasnije nosi i
-- kredit za povraćaj robe (source 'return') i poklon kartice (novčanik kind 'gift' bez
-- telefona, source 'gift'), bez novih tabela.
--
-- Pravila:
--  * Kredit za kupovinu nastaje odmah uz porudžbinu kao 'pending' i aktivira se kad
--    porudžbina dobije status 'delivered' (plaćanje je pouzećem, novac je tada naplaćen).
--    Rok važenja teče od aktivacije.
--  * Otkazana porudžbina: njen kredit koji još čeka se poništava, a kredit potrošen na nju
--    vraća se kupcu (sa najmanje 7 dana roka).
--  * Troši se prvo kredit kome rok najpre ističe.
--  * Tabele su samo za server (service role); javni ključevi nemaju nikakav pristup.

create table public.credit_wallets (
  id uuid primary key default gen_random_uuid(),
  -- Tajni kod novčanika (npr. EXIT-7KQ3-M9PX). Ko ima kod, vidi i troši kredit.
  code text not null unique check (code ~ '^EXIT-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  -- Broj telefona u domaćem obliku (064...), kao nationalPhone() u kodu sajta.
  phone_key text unique,
  kind text not null default 'customer' check (kind in ('customer', 'gift')),
  name text,
  email text,
  created_at timestamptz not null default now(),
  check (kind = 'gift' or phone_key is not null)
);

create table public.credit_grants (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.credit_wallets (id) on delete cascade,
  source text not null check (source in ('purchase', 'return', 'gift', 'manual')),
  order_id uuid references public.customer_orders (id) on delete set null,
  amount numeric not null check (amount > 0),
  remaining numeric not null check (remaining >= 0 and remaining <= amount),
  status text not null default 'pending' check (status in ('pending', 'active', 'void')),
  valid_days integer not null default 30 check (valid_days > 0),
  activated_at timestamptz,
  expires_at timestamptz,
  -- Kad je kupcu javljeno da je kredit spreman, i kad je dobio podsetnik pred istek.
  ready_notified_at timestamptz,
  reminded_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'active' or expires_at is not null)
);
create unique index credit_grants_one_per_order on public.credit_grants (order_id)
  where source = 'purchase';
create index credit_grants_wallet on public.credit_grants (wallet_id, status, expires_at);

create table public.credit_spends (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.credit_wallets (id) on delete cascade,
  grant_id uuid not null references public.credit_grants (id) on delete cascade,
  order_id uuid references public.customer_orders (id) on delete set null,
  amount numeric not null check (amount > 0),
  reversed_at timestamptz,
  created_at timestamptz not null default now()
);
create index credit_spends_order on public.credit_spends (order_id);

alter table public.customer_orders
  add column credit_used numeric not null default 0 check (credit_used >= 0),
  add column credit_earned numeric not null default 0 check (credit_earned >= 0);

alter table public.credit_wallets enable row level security;
alter table public.credit_grants enable row level security;
alter table public.credit_spends enable row level security;
revoke all on public.credit_wallets, public.credit_grants, public.credit_spends from anon, authenticated;

-- Stanje novčanika: raspoloživo, sledeći istek i kredit koji čeka preuzimanje paketa.
create or replace function public.credit_wallet_state(p_code text)
returns table (
  wallet_id uuid,
  balance numeric,
  next_expiry timestamptz,
  next_expiry_amount numeric,
  pending numeric
)
language sql
stable
set search_path = ''
as $$
  with w as (select id from public.credit_wallets where code = upper(trim(p_code))),
  live as (
    select g.remaining, g.expires_at
    from public.credit_grants g join w on g.wallet_id = w.id
    where g.status = 'active' and g.remaining > 0 and g.expires_at > now()
  ),
  first_expiry as (select min(expires_at) as at from live)
  select
    w.id,
    coalesce((select sum(remaining) from live), 0),
    (select at from first_expiry),
    coalesce((select sum(remaining) from live where expires_at = (select at from first_expiry)), 0),
    coalesce((select sum(g.remaining) from public.credit_grants g
              where g.wallet_id = w.id and g.status = 'pending'), 0)
  from w;
$$;

-- Troši tačno p_amount sa novčanika na porudžbinu (sve ili ništa) i umanjuje iznos
-- porudžbine. Greška ako kod ne postoji ili kredita nema dovoljno.
create or replace function public.credit_spend(p_order uuid, p_code text, p_amount numeric)
returns numeric
language plpgsql
set search_path = ''
as $$
declare
  v_wallet uuid;
  v_left numeric := p_amount;
  v_take numeric;
  g record;
begin
  if p_amount is null or p_amount <= 0 then
    return 0;
  end if;
  select id into v_wallet from public.credit_wallets where code = upper(trim(p_code)) for update;
  if v_wallet is null then
    raise exception 'KREDIT_NEMA_KODA';
  end if;
  for g in
    select id, remaining from public.credit_grants
    where wallet_id = v_wallet and status = 'active' and remaining > 0 and expires_at > now()
    order by expires_at, created_at
    for update
  loop
    exit when v_left <= 0;
    v_take := least(g.remaining, v_left);
    update public.credit_grants set remaining = remaining - v_take where id = g.id;
    insert into public.credit_spends (wallet_id, grant_id, order_id, amount)
      values (v_wallet, g.id, p_order, v_take);
    v_left := v_left - v_take;
  end loop;
  if v_left > 0 then
    raise exception 'KREDIT_NEDOVOLJNO';
  end if;
  update public.customer_orders
    set credit_used = credit_used + p_amount, total = total - p_amount
    where id = p_order;
  return p_amount;
end;
$$;

-- Upisuje kredit za kupovinu (čeka preuzimanje paketa) na novčanik broja telefona.
-- Novčanik se pravi ako ne postoji; p_new_code je predlog koda za novi novčanik.
-- Vraća kod novčanika i da li je novčanik upravo napravljen.
create or replace function public.credit_reward(
  p_order uuid,
  p_phone_key text,
  p_name text,
  p_email text,
  p_amount numeric,
  p_new_code text,
  p_valid_days integer default 30
)
returns table (wallet_code text, wallet_created boolean)
language plpgsql
set search_path = ''
as $$
declare
  v_wallet uuid;
  v_code text;
  v_created boolean := false;
begin
  select id, code into v_wallet, v_code from public.credit_wallets
    where phone_key = p_phone_key for update;
  if v_wallet is null then
    insert into public.credit_wallets (code, phone_key, name, email)
      values (p_new_code, p_phone_key, nullif(trim(p_name), ''), nullif(trim(p_email), ''))
      returning id, code into v_wallet, v_code;
    v_created := true;
  else
    update public.credit_wallets
      set name = coalesce(nullif(trim(p_name), ''), name),
          email = coalesce(email, nullif(trim(p_email), ''))
      where id = v_wallet;
  end if;
  if p_amount > 0 then
    insert into public.credit_grants (wallet_id, source, order_id, amount, remaining, valid_days)
      values (v_wallet, 'purchase', p_order, p_amount, p_amount, p_valid_days);
    update public.customer_orders set credit_earned = p_amount where id = p_order;
  end if;
  return query select v_code, v_created;
end;
$$;

-- Status porudžbine vodi kredit, bez obzira odakle se menja (administracija, SQL).
create or replace function public.credit_follow_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' then
    update public.credit_grants
      set status = 'active',
          activated_at = now(),
          expires_at = now() + make_interval(days => valid_days)
      where order_id = new.id and source = 'purchase' and status = 'pending';
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    -- Kredit zarađen ovom porudžbinom: poništava se dok nije potrošen.
    update public.credit_grants
      set status = 'void', remaining = 0
      where order_id = new.id and source = 'purchase' and status in ('pending', 'active');
    -- Kredit potrošen na ovu porudžbinu vraća se kupcu, sa najmanje 7 dana roka.
    update public.credit_grants g
      set remaining = least(g.amount, g.remaining + s.amount),
          expires_at = greatest(g.expires_at, now() + interval '7 days')
      from (
        select grant_id, sum(amount) as amount from public.credit_spends
        where order_id = new.id and reversed_at is null
        group by grant_id
      ) s
      where g.id = s.grant_id and g.status = 'active';
    update public.credit_spends set reversed_at = now()
      where order_id = new.id and reversed_at is null;
  end if;
  return new;
end;
$$;

create trigger customer_orders_credit
  after update of status on public.customer_orders
  for each row execute function public.credit_follow_order_status();

revoke all on function public.credit_wallet_state(text) from public, anon, authenticated;
revoke all on function public.credit_spend(uuid, text, numeric) from public, anon, authenticated;
revoke all on function public.credit_reward(uuid, text, text, text, numeric, text, integer)
  from public, anon, authenticated;
revoke all on function public.credit_follow_order_status() from public, anon, authenticated;
grant execute on function public.credit_wallet_state(text) to service_role;
grant execute on function public.credit_spend(uuid, text, numeric) to service_role;
grant execute on function public.credit_reward(uuid, text, text, text, numeric, text, integer)
  to service_role;
grant select, insert, update, delete on public.credit_wallets, public.credit_grants, public.credit_spends
  to service_role;
