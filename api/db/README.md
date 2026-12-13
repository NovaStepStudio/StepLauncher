# SQL de StepLauncher API (`api/db/`)

Toda la base de datos versionada en el repo: lo que no está aquí, no existe en
producción. Supabase Auth (`auth.users`) es la identidad; este SQL crea el
perfil y el almacenamiento de avatares con RLS.

## Camino soportado: paquete v1 (un solo pegar-y-ejecutar)

**`v1/install.sql`** — todo lo que necesita la API v1 en UNA transacción.
Supabase → SQL Editor → pegar completo → Run. Después, `v1/verify.sql`.
Detalle: `v1/README.md`. El paquete es idempotente: sirve para instalación
nueva y converge BD existentes sin borrar datos. Registra `v1` en
`public.schema_version`.

El paquete es mínimo por diseño (ADR-018): solo la cuenta (`profiles` con
username, avatar, bio y UUID) y el bucket `avatars`. Las tablas de iteraciones
anteriores (amistades, notificaciones, cosméticos…) pueden seguir existiendo
en la BD pero ya no las usa ningún código.
