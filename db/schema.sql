-- Ejecuta este SQL en el SQL Editor de Neon (o Vercel Postgres)

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  display_name text not null,
  created_at timestamptz default now()
);

create table if not exists password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  token text unique not null,
  expires_at timestamptz not null,
  used boolean default false,
  created_at timestamptz default now()
);

create table if not exists families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references users(id) on delete cascade,
  settings jsonb,
  pending_settings jsonb,
  created_at timestamptz default now()
);

create table if not exists family_members (
  family_id uuid references families(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('me', 'mom')),
  display_name text not null,
  email text,
  created_at timestamptz default now(),
  primary key (family_id, user_id)
);

create index if not exists idx_family_members_user_id on family_members(user_id);

create table if not exists family_invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references families(id) on delete cascade,
  invited_email text not null,
  role text not null check (role in ('me', 'mom')),
  token text unique not null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_by uuid not null references users(id) on delete cascade,
  created_at timestamptz default now()
);

create index if not exists idx_family_invitations_token on family_invitations(token);

create table if not exists custody_days (
  family_id uuid references families(id) on delete cascade,
  date_key text not null,
  custody text,
  note text,
  photo text,
  updated_at timestamptz default now(),
  primary key (family_id, date_key)
);

create table if not exists change_requests (
  id text primary key,
  family_id uuid references families(id) on delete cascade,
  date_key text not null,
  target_custody text,
  compensation_type text default 'owed',
  exchange_date text,
  reason text,
  proposed_by text not null,
  approved_me boolean default false,
  approved_mom boolean default false,
  created_at timestamptz default now()
);

create table if not exists payments (
  id text primary key,
  family_id uuid references families(id) on delete cascade,
  date text not null,
  amount numeric not null,
  concept text not null,
  status text not null,
  note text,
  created_by text,
  confirmed_by_receiver boolean default false,
  created_at timestamptz default now()
);
