create table public.discover_servers (
  guild_id text primary key,
  name text not null,
  icon text,
  banner text,
  description text not null default '',
  invite_url text,
  members integer not null default 0,
  added_by text not null,
  created_at timestamptz not null default now()
);
grant select on public.discover_servers to anon, authenticated;
grant all on public.discover_servers to service_role;
alter table public.discover_servers enable row level security;
create policy "Anyone can view listed servers" on public.discover_servers for select to anon, authenticated using (true);