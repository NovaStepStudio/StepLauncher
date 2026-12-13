-- ============================================================================
-- StepLauncher API — Paquete v1 (instalador único, GENERADO, no editar a mano).
-- Generado con: bun run db:build  (fuente: db/v1/01_*.sql … 02_*.sql)
--
-- Uso: pegar este archivo COMPLETO en Supabase → SQL Editor → Run.
-- Sirve para instalación nueva Y para BD existentes (todo es idempotente:
-- IF NOT EXISTS / OR REPLACE / DROP IF EXISTS / ON CONFLICT DO NOTHING).
-- Se aplica en UNA transacción: o entra todo o no entra nada.
-- Después, ejecutar db/v1/verify.sql para comprobar el resultado.
-- v2 será db/v2/ con su propio install.sql (v1 nunca se reescribe a mano).
-- ============================================================================

begin;

-- Ventana suficiente para instalaciones grandes sin bloquear en exceso.
set local statement_timeout = '120s';
set local lock_timeout = '30s';

-- gen_random_uuid() de file_uploads/notifications/cosmetics lo exige.
create extension if not exists "pgcrypto";

-- Registro de versión aplicada (trazabilidad: qué paquete vio esta BD).
create table if not exists public.schema_version (
  version text primary key,
  applied_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 01_profiles.sql
-- ----------------------------------------------------------------------------
-- db/v1/01_profiles.sql — Perfil de StepLauncher + RLS + funciones base.
-- Parte 1 de 2 del paquete v1. NO ejecutar suelta: usar db/v1/install.sql
-- (un solo pegar-y-ejecutar transaccional). Idempotente y reejecutable.
-- La identidad (email + contraseña) vive en auth.users; aquí solo el perfil.
-- Mínimo por diseño (ADR-018): username, avatar, bio y UUID. Nada más:
-- sin nombre visible aparte, sin presencia, sin banner, sin extras.

-- Tabla base (instalación nueva). En BD existentes no hace nada.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  avatar_url text,
  skin_url text,
  cape_url text,
  skin_model text not null default 'classic' check (skin_model in ('classic', 'slim')),
  bio text check (bio is null or char_length(bio) <= 250),
  mc_uuid uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz,
  last_launcher_at timestamptz,
  last_launcher_version text,
  last_mc_version text,
  launcher_online boolean not null default false,
  launcher_client_token_hash text,
  launcher_revoked_at timestamptz
);

-- Convergencia para BD que ya existen con la tabla antigua: cada columna
-- final se añade solo si falta. (Columnas viejas ajenas a este paquete
-- pueden quedar en la tabla sin uso; el instalador no borra datos.)
alter table public.profiles
  add column if not exists avatar_url text;

alter table public.profiles
  add column if not exists skin_url text;

alter table public.profiles
  add column if not exists cape_url text;

-- Modelo de brazos de la skin: 'classic' (Steve) o 'slim' (Alex). Lo firma
-- Yggdrasil en la propiedad textures; sin columna el juego usa clásico.
alter table public.profiles
  add column if not exists skin_model text not null default 'classic';

alter table public.profiles drop constraint if exists profiles_skin_model_check;
alter table public.profiles
  add constraint profiles_skin_model_check
  check (skin_model in ('classic', 'slim'));

alter table public.profiles
  add column if not exists bio text;

alter table public.profiles
  add column if not exists mc_uuid uuid;

alter table public.profiles
  add column if not exists created_at timestamptz not null default now();

alter table public.profiles
  add column if not exists updated_at timestamptz not null default now();

alter table public.profiles
  add column if not exists last_seen_at timestamptz;

-- Actividad/presencia del launcher: SOLO las escribe Yggdrasil vía
-- /v1/service/* (ADR-020). El usuario nunca las edita.
alter table public.profiles
  add column if not exists last_launcher_at timestamptz;

alter table public.profiles
  add column if not exists last_launcher_version text;

alter table public.profiles
  add column if not exists last_mc_version text;

alter table public.profiles
  add column if not exists launcher_online boolean not null default false;

alter table public.profiles
  add column if not exists launcher_client_token_hash text;

alter table public.profiles
  add column if not exists launcher_revoked_at timestamptz;

comment on column public.profiles.bio is
  'Descripción pública del jugador (máx 250 caracteres).';
comment on column public.profiles.avatar_url is
  'Avatar personalizado (bucket público avatars). Null = avatar de la skin por defecto.';
comment on column public.profiles.mc_uuid is
  'UUID de Minecraft: offline derivado del username (cambia con él) salvo premium enlazado. Nunca null.';

-- Bio ≤250 también en BD antiguas: recorta las largas y deja el CHECK final.
update public.profiles
   set bio = left(bio, 250)
 where bio is not null and char_length(bio) > 250;

alter table public.profiles drop constraint if exists profiles_bio_check;
alter table public.profiles
  add constraint profiles_bio_check
  check (bio is null or char_length(bio) <= 250);

create unique index if not exists profiles_username_lower_uq
  on public.profiles (lower(username));
create unique index if not exists profiles_mc_uuid_uq
  on public.profiles (mc_uuid);

alter table public.profiles enable row level security;

-- Cada jugador solo ve y toca SU fila. Sin política de delete (el borrado
-- de cuenta es un flujo aparte, sensible y futuro).
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- updated_at automático en cada cambio.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ¿Username ocupado? La llama SOLO la API con service_role (login/registro).
create or replace function public.username_taken(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where lower(username) = lower(p_username));
$$;
revoke all on function public.username_taken(text) from public, anon, authenticated;

-- Resolver email para login con username. SENSIBLE: revocada a todo salvo
-- service_role, porque expone qué email corresponde a cada usuario.
create or replace function public.email_for_username(p_username text)
returns text language sql stable security definer set search_path = public, auth as $$
  select u.email from auth.users u
  join public.profiles p on p.user_id = u.id
  where lower(p.username) = lower(p_username) limit 1;
$$;
revoke all on function public.email_for_username(text) from public, anon, authenticated;

-- Auto-crear perfil al registrarse: el username llega en user_metadata.
-- Si choca con otro (carrera entre dos registros), aborta con 'username_taken'
-- y la API lo traduce a 409. Si no trae username, genera uno temporal único.
-- El mc_uuid lo rellena el trigger profiles_fill_mc_uuid (más abajo).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_username text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'username', '')), '');
begin
  if v_username is not null
     and exists (select 1 from public.profiles where lower(username) = lower(v_username)) then
    raise exception 'username_taken';
  end if;
  if v_username is null then
    v_username := 'jugador-' || substr(new.id::text, 1, 8);
  end if;
  insert into public.profiles (user_id, username)
  values (new.id, v_username)
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- UUID v3 offline de Minecraft a partir del username (inmutable, determinista:
-- MD5 de "OfflinePlayer:<username>" con versión 3 y variante RFC 4122).
-- Declarada AQUÍ (antes de cualquier INSERT) para que ningún registro
-- concurrente pueda colarse con mc_uuid en null entre el relleno y el trigger.
create or replace function public.offline_mc_uuid(p_username text)
returns uuid language plpgsql immutable set search_path = public as $$
declare
  h text := md5('OfflinePlayer:' || p_username);
  v integer;
begin
  h := overlay(h placing '3' from 13 for 1);
  v := (get_byte(decode(substr(h, 17, 2), 'hex'), 0) & 63) | 128;
  h := overlay(h placing lpad(to_hex(v), 2, '0') from 17 for 2);
  return (
    substr(h, 1, 8) || '-' || substr(h, 9, 4) || '-' ||
    substr(h, 13, 4) || '-' || substr(h, 17, 4) || '-' || substr(h, 21, 12)
  )::uuid;
end $$;

-- Rellena el UUID al crear (si es null) y lo sigue al username si cambia
-- siendo el derivado offline anterior. Nunca pisa un premium ya enlazado:
-- si el valor actual no es el offline del username viejo, no se toca.
create or replace function public.fill_mc_uuid()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.mc_uuid is null then
    new.mc_uuid := public.offline_mc_uuid(new.username);
  elsif tg_op = 'UPDATE'
        and new.username is distinct from old.username
        and new.mc_uuid = public.offline_mc_uuid(old.username) then
    new.mc_uuid := public.offline_mc_uuid(new.username);
  end if;
  return new;
end $$;

drop trigger if exists profiles_fill_mc_uuid on public.profiles;
create trigger profiles_fill_mc_uuid before insert or update on public.profiles
  for each row execute function public.fill_mc_uuid();

-- Relleno de cuentas existentes sin UUID + NOT NULL definitivo.
update public.profiles
   set mc_uuid = public.offline_mc_uuid(username)
 where mc_uuid is null;

alter table public.profiles alter column mc_uuid set not null;

-- ----------------------------------------------------------------------------
-- 02_storage.sql
-- ----------------------------------------------------------------------------
-- db/v1/02_storage.sql — Bucket de avatares y políticas de Storage.
-- Parte 2 de 2 del paquete v1. NO ejecutar suelta: usar db/v1/install.sql.
-- Ruta obligatoria: "<user_id>/avatar.<formato>" (primera carpeta = dueño).
--
-- Bucket público SIN política SELECT amplia: la URL pública funciona igual
-- y una política por bucket permitiría LISTAR todo (aviso Supabase). Aquí
-- solo hay acceso del dueño a su carpeta: sin listado global.

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Limpieza de políticas amplias heredadas de paquetes anteriores, si existen.
drop policy if exists "avatars_public_read" on storage.objects;

-- AVATARS: lectura/inserción/cambio/borrado solo en carpeta propia.
drop policy if exists "avatars_owner_read" on storage.objects;
create policy "avatars_owner_read" on storage.objects
  for select using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_insert" on storage.objects;
create policy "avatars_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Marca v1 como aplicada (reejecutable: no duplica).
insert into public.schema_version (version) values ('v1')
on conflict (version) do nothing;

commit;
