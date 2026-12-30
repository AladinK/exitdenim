-- Mere gotovih komada (vlasnikov nalog, 29. 12. 2026, faza 4)
-- ============================================================
-- Jedno mesto za prave mere: po kroju i broju, sa izuzetkom za pojedini model (isti šablon posle
-- drugog materijala, pranja ili završne obrade ne ispada isto). Menjaju se u administraciji
-- („Mere“) ili iz CSV fajla, bez izmene koda.
--
-- Poslovna tajna, kao i private.fit_model (20261215120000_privatni_sabloni.sql): tabele su u šemi
-- `private` (PostgREST je ne izlaže), RLS je uključen bez ijednog pravila i nijedna uloga sajta
-- nema pravo na njih. Jedini put su tri funkcije ispod, koje sme da pozove samo service role, tj.
-- server sajta. U ovom fajlu nema nijedne mere: postojeće se samo prepisuju iz private.fit_model.
--
-- Sve mere su u cm, RAVNO na stolu (nikad obim), na gotovom i opranom komadu. Granice u pravilima
-- su namerno široke: hvataju grešku u kucanju i upisan obim, ne opisuju naše krojeve.
create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------
create table if not exists private.garment_measurements (
  id uuid primary key default gen_random_uuid(),
  -- null = red važi za ceo kroj; upisan model = izuzetak samo za njega.
  product_id uuid references public.products (id) on delete cascade,
  pattern_id text not null,
  fit text,
  size text not null,
  waist_flat numeric(5, 2),
  waist_relaxed numeric(5, 2),
  waist_stretched numeric(5, 2),
  hip numeric(5, 2),
  thigh numeric(5, 2),
  knee numeric(5, 2),
  hem numeric(5, 2),
  front_rise numeric(5, 2),
  back_rise numeric(5, 2),
  inseam numeric(5, 2),
  outseam numeric(5, 2),
  composition text,
  elasticity_pct numeric(5, 2),
  recovery_pct numeric(5, 2),
  wash text,
  tolerance_cm numeric(5, 2),
  batch text,
  status text not null default 'procena',
  measured_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint mere_kroj check (pattern_id = btrim(pattern_id) and char_length(pattern_id) between 1 and 60),
  constraint mere_fit check (char_length(fit) <= 60),
  constraint mere_broj check (size ~ '^[0-9A-Za-z/-]{1,8}$'),
  constraint mere_waist_flat check (waist_flat between 25 and 70),
  constraint mere_waist_relaxed check (waist_relaxed between 25 and 75),
  constraint mere_waist_stretched check (waist_stretched between 25 and 90),
  constraint mere_hip check (hip between 30 and 80),
  constraint mere_thigh check (thigh between 15 and 50),
  constraint mere_knee check (knee between 10 and 40),
  constraint mere_hem check (hem between 8 and 40),
  constraint mere_front_rise check (front_rise between 12 and 50),
  constraint mere_back_rise check (back_rise between 18 and 65),
  constraint mere_inseam check (inseam between 50 and 120),
  constraint mere_outseam check (outseam between 60 and 150),
  constraint mere_elasticity_pct check (elasticity_pct between 0 and 100),
  constraint mere_recovery_pct check (recovery_pct between 0 and 100),
  constraint mere_tolerance_cm check (tolerance_cm between 0 and 5),
  constraint mere_composition check (char_length(composition) <= 200),
  constraint mere_wash check (char_length(wash) <= 120),
  constraint mere_batch check (char_length(batch) <= 60),
  constraint mere_status check (status in ('provereno', 'tehnicki-list', 'procena')),
  -- Rastegnut pojas ne može biti uži od opuštenog, ni opušten od onog ravno na stolu.
  constraint mere_redosled_pojasa check (
    waist_stretched >= waist_relaxed
    and waist_relaxed >= waist_flat
    and waist_stretched >= waist_flat
  ),
  constraint mere_duzine check (outseam > inseam),
  -- „Provereno“ znači da je neko tog dana izmerio gotov komad.
  constraint mere_provereno_ima_datum check (status <> 'provereno' or measured_at is not null)
);

create unique index if not exists garment_measurements_jedan_red
  on private.garment_measurements
  (pattern_id, (coalesce(product_id, '00000000-0000-0000-0000-000000000000'::uuid)), size);
-- Jedan model ima jednu meru po broju, i kad mu se promeni kroj.
create unique index if not exists garment_measurements_jedan_izuzetak
  on private.garment_measurements (product_id, size)
  where product_id is not null;

-- Verzija mera: raste sa svakom stvarnom izmenom, a preporuka uz porudžbinu pamti koju je koristila.
create table if not exists private.garment_measurements_version (
  id smallint primary key default 1 check (id = 1),
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into private.garment_measurements_version (id) values (1) on conflict (id) do nothing;

-- Stari redovi: šta je pisalo, ko je promenio i kada, i do koje verzije je red važio.
create table if not exists private.garment_measurements_history (
  id bigint generated always as identity primary key,
  row_id uuid not null,
  action text not null check (action in ('izmena', 'brisanje')),
  old_row jsonb not null,
  version bigint not null,
  changed_at timestamptz not null default now(),
  changed_by uuid
);
create index if not exists garment_measurements_history_red
  on private.garment_measurements_history (row_id, id);

alter table private.garment_measurements enable row level security;
alter table private.garment_measurements_version enable row level security;
alter table private.garment_measurements_history enable row level security;
revoke all on private.garment_measurements from public, anon, authenticated, service_role;
revoke all on private.garment_measurements_version from public, anon, authenticated, service_role;
revoke all on private.garment_measurements_history from public, anon, authenticated, service_role;
revoke all on sequence private.garment_measurements_history_id_seq
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Ko i kada, istorija i verzija
-- ---------------------------------------------------------------------------
-- Ko menja: funkcije za upis to upišu u podešavanje transakcije (exit.mere_korisnik).
create or replace function private.mere_pre_upisa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  bez constant text[] := array['id', 'created_at', 'updated_at', 'updated_by'];
begin
  if tg_op = 'UPDATE' then
    -- Isti red upisan ponovo nije izmena: bez istorije i bez nove verzije.
    if to_jsonb(new) - bez = to_jsonb(old) - bez then
      return null;
    end if;
    new.id := old.id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  new.updated_by := nullif(current_setting('exit.mere_korisnik', true), '')::uuid;
  return new;
end;
$$;

create or replace function private.mere_istorija()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.garment_measurements_history (row_id, action, old_row, version, changed_by)
  select
    old.id,
    case when tg_op = 'DELETE' then 'brisanje' else 'izmena' end,
    to_jsonb(old),
    v.version,
    nullif(current_setting('exit.mere_korisnik', true), '')::uuid
  from private.garment_measurements_version v
  where v.id = 1;
  return null;
end;
$$;

create or replace function private.mere_nova_verzija()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from promenjeni) then
    update private.garment_measurements_version
    set version = version + 1, updated_at = now()
    where id = 1;
  end if;
  return null;
end;
$$;

revoke all on function private.mere_pre_upisa() from public, anon, authenticated, service_role;
revoke all on function private.mere_istorija() from public, anon, authenticated, service_role;
revoke all on function private.mere_nova_verzija() from public, anon, authenticated, service_role;

drop trigger if exists mere_pre_upisa on private.garment_measurements;
create trigger mere_pre_upisa
  before insert or update on private.garment_measurements
  for each row execute function private.mere_pre_upisa();

drop trigger if exists mere_istorija on private.garment_measurements;
create trigger mere_istorija
  after update or delete on private.garment_measurements
  for each row execute function private.mere_istorija();

drop trigger if exists mere_verzija_unos on private.garment_measurements;
create trigger mere_verzija_unos
  after insert on private.garment_measurements
  referencing new table as promenjeni
  for each statement execute function private.mere_nova_verzija();

drop trigger if exists mere_verzija_izmena on private.garment_measurements;
create trigger mere_verzija_izmena
  after update on private.garment_measurements
  referencing new table as promenjeni
  for each statement execute function private.mere_nova_verzija();

drop trigger if exists mere_verzija_brisanje on private.garment_measurements;
create trigger mere_verzija_brisanje
  after delete on private.garment_measurements
  referencing old table as promenjeni
  for each statement execute function private.mere_nova_verzija();

-- ---------------------------------------------------------------------------
-- Čitanje
-- ---------------------------------------------------------------------------
create or replace function public.get_garment_measurements()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'version',
    coalesce((select v.version from private.garment_measurements_version v where v.id = 1), 0),
    'rows',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'product_id', m.product_id,
            'sku', p.sku,
            'pattern_id', m.pattern_id,
            'fit', coalesce(p.fit::text, m.fit),
            'size', m.size,
            'waist_flat', m.waist_flat,
            'waist_relaxed', m.waist_relaxed,
            'waist_stretched', m.waist_stretched,
            'hip', m.hip,
            'thigh', m.thigh,
            'knee', m.knee,
            'hem', m.hem,
            'front_rise', m.front_rise,
            'back_rise', m.back_rise,
            'inseam', m.inseam,
            'outseam', m.outseam,
            'composition', m.composition,
            'elasticity_pct', m.elasticity_pct,
            'recovery_pct', m.recovery_pct,
            'wash', m.wash,
            'tolerance_cm', m.tolerance_cm,
            'batch', m.batch,
            'status', m.status,
            'measured_at', m.measured_at,
            'updated_at', m.updated_at
          )
          order by m.pattern_id, p.sku nulls first, m.size
        )
        from private.garment_measurements m
        left join public.products p on p.id = m.product_id
      ),
      '[]'::jsonb
    )
  );
$$;

comment on function public.get_garment_measurements() is
  'Mere gotovih komada (poslovna tajna vlasnika). Samo service role; nikad anon ili authenticated.';

-- ---------------------------------------------------------------------------
-- Upis: ceo spisak ili ništa
-- ---------------------------------------------------------------------------
-- Svaki red nosi SVA polja (prazno je null), da nepotpun zapis ne obriše postojeće mere. Vraća
-- {changed, version}: changed broji samo redove koji su stvarno promenjeni ili dodati.
-- Poruke o grešci nikad ne sadrže mere.
create or replace function public.save_garment_measurements(p_rows jsonb, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  obavezna constant text[] := array[
    'product_id', 'pattern_id', 'fit', 'size', 'waist_flat', 'waist_relaxed', 'waist_stretched',
    'hip', 'thigh', 'knee', 'hem', 'front_rise', 'back_rise', 'inseam', 'outseam', 'composition',
    'elasticity_pct', 'recovery_pct', 'wash', 'tolerance_cm', 'batch', 'status', 'measured_at'
  ];
  red jsonb;
  mesto bigint;
  polje text;
  promenjeno bigint;
  pravilo text;
begin
  if p_user is null then
    raise exception 'Nije poznato ko menja mere.' using errcode = '22023';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Mere moraju da stignu kao spisak redova.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) not between 1 and 2000 then
    raise exception 'U jednom upisu može biti od 1 do 2000 redova.' using errcode = '22023';
  end if;

  for red, mesto in select e.value, e.ordinality from jsonb_array_elements(p_rows) with ordinality e
  loop
    if jsonb_typeof(red) <> 'object' then
      raise exception 'Red % nije ispravan.', mesto using errcode = '22023';
    end if;
    foreach polje in array obavezna loop
      if not red ? polje then
        raise exception 'Red %: nedostaje polje %.', mesto, polje using errcode = '22023';
      end if;
    end loop;
  end loop;

  perform set_config('exit.mere_korisnik', p_user::text, true);
  -- Dva upisa u isto vreme idu jedan za drugim, da istorija i verzija ostanu tačne.
  perform 1 from private.garment_measurements_version v where v.id = 1 for update;

  begin
    if exists (
      select 1
      from jsonb_populate_recordset(null::private.garment_measurements, p_rows) u
      group by coalesce(u.product_id::text, btrim(u.pattern_id)), u.product_id is null, btrim(u.size)
      having count(*) > 1
    ) then
      raise exception 'Isti kroj ili model i broj su upisani dva puta.' using errcode = '22023';
    end if;
    if exists (
      select 1
      from jsonb_populate_recordset(null::private.garment_measurements, p_rows) u
      where u.product_id is not null
        and not exists (select 1 from public.products p where p.id = u.product_id)
    ) then
      raise exception 'Model iz spiska više ne postoji u katalogu.' using errcode = '22023';
    end if;
    if exists (
      select 1
      from jsonb_populate_recordset(null::private.garment_measurements, p_rows) u
      where u.measured_at > (now() at time zone 'Europe/Belgrade')::date
    ) then
      raise exception 'Datum merenja je u budućnosti.' using errcode = '22023';
    end if;

    -- Modelu je u međuvremenu promenjen kroj: izuzetak ide uz njega.
    update private.garment_measurements m
    set pattern_id = btrim(u.pattern_id)
    from jsonb_populate_recordset(null::private.garment_measurements, p_rows) u
    where m.product_id = u.product_id
      and m.size = btrim(u.size)
      and m.pattern_id <> btrim(u.pattern_id);

    insert into private.garment_measurements as m (
      product_id, pattern_id, fit, size, waist_flat, waist_relaxed, waist_stretched, hip, thigh,
      knee, hem, front_rise, back_rise, inseam, outseam, composition, elasticity_pct, recovery_pct,
      wash, tolerance_cm, batch, status, measured_at
    )
    select
      u.product_id, btrim(u.pattern_id), nullif(btrim(u.fit), ''), btrim(u.size), u.waist_flat,
      u.waist_relaxed, u.waist_stretched, u.hip, u.thigh, u.knee, u.hem, u.front_rise, u.back_rise,
      u.inseam, u.outseam, nullif(btrim(u.composition), ''), u.elasticity_pct, u.recovery_pct,
      nullif(btrim(u.wash), ''), u.tolerance_cm, nullif(btrim(u.batch), ''), u.status, u.measured_at
    from jsonb_populate_recordset(null::private.garment_measurements, p_rows) u
    on conflict
      (pattern_id, (coalesce(product_id, '00000000-0000-0000-0000-000000000000'::uuid)), size)
    do update set
      fit = excluded.fit,
      waist_flat = excluded.waist_flat,
      waist_relaxed = excluded.waist_relaxed,
      waist_stretched = excluded.waist_stretched,
      hip = excluded.hip,
      thigh = excluded.thigh,
      knee = excluded.knee,
      hem = excluded.hem,
      front_rise = excluded.front_rise,
      back_rise = excluded.back_rise,
      inseam = excluded.inseam,
      outseam = excluded.outseam,
      composition = excluded.composition,
      elasticity_pct = excluded.elasticity_pct,
      recovery_pct = excluded.recovery_pct,
      wash = excluded.wash,
      tolerance_cm = excluded.tolerance_cm,
      batch = excluded.batch,
      status = excluded.status,
      measured_at = excluded.measured_at;
    get diagnostics promenjeno = row_count;
  exception
    -- Poruka baze bi ispisala ceo red sa merama; umesto nje ide samo ime pravila.
    when check_violation then
      get stacked diagnostics pravilo = constraint_name;
      raise exception 'Mere nisu upisane: % nije u dozvoljenim granicama.', replace(pravilo, 'mere_', '')
        using errcode = '22023';
    when not_null_violation then
      raise exception 'Mere nisu upisane: nedostaje kroj, broj ili status.' using errcode = '22023';
    when data_exception then
      if sqlstate = '22023' then
        raise;
      end if;
      raise exception 'Mere nisu upisane: neka vrednost nije broj ili datum.' using errcode = '22023';
  end;

  return jsonb_build_object(
    'changed', promenjeno,
    'version', (select v.version from private.garment_measurements_version v where v.id = 1)
  );
end;
$$;

comment on function public.save_garment_measurements(jsonb, uuid) is
  'Upis mera iz administracije, ceo spisak ili ništa. Samo service role, posle provere admina.';

create or replace function public.delete_garment_measurement(p_id uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  obrisano bigint;
begin
  if p_user is null then
    raise exception 'Nije poznato ko menja mere.' using errcode = '22023';
  end if;
  perform set_config('exit.mere_korisnik', p_user::text, true);
  perform 1 from private.garment_measurements_version v where v.id = 1 for update;
  delete from private.garment_measurements m where m.id = p_id;
  get diagnostics obrisano = row_count;
  return jsonb_build_object(
    'deleted', obrisano > 0,
    'version', (select v.version from private.garment_measurements_version v where v.id = 1)
  );
end;
$$;

comment on function public.delete_garment_measurement(uuid, uuid) is
  'Brisanje jednog reda mera (stari red ostaje u istoriji). Samo service role, posle provere admina.';

revoke all on function public.get_garment_measurements() from public, anon, authenticated;
revoke all on function public.save_garment_measurements(jsonb, uuid) from public, anon, authenticated;
revoke all on function public.delete_garment_measurement(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_garment_measurements() to service_role;
grant execute on function public.save_garment_measurements(jsonb, uuid) to service_role;
grant execute on function public.delete_garment_measurement(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Početno stanje: postojeći tehnički listovi iz private.fit_model
-- ---------------------------------------------------------------------------
-- To su TRAŽENE mere sa lista, ne izmereni komadi, pa status nije „provereno“. Vrednost koja nije
-- broj ili je van granica ostaje prazna (vidi se u adminu kao mera koja nedostaje), da jedan
-- neispravan zapis ne zaustavi objavljivanje sajta.
create or replace function private.mera_sa_lista(p_value jsonb, p_min numeric, p_max numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_value) = 'number' and (p_value #>> '{}')::numeric between p_min and p_max
      then (p_value #>> '{}')::numeric
  end;
$$;

insert into private.garment_measurements (
  pattern_id, fit, size, waist_flat, hip, thigh, knee, hem, front_rise, back_rise, inseam, status,
  tolerance_cm
)
select
  btrim(k.key),
  btrim(k.key),
  s.key,
  private.mera_sa_lista(s.value -> 'w', 25, 70),
  private.mera_sa_lista(s.value -> 'h', 30, 80),
  private.mera_sa_lista(s.value -> 't', 15, 50),
  private.mera_sa_lista(s.value -> 'k', 10, 40),
  private.mera_sa_lista(s.value -> 'hem', 8, 40),
  private.mera_sa_lista(s.value -> 'fr', 12, 50),
  private.mera_sa_lista(s.value -> 'br', 18, 65),
  private.mera_sa_lista(s.value -> 'in', 50, 120),
  'tehnicki-list',
  1
from private.fit_model m
cross join lateral jsonb_each(
  case when jsonb_typeof(m.data -> 'patterns') = 'object' then m.data -> 'patterns' else '{}'::jsonb end
) k
cross join lateral jsonb_each(
  case when jsonb_typeof(k.value -> 'sizes') = 'object' then k.value -> 'sizes' else '{}'::jsonb end
) s
where m.id = 1
  and char_length(btrim(k.key)) between 1 and 60
  and s.key ~ '^[0-9A-Za-z/-]{1,8}$'
on conflict do nothing;

drop function private.mera_sa_lista(jsonb, numeric, numeric);
