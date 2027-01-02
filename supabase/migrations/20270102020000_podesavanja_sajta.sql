-- Podešavanja sajta koja vlasnik menja u administraciji. Prvo: slanje mejla podsetnika za 20%
-- uz nalog (ključ mail_podsetnik_20, vrednost true ili false). Bez reda u tabeli je isključeno.

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table public.site_settings enable row level security;
-- Javnost ih ne čita; server ih čita servisnim ključem.
revoke all on public.site_settings from anon, authenticated;
grant select, insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;

drop policy if exists "site_settings admins read" on public.site_settings;
create policy "site_settings admins read" on public.site_settings
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "site_settings admins insert" on public.site_settings;
create policy "site_settings admins insert" on public.site_settings
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "site_settings admins update" on public.site_settings;
create policy "site_settings admins update" on public.site_settings
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "site_settings admins delete" on public.site_settings;
create policy "site_settings admins delete" on public.site_settings
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));
