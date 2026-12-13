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
