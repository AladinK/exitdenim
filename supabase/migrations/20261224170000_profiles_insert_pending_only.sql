-- Nov profil može da nastane samo sa statusom „pending“. Bez ovoga bi prijavljen korisnik bez
-- profila mogao sam sebi da upiše status „approved“ i vidi veleprodajne cene i spisak butika.
alter policy "Users insert own profile" on public.profiles
  with check (auth.uid() = id and status = 'pending'::public.partner_status);
