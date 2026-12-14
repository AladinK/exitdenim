-- Najniža cena (vlasnik, 15. 12. 2026): „ni jedna cena ne sme da bude niža od 5.990 din.“
-- Važi za maloprodajnu cenu svakog modela, i na sniženju. Popusti na celu porudžbinu
-- (10% za 2+ komada, točak sreće) su posebno pravilo u src/lib/discounts.ts.
-- Admin proverava isto pre čuvanja (MIN_PRICE u src/lib/sale.ts); baza je poslednja brana.
alter table public.products drop constraint if exists products_retail_najmanje_5990;
alter table public.products
  add constraint products_retail_najmanje_5990 check (retail >= 5990) not valid;
alter table public.products validate constraint products_retail_najmanje_5990;
