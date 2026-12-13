-- db/v1/verify.sql — Comprobaciones tras aplicar db/v1/install.sql.
-- Ejecutar en Supabase → SQL Editor y comparar con lo esperado en cada una.

-- 1) Tabla profiles con RLS activo (debe salir rowsecurity = true).
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename = 'profiles';

-- 2) Columnas de la cuenta (user_id, username, avatar_url, bio, mc_uuid,
--    created_at, updated_at). Sin display_name en instalaciones nuevas.
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by ordinal_position;

-- 3) Bio acotada a 250 (debe salir el CHECK con 250).
select conname, pg_get_constraintdef(oid) as definicion
from pg_constraint
where conrelid = 'public.profiles'::regclass and contype = 'c';

-- 4) Nadie sin UUID (esperado: 0) y columna obligatoria (is_nullable = NO).
select count(*) as sin_uuid from public.profiles where mc_uuid is null;
select is_nullable from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name = 'mc_uuid';

-- 5) Bucket avatars público.
select id, public from storage.buckets where id = 'avatars';

-- 6) Funciones sensibles NO accesibles a anon/autenticados (cero filas).
select routine_name from information_schema.role_routine_grants
where routine_schema = 'public'
  and routine_name in ('username_taken', 'email_for_username')
  and grantee in ('anon', 'authenticated');

-- 7) Políticas de avatars SIN lectura global (vacío = warning resuelto).
select policyname from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname = 'avatars_public_read';
