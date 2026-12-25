-- Accounts and online characters. Only the game server reads or writes these: row level security is on
-- with no policies, and the public roles have no rights at all.
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null, name_key text not null unique,
  pass text not null, recovery text not null,
  created_at timestamptz not null default now()
);
create table public.sessions (
  token_hash text primary key,
  account uuid not null references public.accounts on delete cascade,
  expires_at timestamptz not null
);
create index sessions_account on public.sessions (account);
create table public.characters (
  id uuid primary key default gen_random_uuid(),
  account uuid not null references public.accounts on delete cascade,
  profile jsonb not null, updated_at timestamptz not null default now()
);
create index characters_account on public.characters (account);
alter table public.accounts enable row level security;
alter table public.sessions enable row level security;
alter table public.characters enable row level security;
revoke all on public.accounts, public.sessions, public.characters from anon, authenticated;
grant all on public.accounts, public.sessions, public.characters to service_role;
