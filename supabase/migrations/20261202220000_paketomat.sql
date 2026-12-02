-- Porudžbina koja ide na Poštin paketomat.
-- Vlasnik je u administraciji označi (shipping_method = 'paketomat') i po želji upiše
-- paketomat; kupcu tada odmah ide e-mail podsetnik da paket preuzme u roku od 48 sati.
-- paketomat_reminder_at pamti kada je podsetnik poslat, da ne ode dvaput.

alter table public.customer_orders add column if not exists pickup_point text;
alter table public.customer_orders add column if not exists paketomat_reminder_at timestamptz;

alter table public.customer_orders drop constraint if exists customer_orders_shipping_method_check;
alter table public.customer_orders
  add constraint customer_orders_shipping_method_check
  check (shipping_method in ('courier', 'paketomat'));
