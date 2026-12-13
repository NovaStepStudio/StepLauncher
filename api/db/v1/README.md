# SQL versionado de StepLauncher API — Paquete `v1`

Todo lo que necesita la API **v1** (`src/routes/v1/`: salud, auth y cuenta) en
**un solo archivo**: `install.sql`. Pegar una vez en Supabase → SQL Editor →
Run. Después, pegar `verify.sql` para comprobar.

## Uso (reejecutable sin riesgo)

1. Supabase → SQL Editor → New query.
2. Pegar `db/v1/install.sql` **completo** → Run.
   - Instalación nueva: crea todo.
   - BD existente de iteraciones anteriores: converge al estado actual sin
     borrar datos (columnas que faltan se añaden; las tablas y columnas viejas
     ajenas a este paquete simplemente quedan sin uso).
   - Transaccional: o entra todo o no entra nada.
3. Pegar `db/v1/verify.sql` → Run y comparar con los esperados de cada consulta.

## Qué contiene

| Archivo | Crea |
|---|---|
| `01_profiles.sql` | `profiles` mínima (`user_id, username, avatar_url, bio ≤250, mc_uuid, created_at, updated_at`) + RLS + `username_taken`, `email_for_username`, `handle_new_user`, `offline_mc_uuid` (UUID offline que sigue al username), `fill_mc_uuid` |
| `02_storage.sql` | Bucket `avatars` (público, sin listado global) + políticas por dueño |
| `install.sql` | **GENERADO** (`bun run db:build`): transacción + todo lo anterior + registro en `schema_version` |
| `verify.sql` | Comprobaciones con su esperado |

## Mantenimiento

- **Editar solo las partes** `01–02`. **Jamás** `install.sql` a mano.
- Regenerar: `bun run db:build` (dentro de `api/`).

## Reglas

- Sin secretos en el SQL. Sin datos reales en el repo.
- Probar RLS con dos usuarios (A no lee/escribe lo de B) antes de mergear.
- Tras aplicar: guardar el resultado de `verify.sql`.
