-- Ejecuta este SQL en el SQL Editor de tu proyecto en Supabase

create table if not exists families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null,
  settings jsonb,
  pending_settings jsonb,
  created_at timestamptz default now()
);

create table if not exists family_members (
  family_id uuid references families(id) on delete cascade,
  user_id uuid not null,
  role text not null check (role in ('me', 'mom')),
  display_name text not null,
  email text,
  created_at timestamptz default now(),
  primary key (family_id, user_id)
);

create table if not exists family_invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid references families(id) on delete cascade,
  invited_email text not null,
  role text not null check (role in ('me', 'mom')),
  token text unique not null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_by uuid not null,
  created_at timestamptz default now()
);

create table if not exists custody_days (
  family_id uuid references families(id) on delete cascade,
  date_key text not null,
  custody text,
  note text,
  updated_at timestamptz default now(),
  primary key (family_id, date_key)
);

create table if not exists change_requests (
  id text primary key,
  family_id uuid references families(id) on delete cascade,
  date_key text not null,
  target_custody text,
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
  created_at timestamptz default now()
);

-- Habilitar RLS
alter table families enable row level security;
alter table family_members enable row level security;
alter table family_invitations enable row level security;
alter table custody_days enable row level security;
alter table change_requests enable row level security;
alter table payments enable row level security;

-- Políticas para usuarios autenticados
create policy "Usuarios autenticados families" on families for all to authenticated using (true) with check (true);
create policy "Usuarios autenticados family_members" on family_members for all to authenticated using (true) with check (true);
create policy "Usuarios autenticados family_invitations" on family_invitations for all to authenticated using (true) with check (true);
create policy "Usuarios autenticados custody_days" on custody_days for all to authenticated using (true) with check (true);
create policy "Usuarios autenticados change_requests" on change_requests for all to authenticated using (true) with check (true);
create policy "Usuarios autenticados payments" on payments for all to authenticated using (true) with check (true);

-- Migración para bases de datos existentes
alter table families add column if not exists settings jsonb;
alter table families add column if not exists pending_settings jsonb;
alter table custody_days add column if not exists photo text;
alter table payments add column if not exists created_by text;
alter table payments add column if not exists confirmed_by_receiver boolean default false;
alter table change_requests add column if not exists compensation_type text default 'owed';
alter table change_requests add column if not exists exchange_date text;
alter table change_requests add column if not exists reason text;
