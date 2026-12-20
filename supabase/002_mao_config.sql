-- Used only when API runs in Supabase Edge rather than Vercel Node functions.
create table if not exists public.mao_config (
  id boolean primary key default true check (id),
  values jsonb not null
);
alter table public.mao_config enable row level security;
revoke all on public.mao_config from anon, authenticated;
grant all on public.mao_config to service_role;
