-- =====================================================================
-- Syncro: schema de escalas (traduzido do schema.prisma)
-- Passo 0 (só com sua confirmação): remover o schema antigo
-- =====================================================================
drop trigger if exists on_auth_user_created on auth.users;
drop table if exists public.schedules, public.user_functions, public.unavailabilities,
                     public.events, public.profiles cascade;
drop function if exists public.handle_new_user(), public.is_admin(), public.protect_profile_role(),
                        public.protect_profile_sensitive_fields(), public.protect_schedule_update() cascade;

-- =====================================================================
-- Tabelas
-- =====================================================================
-- users: perfil ligado ao Supabase Auth (sem coluna password)
create table public.users (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       varchar(100) not null,
  email      varchar(255) not null unique,
  is_admin   boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz(6) not null default now(),
  updated_at timestamptz(6) not null default now()
);

create table public.roles (
  id         uuid primary key default gen_random_uuid(),
  name       varchar(50) not null unique,
  created_at timestamptz(6) not null default now()
);

create table public.responsibilities (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  role_id    uuid not null references public.roles(id) on delete restrict,
  created_at timestamptz(6) not null default now(),
  constraint uq_responsibilities_user_role unique (user_id, role_id)
);
create index idx_responsibilities_role_id on public.responsibilities(role_id);

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  title       varchar(150) not null,
  description text,
  location    varchar(255),
  starts_at   timestamptz(6) not null,
  ends_at     timestamptz(6),
  created_by  uuid references public.users(id) on delete set null,
  created_at  timestamptz(6) not null default now(),
  updated_at  timestamptz(6) not null default now(),
  constraint chk_events_dates check (ends_at is null or ends_at >= starts_at)
);
create index idx_events_starts_at on public.events(starts_at);
create index idx_events_created_by on public.events(created_by);

create table public.event_musicians (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events(id) on delete cascade,
  responsibility_id uuid not null references public.responsibilities(id) on delete cascade,
  status            varchar(20) not null default 'pending',
  created_at        timestamptz(6) not null default now(),
  updated_at        timestamptz(6) not null default now(),
  constraint uq_event_musicians_event_resp unique (event_id, responsibility_id),
  constraint chk_event_musicians_status check (status in ('pending','confirmed','declined'))
);
create index idx_event_musicians_responsibility_id on public.event_musicians(responsibility_id);

create table public.unavailabilities (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  start_date date not null,
  end_date   date not null,
  reason     varchar(255),
  created_at timestamptz(6) not null default now(),
  constraint chk_unavailabilities_dates check (end_date >= start_date)
);
create index idx_unavailabilities_user_dates on public.unavailabilities(user_id, start_date, end_date);

-- =====================================================================
-- Funções e triggers
-- =====================================================================
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create trigger trg_users_updated_at before update on public.users
  for each row execute function public.set_updated_at();
create trigger trg_events_updated_at before update on public.events
  for each row execute function public.set_updated_at();
create trigger trg_event_musicians_updated_at before update on public.event_musicians
  for each row execute function public.set_updated_at();

-- Admin ativo?
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users
                 where id = (select auth.uid()) and is_admin and is_active);
$$;

-- Cria o perfil quando alguém se cadastra no Auth (nome vem de raw_user_meta_data.name)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, name, email)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)),
          new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Não-admin não pode mudar is_admin, is_active nem email do próprio perfil
create function public.protect_user_fields() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_admin() and (select auth.uid()) is not null then
    new.is_admin  := old.is_admin;
    new.is_active := old.is_active;
    new.email     := old.email;
  end if;
  return new;
end $$;
create trigger trg_users_protect before update on public.users
  for each row execute function public.protect_user_fields();

-- Músico só pode mudar o status da própria escala
create function public.protect_event_musician_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_admin() and (select auth.uid()) is not null then
    if new.event_id <> old.event_id or new.responsibility_id <> old.responsibility_id then
      raise exception 'Só administradores podem alterar evento ou função da escala';
    end if;
  end if;
  return new;
end $$;
create trigger trg_event_musicians_protect before update on public.event_musicians
  for each row execute function public.protect_event_musician_update();

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.users            enable row level security;
alter table public.roles            enable row level security;
alter table public.responsibilities enable row level security;
alter table public.events           enable row level security;
alter table public.event_musicians  enable row level security;
alter table public.unavailabilities enable row level security;

-- users: todos logados veem a equipe; cada um edita o próprio perfil; admin edita/remove qualquer um
create policy users_select on public.users for select to authenticated using (true);
create policy users_update on public.users for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
create policy users_delete on public.users for delete to authenticated using ((select public.is_admin()));

-- roles, responsibilities, events: leitura para logados, escrita só admin
create policy roles_select on public.roles for select to authenticated using (true);
create policy roles_admin  on public.roles for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy responsibilities_select on public.responsibilities for select to authenticated using (true);
create policy responsibilities_admin  on public.responsibilities for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy events_select on public.events for select to authenticated using (true);
create policy events_admin  on public.events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- event_musicians: todos veem a escala; admin monta; músico confirma/recusa a própria
create policy event_musicians_select on public.event_musicians for select to authenticated using (true);
create policy event_musicians_admin  on public.event_musicians for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy event_musicians_own_status on public.event_musicians for update to authenticated
  using (exists (select 1 from public.responsibilities r
                 where r.id = responsibility_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.responsibilities r
                 where r.id = responsibility_id and r.user_id = (select auth.uid())));

-- unavailabilities: cada um gerencia as suas; admin vê e gerencia todas
create policy unavailabilities_own on public.unavailabilities for all to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

-- =====================================================================
-- Backfill: cria perfil para quem já existe no Auth
-- =====================================================================
insert into public.users (id, name, email)
select id, coalesce(nullif(raw_user_meta_data->>'name',''), split_part(email,'@',1)), email
from auth.users where email is not null
on conflict (id) do nothing;
