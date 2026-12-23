create table public.mdblist_connections (
  owner uuid primary key references auth.users(id) on delete cascade,
  sealed text not null check (length(sealed) between 40 and 16384),
  revision uuid not null default gen_random_uuid(),
  refresh_until timestamptz
);

alter table public.mdblist_connections enable row level security;
revoke all on public.mdblist_connections from public, anon, authenticated;
grant select, insert, update, delete on public.mdblist_connections to authenticated;
create policy own_mdblist on public.mdblist_connections for all to authenticated
using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
