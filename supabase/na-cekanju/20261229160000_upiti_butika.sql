-- Upiti butika sa /postani-partner. Upisuje ih samo server (service_role); čita i briše
-- administrator. Upit ostaje ovde i kad Telegram ili e-mail obaveštenje ne prođe:
-- tada je notified_at prazan.
create table if not exists public.partner_inquiries (
  id uuid primary key,
  boutique_name text not null check (char_length(boutique_name) between 2 and 120),
  city text not null check (char_length(city) between 2 and 80),
  phone text not null check (char_length(phone) between 1 and 40),
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.partner_inquiries enable row level security;
revoke all on public.partner_inquiries from anon, authenticated;
grant select, delete on public.partner_inquiries to authenticated;
grant all on public.partner_inquiries to service_role;

drop policy if exists "Admins read partner inquiries" on public.partner_inquiries;
create policy "Admins read partner inquiries" on public.partner_inquiries
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins delete partner inquiries" on public.partner_inquiries;
create policy "Admins delete partner inquiries" on public.partner_inquiries
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create index if not exists partner_inquiries_created_at_idx
  on public.partner_inquiries (created_at desc);
