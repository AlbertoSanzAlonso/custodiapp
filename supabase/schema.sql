-- Ejecuta este SQL en el SQL Editor de tu proyecto en Supabase

create table if not exists custody_days (
  date_key text primary key,
  custody text,
  note text,
  updated_at timestamptz default now()
);

create table if not exists change_requests (
  id text primary key,
  date_key text not null,
  target_custody text,
  proposed_by text not null,
  approved_me boolean default false,
  approved_mom boolean default false,
  created_at timestamptz default now()
);

create table if not exists payments (
  id text primary key,
  date text not null,
  amount numeric not null,
  concept text not null,
  status text not null,
  note text,
  created_at timestamptz default now()
);

-- Habilitar acceso compartido para la app (puedes añadir Auth más adelante si lo deseas)
alter table custody_days enable row level security;
alter table change_requests enable row level security;
alter table payments enable row level security;

create policy "Acceso compartido custody_days" on custody_days for all using (true) with check (true);
create policy "Acceso compartido change_requests" on change_requests for all using (true) with check (true);
create policy "Acceso compartido payments" on payments for all using (true) with check (true);
