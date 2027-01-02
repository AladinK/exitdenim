-- 20% uz nalog važi za jednu kupovinu u ciklusu od 30 dana. Broj ciklusa je u kodu (NALOG-20-C0,
-- NALOG-20-C1…), pa isti kupac ne može da ima dve porudžbine sa istim kodom ni kad ih pošalje u
-- istom trenutku. Otkazana porudžbina ne troši popust. Naziv indeksa čita placeOrder.
create unique index customer_orders_popust_uz_nalog_idx
  on public.customer_orders (user_id, promo_code)
  where promo_code like 'NALOG-20-C%' and status <> 'cancelled';
