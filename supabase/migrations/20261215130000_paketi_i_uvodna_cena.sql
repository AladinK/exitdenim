-- Paketi EXIT DUO / EXIT TRIO i uvodna cena novih modela (vlasnik, 15. 12. 2026).
--
-- 1) products.bundle_offer: model učestvuje u paketima (podrazumevano svi). Obračun paketa je u
--    kodu (src/lib/bundle-pricing.ts) i isti je u korpi i na serveru; ovde je samo učešće.
--
-- 2) Uvodna cena (promotivna prodaja, Zakon o trgovini čl. 36, „Sl. glasnik RS“ 52/2019 i
--    35/2026): roba koja se prvi put uvodi u ponudu sme da se nudi po nižoj ceni od redovne
--    koja sledi, najduže 60 dana. Vlasnik upisuje redovnu cenu (intro_regular_price) i poslednji
--    dan uvodne cene (intro_until). Da tvrdnja „posle tog datuma cena je X“ bude istinita, baza
--    sama podiže cenu na redovnu kad datum prođe. Redovna cena nije „prethodna cena“ i nikad se
--    ne prikazuje precrtana; sniženja i dalje vodi 20261215090000_snizenje_po_zakonu.sql.
--
-- Postojeće cene, istorija cena i porudžbine se ne menjaju.

alter table public.products
  add column if not exists bundle_offer boolean not null default true,
  add column if not exists intro_regular_price numeric(10,2),
  add column if not exists intro_until date;

comment on column public.products.bundle_offer is
  'Model učestvuje u paketima EXIT DUO / EXIT TRIO.';
comment on column public.products.intro_regular_price is
  'Redovna cena posle uvodnog perioda (promotivna prodaja novog modela). Nije prethodna cena.';
comment on column public.products.intro_until is
  'Poslednji dan uvodne cene; sutradan baza podiže cenu na intro_regular_price.';

-- ---------------------------------------------------------------------------
-- Čuvar uvodne cene
-- ---------------------------------------------------------------------------
create or replace function private.products_intro_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Belgrade')::date;
  first_day date;
begin
  if new.intro_regular_price is null and new.intro_until is null then
    return new;
  end if;
  if new.intro_regular_price is null or new.intro_until is null then
    raise exception 'Za uvodnu cenu upišite i redovnu cenu i datum do kog uvodna važi.'
      using errcode = '23514';
  end if;

  -- Cena je već na redovnoj (ili iznad): uvodnog perioda nema ili je završen.
  if new.retail >= new.intro_regular_price then
    new.intro_regular_price := null;
    new.intro_until := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if coalesce(new.on_sale, false) then
      raise exception 'Model ne može u isto vreme biti na sniženju i imati uvodnu cenu.'
        using errcode = '23514';
    end if;
    -- Uvodna cena koja već traje ne proverava se ponovo pri svakoj izmeni modela.
    if new.intro_regular_price is not distinct from old.intro_regular_price
       and new.intro_until is not distinct from old.intro_until then
      return new;
    end if;
    first_day := (old.created_at at time zone 'Europe/Belgrade')::date;
  else
    -- Nov model (kod upsert-a postojećeg modela tačnu proveru radi grana UPDATE).
    first_day := today;
  end if;

  if new.intro_until < today then
    raise exception 'Datum do kog važi uvodna cena je prošao.' using errcode = '23514';
  end if;
  if new.intro_until > first_day + 60 then
    raise exception
      'Uvodna cena novog modela sme da traje najduže 60 dana od dodavanja u katalog (do %).',
      to_char(first_day + 60, 'DD.MM.YYYY')
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.products_intro_guard() from public;

-- Ime počinje sa „products_intro“, pa radi pre products_sale_* (okidači idu abecedno).
drop trigger if exists products_intro_guard on public.products;
create trigger products_intro_guard
  before insert or update on public.products
  for each row execute function private.products_intro_guard();

-- ---------------------------------------------------------------------------
-- Kraj uvodnog perioda: cena postaje redovna
-- ---------------------------------------------------------------------------
create or replace function private.end_intro_offers()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Belgrade')::date;
  raised integer;
begin
  -- Čuvar iznad briše polja uvodne cene čim cena stigne do redovne.
  update public.products
     set retail = intro_regular_price
   where intro_until < today
     and intro_regular_price is not null
     and intro_regular_price > retail;
  get diagnostics raised = row_count;
  return raised;
end;
$$;

revoke all on function private.end_intro_offers() from public;

-- Svakog sata (pg_cron radi po UTC; funkcija sama gleda datum u Beogradu). Gde pg_cron ne
-- postoji (lokalna proba), sajt i dalje prestaje da prikazuje uvodnu cenu posle datuma.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'exit-kraj-uvodnih-cena',
    '7 * * * *',
    'select private.end_intro_offers()'
  );
exception when others then
  raise notice 'pg_cron nije dostupan, uvodne cene se ne završavaju same: %', sqlerrm;
end;
$$;

-- ---------------------------------------------------------------------------
-- Javni pogled: nove kolone idu na kraj
-- ---------------------------------------------------------------------------
grant select (bundle_offer, intro_regular_price, intro_until) on public.products to anon, authenticated;

create or replace view public.products_public
with (security_invoker = on) as
select
  id, sku, slug, name, category, fit, fabric, weight, color, description, sizes, retail,
  image_url, moq, delivery, active, sort_order, created_at, updated_at, gallery,
  inseam_cm, model_height_cm, on_sale, sale_reference_price, sale_started_at,
  bundle_offer, intro_regular_price, intro_until
from public.products
where active = true;
revoke all on public.products_public from anon, authenticated;
grant select on public.products_public to anon, authenticated;
grant all on public.products_public to service_role;
