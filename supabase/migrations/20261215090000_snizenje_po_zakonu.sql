-- Sniženje po zakonu (vlasnik, 15. 12. 2026)
-- ===========================================
-- Zakon o trgovini (izmene, Sl. glasnik RS 35/2026), čl. 37 st. 3–5:
--   * prethodna cena je najniža cena po kojoj je trgovac nudio robu tokom 30 dana pre
--     početka sniženja;
--   * za robu u ponudi kraće od 30 dana: najniža cena u periodu ne kraćem od 15 dana;
--   * kad se cena u istom sniženju postepeno spušta, prethodna cena ostaje ona s početka.
--
-- Kako radi:
-- 1. Svaka promena maloprodajne cene beleži se u private.product_price_log (zapis počinje danas).
-- 2. Kad vlasnik u adminu uključi „Na sniženju“ i u istom čuvanju spusti cenu, baza sama upisuje
--    početak sniženja i prethodnu cenu: najnižu poznatu cenu u 30 dana pre toga (zapis cena,
--    cene iz porudžbina i cena pre izmene). Vlasnik je ne kuca i ne može da je poveća.
-- 3. Dok sniženje traje, prethodna cena se ne menja. Kad se cena vrati na prethodnu ili višu,
--    sniženje se samo završava.
-- 4. Sajt prikazuje −X% i precrtanu cenu samo dok je prethodna cena viša od sadašnje i najduže
--    60 dana od početka (src/lib/sale.ts).
--
-- Stara oznaka on_sale iz Lovable-a („−40%“ izračunato iz sadašnje cene, nikad stvarna ranija
-- cena) se ovde gasi i više ne znači ništa bez upisane prethodne cene.

alter table public.products add column if not exists sale_reference_price numeric(10, 2);
alter table public.products add column if not exists sale_started_at timestamptz;

-- ---------------------------------------------------------------------------
-- Zapis cena
-- ---------------------------------------------------------------------------
create schema if not exists private;

create table if not exists private.product_price_log (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  retail numeric(10, 2) not null,
  valid_from timestamptz not null default now()
);
create index if not exists product_price_log_product_idx
  on private.product_price_log (product_id, valid_from);
revoke all on private.product_price_log from public;

-- Današnje cene su početak zapisa.
insert into private.product_price_log (product_id, retail, valid_from)
select p.id, p.retail, now()
from public.products p
where not exists (select 1 from private.product_price_log l where l.product_id = p.id);

create or replace function private.log_product_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.retail is distinct from old.retail then
    insert into private.product_price_log (product_id, retail) values (new.id, new.retail);
  end if;
  return null;
end;
$$;

drop trigger if exists products_price_log on public.products;
create trigger products_price_log
  after insert or update of retail on public.products
  for each row execute function private.log_product_price();

-- ---------------------------------------------------------------------------
-- Prethodna cena: najniža poznata cena u 30 dana pre p_start
-- ---------------------------------------------------------------------------
create or replace function private.sale_reference_price(
  p_id uuid,
  p_start timestamptz,
  p_before numeric
)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select least(
    -- cena neposredno pre sniženja
    p_before,
    -- cena koja je važila na početku 30 dana
    (select l.retail from private.product_price_log l
      where l.product_id = p_id and l.valid_from <= p_start - interval '30 days'
      order by l.valid_from desc limit 1),
    -- sve cene koje su počele da važe u tih 30 dana
    (select min(l.retail) from private.product_price_log l
      where l.product_id = p_id
        and l.valid_from > p_start - interval '30 days' and l.valid_from < p_start),
    -- cene po kojima je model zaista poručivan u tih 30 dana
    (select min(i.unit_price) from public.customer_order_items i
      join public.customer_orders o on o.id = i.order_id
      where i.product_id = p_id and o.status <> 'cancelled'
        and i.created_at >= p_start - interval '30 days' and i.created_at < p_start),
    -- dok zapis cena ne pokriva celih 30 dana: i poslednja cena iz porudžbine pre toga,
    -- jer je mogla da važi i u tom periodu
    (select i.unit_price from public.customer_order_items i
      join public.customer_orders o on o.id = i.order_id
      where i.product_id = p_id and o.status <> 'cancelled'
        and i.created_at < p_start - interval '30 days'
        and not exists (
          select 1 from private.product_price_log l
          where l.product_id = p_id and l.valid_from <= p_start - interval '30 days'
        )
      order by i.created_at desc limit 1)
  );
$$;

-- ---------------------------------------------------------------------------
-- Čuvar sniženja: početak i prethodnu cenu upisuje samo baza
-- ---------------------------------------------------------------------------
create or replace function private.products_sale_on_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Nov model nema prethodnu cenu. on_sale se ovde ne dira: kod upsert-a bi to promenilo i
  -- vrednost koju admin šalje za postojeći model.
  new.sale_started_at := null;
  new.sale_reference_price := null;
  return new;
end;
$$;

create or replace function private.products_sale_on_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reference numeric;
begin
  if not coalesce(new.on_sale, false) then
    new.sale_started_at := null;
    new.sale_reference_price := null;
    return new;
  end if;

  -- Sniženje traje: početak i prethodna cena ostaju isti (i kad se cena dalje spušta).
  if coalesce(old.on_sale, false)
     and old.sale_started_at is not null
     and old.sale_reference_price is not null then
    if new.retail >= old.sale_reference_price then
      -- Cena je vraćena na prethodnu ili višu: sniženje je završeno.
      new.on_sale := false;
      new.sale_started_at := null;
      new.sale_reference_price := null;
      return new;
    end if;
    new.sale_started_at := old.sale_started_at;
    new.sale_reference_price := old.sale_reference_price;
    return new;
  end if;

  -- Sniženje još nije počelo. Model mora biti u ponudi bar 15 dana.
  if new.created_at > now() - interval '15 days' then
    new.sale_started_at := null;
    new.sale_reference_price := null;
    return new;
  end if;

  reference := private.sale_reference_price(new.id, now(), old.retail);
  if new.retail < reference then
    new.sale_started_at := now();
    new.sale_reference_price := reference;
  else
    -- Oznaka je uključena, ali cena nije niža od prethodne: čeka se niža cena.
    new.sale_started_at := null;
    new.sale_reference_price := null;
  end if;
  return new;
end;
$$;

revoke all on function private.log_product_price() from public;
revoke all on function private.sale_reference_price(uuid, timestamptz, numeric) from public;
revoke all on function private.products_sale_on_insert() from public;
revoke all on function private.products_sale_on_update() from public;

drop trigger if exists products_sale_insert on public.products;
create trigger products_sale_insert
  before insert on public.products
  for each row execute function private.products_sale_on_insert();

drop trigger if exists products_sale_update on public.products;
create trigger products_sale_update
  before update on public.products
  for each row execute function private.products_sale_on_update();

-- Stara oznaka bez prethodne cene se gasi.
update public.products set on_sale = false where on_sale and sale_reference_price is null;

-- ---------------------------------------------------------------------------
-- Javni pogled: oznaka, prethodna cena i početak sniženja (nove kolone idu na kraj)
-- ---------------------------------------------------------------------------
grant select (on_sale, sale_reference_price, sale_started_at) on public.products to anon, authenticated;

create or replace view public.products_public
with (security_invoker = on) as
select
  id, sku, slug, name, category, fit, fabric, weight, color, description, sizes, retail,
  image_url, moq, delivery, active, sort_order, created_at, updated_at, gallery,
  inseam_cm, model_height_cm, on_sale, sale_reference_price, sale_started_at
from public.products
where active = true;
revoke all on public.products_public from anon, authenticated;
grant select on public.products_public to anon, authenticated;
grant all on public.products_public to service_role;
