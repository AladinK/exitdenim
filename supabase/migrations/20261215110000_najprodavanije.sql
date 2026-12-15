-- Najprodavaniji modeli (vlasnik, 15. 12. 2026): znak „Najprodavanije“ samo iz stvarnih porudžbina.
-- Do 3 aktivna modela sa najviše prodatih komada u poslednjih 60 dana (bez otkazanih
-- porudžbina), i to samo ako ih je prodato bar 3. Vraća samo redosled, ne i količine:
-- koliko se prodaje nije javni podatak.
create or replace function public.get_bestsellers()
returns table (product_id uuid, rank int)
language sql
stable
security definer
set search_path = ''
as $$
  select t.product_id, (row_number() over (order by t.units desc, t.last_at desc))::int as rank
  from (
    select i.product_id, sum(i.quantity) as units, max(o.created_at) as last_at
    from public.customer_order_items i
    join public.customer_orders o on o.id = i.order_id
    join public.products p on p.id = i.product_id and p.active
    where o.status <> 'cancelled'
      and o.created_at > now() - interval '60 days'
    group by i.product_id
    having sum(i.quantity) >= 3
  ) t
  order by rank
  limit 3;
$$;

revoke all on function public.get_bestsellers() from public;
grant execute on function public.get_bestsellers() to anon, authenticated, service_role;
