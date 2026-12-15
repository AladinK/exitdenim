-- Mere kroja za savetnika (vlasnik, 15. 12. 2026): „ovi podaci ni pod koji način ne smeju da
-- budu javno prikazani … naš privatni šablon“. Ova migracija pravi samo prazno mesto za njih.
-- Same mere i podešavanja upisuju se direktno u bazu, nikad u ovaj repozitorijum (javan je).
--
-- Pristup: tabela je u šemi `private` (PostgREST je ne izlaže), bez ikakvih prava za uloge
-- sajta i sa uključenim RLS-om bez pravila. Jedini put do zapisa je get_fit_model(), koju sme
-- da pozove samo service role, tj. server sajta. Kupac dobija samo broj i opisne ocene.
create table private.fit_model (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table private.fit_model enable row level security;
revoke all on private.fit_model from public, anon, authenticated, service_role;

create or replace function public.get_fit_model()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select data from private.fit_model where id = 1;
$$;

comment on function public.get_fit_model() is
  'Mere kroja za savetnika (poslovna tajna vlasnika). Samo service role; nikad anon ili authenticated.';

revoke all on function public.get_fit_model() from public, anon, authenticated;
grant execute on function public.get_fit_model() to service_role;
