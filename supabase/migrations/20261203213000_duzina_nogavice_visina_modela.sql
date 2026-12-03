-- Manje vraćanja zbog dužine (vlasnik, 3. 12. 2026):
-- 1) dužina nogavice po veličini, u cm, merena po unutrašnjem šavu od međunožja do dna
--    ({"31": 84, "32": 84, ...}); prazno dok je vlasnik ne upiše, i tada je sajt ne prikazuje;
-- 2) visina modela sa fotografija, ispod galerije.
-- Skraćivanje po meri je vlasnik odbacio istog dana; ovde ga nema.

alter table public.products add column if not exists inseam_cm jsonb;
alter table public.products add column if not exists model_height_cm smallint;
alter table public.products drop constraint if exists products_model_height_cm_check;
alter table public.products
  add constraint products_model_height_cm_check
  check (model_height_cm is null or model_height_cm between 140 and 220);

-- Javno čitljive kolona po kolona, kao i ostale (veleprodajna cena i dalje nije).
grant select (inseam_cm, model_height_cm) on public.products to anon, authenticated;

create or replace view public.products_public
with (security_invoker = on) as
select
  id, sku, slug, name, category, fit, fabric, weight, color, description, sizes, retail,
  image_url, moq, delivery, active, sort_order, created_at, updated_at, gallery,
  inseam_cm, model_height_cm
from public.products
where active = true;
revoke all on public.products_public from anon, authenticated;
grant select on public.products_public to anon, authenticated;
grant all on public.products_public to service_role;

-- Vlasnik: model koji nosi farmerke na fotografijama je visok 195 cm.
update public.products set model_height_cm = 195 where category = 'jeans' and model_height_cm is null;
