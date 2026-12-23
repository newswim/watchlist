-- The original table is empty before OAuth rollout. Fail safely if a deployment
-- already has connections that need a client ID backfill.
alter table public.mdblist_connections
  add column client_id text not null check (length(client_id) between 1 and 255),
  drop constraint mdblist_connections_pkey,
  add primary key (owner, client_id);
