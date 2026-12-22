create table public.watchlists (
 owner uuid primary key references auth.users(id) on delete cascade,
 version bigint not null check (version > 0),
 document jsonb not null check (jsonb_typeof(document) = 'object')
);
alter table public.watchlists enable row level security;
revoke all on public.watchlists from public, anon, authenticated;
grant select, insert, update on public.watchlists to authenticated;
create policy personal_list on public.watchlists for all to authenticated
using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
