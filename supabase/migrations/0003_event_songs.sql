-- =====================================================================
-- Repertório por evento
-- Só aditivo: nova coluna em roles, nova tabela event_songs e funções auxiliares.
-- =====================================================================

-- Funções marcadas com can_manage_setlist (ex.: Ministro) podem montar o repertório
-- dos eventos em que a pessoa está escalada com ela.
alter table public.roles add column if not exists can_manage_setlist boolean not null default false;

create table public.event_songs (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events(id) on delete cascade,
  position   integer not null default 0,
  title      varchar(150) not null,
  artist     varchar(150),
  song_key   varchar(10),
  link       text,
  notes      text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz(6) not null default now(),
  updated_at timestamptz(6) not null default now()
);
create index idx_event_songs_event_position on public.event_songs(event_id, position);
create index idx_event_songs_created_by on public.event_songs(created_by);

create trigger trg_event_songs_updated_at before update on public.event_songs
  for each row execute function public.set_updated_at();

-- Está escalado no evento (e não recusou)?
create function public.is_scheduled(p_event_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.event_musicians em
    join public.responsibilities r on r.id = em.responsibility_id
    where em.event_id = p_event_id
      and r.user_id = (select auth.uid())
      and em.status <> 'declined'
  );
$$;

-- Pode editar o repertório: admin, ou escalado no evento com função que monta repertório.
create function public.can_manage_setlist(p_event_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1 from public.event_musicians em
    join public.responsibilities r on r.id = em.responsibility_id
    join public.roles ro on ro.id = r.role_id
    where em.event_id = p_event_id
      and r.user_id = (select auth.uid())
      and em.status <> 'declined'
      and ro.can_manage_setlist
  );
$$;

revoke execute on function public.is_scheduled(uuid) from public, anon;
revoke execute on function public.can_manage_setlist(uuid) from public, anon;
grant execute on function public.is_scheduled(uuid) to authenticated;
grant execute on function public.can_manage_setlist(uuid) to authenticated;

alter table public.event_songs enable row level security;

-- Ver: admin ou quem está escalado no evento
create policy event_songs_select on public.event_songs for select to authenticated
  using ((select public.is_admin()) or public.is_scheduled(event_id));

-- Editar: admin ou ministro escalado no evento
create policy event_songs_insert on public.event_songs for insert to authenticated
  with check (public.can_manage_setlist(event_id));
create policy event_songs_update on public.event_songs for update to authenticated
  using (public.can_manage_setlist(event_id))
  with check (public.can_manage_setlist(event_id));
create policy event_songs_delete on public.event_songs for delete to authenticated
  using (public.can_manage_setlist(event_id));
