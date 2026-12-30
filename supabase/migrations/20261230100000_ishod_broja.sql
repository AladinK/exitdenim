-- Ishod preporuke broja (vlasnikov nalog, 29. 12. 2026, faza 13): šta je savetnik preporučio, šta je
-- kupac kupio i kako mu stoji. Služi samo da vlasnik vidi koliko su preporuke tačne; ništa ovde ne
-- menja pravila veličina.
--
-- Čuva se: model, kroj, brojevi, verzije i odgovor kupca. NE čuva se: mere tela, ime, telefon, e-mail.
-- Veza sa porudžbinom je samo stavka, pa brisanje porudžbine briše i ishod.
--
-- Pristup kao kod mera kroja (20261215120000_privatni_sabloni.sql): šema `private`, RLS bez pravila,
-- nijedna uloga sajta nema prava na tabelu, a funkcije sme da pozove samo service role (server sajta,
-- koji pre toga proverava kupca po broju porudžbine i kontaktu, a admina po ulozi).
-- Fajl može da se pokrene više puta.

create table if not exists private.fit_outcomes (
  order_item_id uuid primary key references public.customer_order_items (id) on delete cascade,
  order_id uuid not null,
  product_id uuid not null,
  sku text not null,
  -- Šablon modela u trenutku porudžbine: naziv kroja iz kataloga (products.fit).
  pattern_id text,
  -- „naknadno“: porudžbina starija od ove tabele (ili upis nije uspeo), pa se ne zna da li je bilo
  -- preporuke; takvi redovi ne ulaze u udeo porudžbina bez preporuke ni u stopu zamena.
  source text not null default 'porudzbina' check (source in ('porudzbina', 'naknadno')),

  recommended_size text check (char_length(recommended_size) between 1 and 8),
  -- null = kupac nije tražio preporuku; NO_FIT bez broja = savetnik nije imao broj za njega.
  recommended_state text check (
    recommended_state in ('MATCH', 'ESTIMATE', 'NEEDS_MEASUREMENT', 'NO_FIT', 'OUT_OF_STOCK')
  ),
  basis text check (
    basis in ('farmerke', 'potvrdjen-par', 'struk', 'uobicajen-broj', 'visina-tezina')
  ),
  engine_version text check (char_length(engine_version) <= 40),
  measurement_version integer check (measurement_version >= 0),
  purchased_size text not null check (char_length(purchased_size) between 1 and 8),
  created_at timestamptz not null default now(),

  verdict text check (
    verdict in ('savrseno', 'malo-uske', 'malo-siroke', 'prekratke', 'predugacke', 'ne-odgovara-kroj')
  ),
  problem text check (problem in ('struk', 'butine', 'kukovi', 'sediste', 'duzina', 'drugo')),
  -- Broj za koji je kupac rekao „Savršeno“ (posle zamene to je zamenjeni broj).
  confirmed_size text check (char_length(confirmed_size) between 1 and 8),
  consent_at timestamptz,
  feedback_at timestamptz,

  exchange_reason text check (
    exchange_reason in ('malo-uske', 'malo-siroke', 'prekratke', 'predugacke', 'ne-odgovara-kroj', 'drugo')
  ),
  exchange_to_size text check (char_length(exchange_to_size) between 1 and 8),
  exchanged_at timestamptz,

  -- Odgovor bez saglasnosti ne može da se upiše.
  constraint fit_outcomes_saglasnost check (
    verdict is null or (consent_at is not null and feedback_at is not null)
  ),
  constraint fit_outcomes_problem check (
    problem is null or (verdict is not null and verdict <> 'savrseno')
  ),
  constraint fit_outcomes_potvrdjen check (
    confirmed_size is null or (verdict is not null and verdict = 'savrseno')
  )
);

comment on table private.fit_outcomes is
  'Preporučen i kupljen broj i odgovor kupca, bez mera tela i ličnih podataka. Samo preko funkcija za service role.';

alter table private.fit_outcomes enable row level security;
revoke all on private.fit_outcomes from public, anon, authenticated, service_role;

-- Red za stavku koja ga nema (porudžbina starija od tabele). Zovu ga samo funkcije ispod.
create or replace function private.ensure_fit_outcome(p_item uuid)
returns void
language sql
set search_path = ''
as $$
  insert into private.fit_outcomes
    (order_item_id, order_id, product_id, sku, pattern_id, source, purchased_size)
  select i.id, i.order_id, i.product_id, i.product_sku, p.fit::text, 'naknadno', i.size
  from public.customer_order_items i
  left join public.products p on p.id = i.product_id
  where i.id = p_item
  on conflict (order_item_id) do nothing;
$$;
revoke all on function private.ensure_fit_outcome(uuid)
  from public, anon, authenticated, service_role;

-- Posle porudžbine: po jedan red za svaku stavku. Model, šifra i kupljen broj uzimaju se iz same
-- porudžbine; od servera stiže samo trag preporuke. Ponovljen poziv ne menja ništa.
create or replace function public.log_fit_outcomes(p_order uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  added integer;
begin
  insert into private.fit_outcomes
    (order_item_id, order_id, product_id, sku, pattern_id, purchased_size,
     recommended_size, recommended_state, basis, engine_version, measurement_version)
  select i.id, i.order_id, i.product_id, i.product_sku, p.fit::text, i.size,
         t.e ->> 'recommended', t.e ->> 'state', t.e ->> 'basis', t.e ->> 'engine',
         (t.e ->> 'measurements')::integer
  from public.customer_order_items i
  left join public.products p on p.id = i.product_id
  left join lateral (
    select e
    from jsonb_array_elements(
      case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end
    ) as x (e)
    where e ->> 'product_id' = i.product_id::text and e ->> 'size' = i.size
    limit 1
  ) t on true
  where i.order_id = p_order
  on conflict (order_item_id) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

-- Odgovor kupca. Samo za isporučenu porudžbinu i stavku iz nje; može da se promeni, a
-- p_verdict = null briše odgovor (povlačenje saglasnosti). Vraća par na koji se odgovor odnosi.
create or replace function public.save_fit_feedback(
  p_order uuid,
  p_item uuid,
  p_verdict text,
  p_problem text,
  p_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r private.fit_outcomes;
begin
  if not exists (
    select 1
    from public.customer_order_items i
    join public.customer_orders o on o.id = i.order_id
    where i.id = p_item and o.id = p_order and o.status = 'delivered'
  ) then
    return null;
  end if;
  if p_verdict is not null and p_consent is not true then
    raise exception 'Odgovor se ne čuva bez saglasnosti.' using errcode = '22023';
  end if;

  perform private.ensure_fit_outcome(p_item);
  update private.fit_outcomes f
  set verdict = p_verdict,
      problem = case when p_verdict <> 'savrseno' then p_problem end,
      confirmed_size =
        case when p_verdict = 'savrseno' then coalesce(f.exchange_to_size, f.purchased_size) end,
      consent_at = case when p_verdict is not null then now() end,
      feedback_at = case when p_verdict is not null then now() end
  where f.order_item_id = p_item
  returning * into r;

  return jsonb_build_object(
    'product_id', r.product_id,
    'fit', r.pattern_id,
    'size', coalesce(r.exchange_to_size, r.purchased_size)
  );
end;
$$;

-- Zamenu upisuje admin. p_reason = null briše pogrešno upisanu zamenu; p_to_size = null znači da
-- kupac nije uzeo drugi par.
create or replace function public.set_fit_exchange(p_item uuid, p_reason text, p_to_size text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.customer_order_items i
    join public.customer_orders o on o.id = i.order_id
    where i.id = p_item and o.status <> 'cancelled'
  ) then
    return false;
  end if;

  perform private.ensure_fit_outcome(p_item);
  update private.fit_outcomes f
  set exchange_reason = p_reason,
      exchange_to_size = case when p_reason is not null then p_to_size end,
      exchanged_at = case when p_reason is not null then coalesce(f.exchanged_at, now()) end,
      -- „Savršeno“ rečeno PRE zamene ne potvrđuje broj koji je posle vraćen; rečeno POSLE zamene
      -- odnosi se na zamenjeni par.
      confirmed_size = case
        when f.verdict is distinct from 'savrseno' then null
        when p_reason is null then f.purchased_size
        when f.exchanged_at is not null and f.feedback_at >= f.exchanged_at
          then coalesce(p_to_size, f.purchased_size)
        when p_reason = 'drugo' and coalesce(p_to_size, f.purchased_size) = f.purchased_size
          then f.purchased_size
      end
  where f.order_item_id = p_item;
  return true;
end;
$$;

-- Stavke jedne porudžbine sa odgovorom i zamenom: za stranu porudžbine i za upis zamene u adminu.
-- `size` je broj koji kupac sada ima (posle zamene novi).
create or replace function public.get_fit_outcomes(p_order uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'item_id', i.id,
    'name', i.product_name,
    'sku', i.product_sku,
    'category', p.category,
    'purchased', i.size,
    'size', coalesce(f.exchange_to_size, i.size),
    'recommended', f.recommended_size,
    'verdict', f.verdict,
    'problem', f.problem,
    -- Odgovor dat pre zamene ne govori ništa o paru koji kupac sada ima.
    'before_exchange', coalesce(f.feedback_at < f.exchanged_at, false),
    'exchange_reason', f.exchange_reason,
    'exchange_to_size', f.exchange_to_size
  ) order by i.created_at, i.id), '[]'::jsonb)
  from public.customer_order_items i
  left join public.products p on p.id = i.product_id
  left join private.fit_outcomes f on f.order_item_id = i.id
  where i.order_id = p_order;
$$;

-- Zbirni brojevi za admin; procente i najmanji uzorak računa sajt (src/lib/fit/outcome.ts).
-- U tačnost ulaze SAMO parovi čiji je kupljen broj jednak preporučenom i za koje postoji potvrda
-- (odgovor kupca ili zamena zbog broja, dužine ili kroja). Izostanak zamene nije potvrda.
create or replace function public.fit_accuracy()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with f as (
    select f.*, o.status, coalesce(p.name || ' (' || f.sku || ')', f.sku) as product_name,
      f.recommended_size is not null and f.recommended_size = f.purchased_size as took_ours,
      coalesce(
        f.confirmed_size is not null
          or f.exchange_reason <> 'drugo'
          or f.verdict <> 'savrseno',
        false
      ) as verified,
      case
        when f.confirmed_size = f.recommended_size then 'tacno'
        when f.confirmed_size ~ '^\d{2}$' and f.recommended_size ~ '^\d{2}$' then
          case when f.confirmed_size::int > f.recommended_size::int then 'mali' else 'veliki' end
        when f.confirmed_size is not null then 'drugo'
        when f.exchange_reason = 'malo-uske' then 'mali'
        when f.exchange_reason = 'malo-siroke' then 'veliki'
        when f.exchange_reason <> 'drugo' then 'drugo'
        when f.verdict = 'malo-uske' then 'mali'
        when f.verdict = 'malo-siroke' then 'veliki'
        when f.verdict <> 'savrseno' then 'drugo'
      end as result
    from private.fit_outcomes f
    join public.customer_orders o on o.id = f.order_id
    left join public.products p on p.id = f.product_id
    where o.status <> 'cancelled'
  ),
  groups as (
    select g.dim, g.key, max(g.label) as label, count(*) as n,
      count(*) filter (where f.result = 'tacno') as hit,
      count(*) filter (where f.result = 'mali') as small,
      count(*) filter (where f.result = 'veliki') as large,
      count(*) filter (where f.result = 'drugo') as other
    from f
    cross join lateral (values
      ('all', 'all', 'Ukupno'),
      ('product', f.product_id::text, f.product_name),
      ('pattern', coalesce(f.pattern_id, 'nepoznat'), coalesce(f.pattern_id, 'nepoznat')),
      ('basis', coalesce(f.basis, 'nepoznat'), coalesce(f.basis, 'nepoznat')),
      ('state', coalesce(f.recommended_state, 'nepoznat'), coalesce(f.recommended_state, 'nepoznat')),
      ('version',
        coalesce(f.engine_version, '?') || ' / ' || coalesce(f.measurement_version::text, '?'),
        coalesce(f.engine_version, '?') || ' / mere ' || coalesce(f.measurement_version::text, '?'))
    ) as g (dim, key, label)
    where f.took_ours and f.result is not null
    group by g.dim, g.key
  ),
  orders as (
    select order_id, bool_or(recommended_size is not null) as has_size,
      bool_or(recommended_state is not null) as asked
    from f
    where source = 'porudzbina'
    group by order_id
  )
  select jsonb_build_object(
    'logged', (select count(*) from f),
    'answers', (select count(*) from f where verdict is not null),
    'verified', (select count(*) from f where verified),
    'groups', (select coalesce(jsonb_agg(to_jsonb(g) order by g.n desc, g.label), '[]'::jsonb)
               from groups g),
    'other_size', (
      select jsonb_build_object(
        'recommended', count(*),
        'n', count(*) filter (where not took_ours),
        'larger', count(*) filter (where
          case when purchased_size ~ '^\d{2}$' and recommended_size ~ '^\d{2}$'
            then purchased_size::int > recommended_size::int end),
        'answers', count(*) filter (where not took_ours and verdict is not null),
        'perfect', count(*) filter (where not took_ours and confirmed_size = purchased_size)
      )
      from f where recommended_size is not null
    ),
    'orders', (
      select jsonb_build_object(
        'n', count(*),
        'not_asked', count(*) filter (where not asked),
        'no_size', count(*) filter (where asked and not has_size)
      )
      from orders
    ),
    'exchanges', (
      select jsonb_build_object(
        'delivered', count(*),
        'n', count(*) filter (where exchanged_at is not null),
        'size', count(*) filter (where exchange_reason in ('malo-uske', 'malo-siroke')
          or exchange_to_size <> purchased_size)
      )
      from f
      where source = 'porudzbina' and (status = 'delivered' or exchanged_at is not null)
    ),
    'verdicts', (
      select coalesce(jsonb_agg(jsonb_build_object('key', v.verdict, 'n', v.n) order by v.n desc), '[]'::jsonb)
      from (select verdict, count(*) as n from f where verdict is not null group by verdict) v
    ),
    'problems', (
      select coalesce(jsonb_agg(jsonb_build_object('key', v.problem, 'n', v.n) order by v.n desc), '[]'::jsonb)
      from (select problem, count(*) as n from f where problem is not null group by problem) v
    )
  );
$$;

comment on function public.log_fit_outcomes(uuid, jsonb) is
  'Upis preporučenog i kupljenog broja posle porudžbine. Samo service role.';
comment on function public.save_fit_feedback(uuid, uuid, text, text, boolean) is
  'Odgovor kupca o broju, samo za isporučenu porudžbinu. Kontakt proverava server. Samo service role.';
comment on function public.set_fit_exchange(uuid, text, text) is
  'Zamena koju upisuje admin (ulogu proverava server). Samo service role.';
comment on function public.get_fit_outcomes(uuid) is
  'Stavke porudžbine sa odgovorom i zamenom. Samo service role.';
comment on function public.fit_accuracy() is
  'Zbirna tačnost preporuke broja za admin. Samo service role.';

revoke all on function public.log_fit_outcomes(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.save_fit_feedback(uuid, uuid, text, text, boolean)
  from public, anon, authenticated;
revoke all on function public.set_fit_exchange(uuid, text, text) from public, anon, authenticated;
revoke all on function public.get_fit_outcomes(uuid) from public, anon, authenticated;
revoke all on function public.fit_accuracy() from public, anon, authenticated;
grant execute on function public.log_fit_outcomes(uuid, jsonb) to service_role;
grant execute on function public.save_fit_feedback(uuid, uuid, text, text, boolean) to service_role;
grant execute on function public.set_fit_exchange(uuid, text, text) to service_role;
grant execute on function public.get_fit_outcomes(uuid) to service_role;
grant execute on function public.fit_accuracy() to service_role;
