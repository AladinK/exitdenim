-- ČEKA POTVRDU VLASNIKA: kad potvrdi, fajl ide u supabase/migrations/, a FUNNEL_LOG u
-- src/lib/analytics.ts na true (primenjuje se pri buildu, scripts/db-migrate.mjs).
-- Levak kase u administraciji: početak popunjavanja, greška pri slanju (samo vrsta, bez ličnih
-- podataka) i uspešno poslata porudžbina, uz postojeće dodavanje u korpu i ulazak u kasu.
-- Od 1. 1. 2027. i prozori koji se sami otvaraju: prikazan, prihvaćen, zatvoren (samo koji prozor).
drop policy if exists "Anyone logs cart events" on public.cart_events;
create policy "Anyone logs cart events" on public.cart_events
  for insert to anon, authenticated
  with check (event in ('add_to_cart', 'begin_checkout', 'checkout_form', 'checkout_error', 'order_sent',
    'prompt_shown', 'prompt_yes', 'prompt_no'));
