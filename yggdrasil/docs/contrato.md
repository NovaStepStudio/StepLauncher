# Contrato Yggdrasil implementado (MVP + compat 1.16 y abajo)

Base: `https://<tu-worker-yggdrasil>/` (local: `http://localhost:8787/`).
Todo JSON con `Content-Type: application/json`. UUID en cable **sin guiones**.
Errores con forma `{ error, errorMessage, cause? }`.

## Compatibilidad con StepLauncher

- **Guiones**: el launcher guarda y reenvía `accessToken`/`clientToken`/UUID
  con guiones; aquí se aceptan con o sin guiones y se comparan sin ellos.
- **`refresh` con perfil**: el launcher siempre manda `selectedProfile` en el
  refresh; se acepta si es el MISMO perfil atado (solo es `400` si pide otro
  distinto) y el nombre se refresca desde la base.
- **`GET /authserver`**: devuelve los mismos metadatos que `GET /`, para que
  el pre-verify pase aunque configuren la URL con ese sufijo.
- **Texturas**: `hasJoined` y `profile` devuelven `properties` con `textures`
  en base64 + firma `SHA1withRSA` cuando el jugador tiene skin/capa subida
  (vía web/`api/`); si no tiene, van sin `properties` (skin por defecto).
  La capa se duplica como `ELYTRA` (1.9+ la pide para la elytra; 1.8 y abajo
  la ignoran). `SKIN` trae `metadata.model: slim` solo para Alex; clásico se
  omite (como Mojang/Ely.by). `api/` aún no guarda el modelo: clásico por
  defecto, con best-effort a futura columna `model` o sufijo `_slim`.
  No se expone `uploadableTextures`: la subida de skins vive en la web/`api/`,
  no en este servicio.
- **Origen canónico**: las URLs de texturas usan `TEXTURES_BASE_URL` si está
  configurado, si no el origen de la petición. `skinDomains` solo admite
  hosts pelados (sin `https://`): se normalizan en el servidor.

## `GET /` — metadatos + ALI

`200`:

```json
{
  "meta": {
    "serverName": "StepLauncher Yggdrasil",
    "implementationName": "steplauncher-yggdrasil",
    "implementationVersion": "0.2.0",
    "links": { "homepage": "https://…", "register": "https://…" },
    "feature.non_email_login": true,
    "feature.legacy_skin_api": true,
    "feature.no_mojang_namespace": false,
    "feature.enable_mojang_anti_features": false,
    "feature.enable_profile_key": false,
    "feature.username_check": false
  },
  "skinDomains": ["steplauncher.pages.dev"],
  "signaturePublickey": "-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----\n"
}
```

Cabecera: `X-Authlib-Injector-API-Location: <raíz del servicio>`.

## `POST /authserver/authenticate` (`sensitive` 20/10 min)

```json
{ "username": "Steve_01", "password": "secreta123", "clientToken": "opcional", "requestUser": true, "agent": { "name": "Minecraft", "version": 1 } }
```

`200` → `{ accessToken, clientToken, availableProfiles: [{ id, name }],
selectedProfile: { id, name }, user?: { id, properties: [] } }`.
Errores: `403 ForbiddenOperationException` (credenciales o sin confirmar o sin
perfil) · `429` con `Retry-After`.

```bash
curl -X POST http://localhost:8787/authserver/authenticate \
  -H 'Content-Type: application/json' \
  -d '{"username":"Steve_01","password":"secreta123","requestUser":true,"agent":{"name":"Minecraft","version":1}}'
```

## `POST /authserver/refresh` (`account` 30/min)

```json
{ "accessToken": "…", "clientToken": "…", "requestUser": false }
```

Con `selectedProfile: { id, name }` en dos casos: para elegir perfil cuando el
token viejo no tenía ninguno, o repitiendo el MISMO perfil atado (lo que hace
el launcher StepLauncher siempre). `200` → `{ accessToken, clientToken,
selectedProfile?, user? }`.
Errores: `403` token inválido · `400 IllegalArgumentException` solo si ya
tenía perfil y se intenta atar otro DISTINTO.

## `POST /authserver/validate` y `/authserver/invalidate` (`account`)

```json
{ "accessToken": "…", "clientToken": "opcional" }
```

`validate`: `204` si vale, `403 Invalid token` si no.
`invalidate`: `204` siempre (revoca aunque el token no exista).

## `POST /authserver/signout` (`sensitive`)

```json
{ "username": "Steve_01", "password": "secreta123" }
```

Revoca **todos** los tokens del usuario → `204`. Credenciales mal →
`403` genérico.

## `POST /sessionserver/session/minecraft/join` (`join` 6/30 s)

```json
{ "accessToken": "…", "selectedProfile": "uuidsinguiones", "serverId": "hash-del-handshake" }
```

`204` si el token está vivo y el perfil coincide; `403 Invalid token` si no.
El registro vive 30 s.

## `GET /sessionserver/session/minecraft/hasJoined` (`account`)

`?username=Steve_01&serverId=…&ip?=` → `200` perfil o `204` vacío:

```json
{
  "id": "uuidsinguiones",
  "name": "Steve_01",
  "properties": [{ "name": "textures", "value": "base64…", "signature": "base64…" }]
}
```

`properties` SIEMPRE es un arreglo (vacío `[]` si no hay skin ni capa →
skin por defecto): así lo exige el parser del injector. Solo vale el ÚLTIMO
`join` del jugador. El `username` se compara case-insensitive (como Mojang).
Al verificarse, el join queda auditado (`verified_at` + `server_ip` del
servidor que verificó); los nunca verificados quedan en `null`.

## `GET /sessionserver/session/minecraft/profile/:uuid` (`account`)

`/session/minecraft/profile/853c80ef…?unsigned=true` → `200` perfil o
`204` si no existe. Con `unsigned=true` (defecto del spec) SIN firma;
con `unsigned=false` CON firma (el launcher pide siempre `unsigned=false`
para el avatar). Sin skin ni capa, sin `properties`.

## `GET /profile/:nombre` (`account`, estilo Ely.by)

Perfil por nombre con el mismo `?unsigned=` de arriba: `200` perfil o `204`
si no existe. Para launchers viejos, plugins y depuración.

## `GET /textures/:id` (`public` 120/min)

- Si `:id` es SHA-256 en hex (64): PNG de la skin/capa. Sin auth: el hash
  es impredecible y solo se revela por `hasJoined`/`profile`. Responde
  `image/png` con caché inmutable (la URL es eterna: si cambia el contenido,
  cambia el hash). `404` si el hash es desconocido; `500` si falta la tabla
  `ygg_textures` (re-pegar `db/01_ygg.sql` y mirar `wrangler tail`).
- Si `:id` es un nombre (3–16, con o sin `.png`): JSON de texturas estilo
  Ely.by (`{ SKIN?: { url, metadata? }, CAPE?: { url } }`) o `204` si no hay.
  Para launchers/plugins viejos y depuración.

## `GET /sessionserver/blockedservers` (`public`)

El juego la pide al abrir el multijugador. Responde `[]` (nada bloqueado).

## `GET /skins/MinecraftSkins/:usuario.png` y `/MinecraftSkins/:usuario.png` (`public`)

Respaldo de la API legacy para juegos viejos (pre-1.8): devuelve el PNG de
la skin actual o `404`. Con `feature.legacy_skin_api=true` el injector la
pide al servidor; si no, la resuelve con su polyfill local.

## `GET /MinecraftCloaks/:usuario.png` y `/skins/MinecraftCloaks/:usuario.png` (`public`)

Capa legacy pre-1.8 (`skins.minecraft.net/MinecraftCloaks/...`): PNG o
`404`. Faltaba y las capas en 1.16 y abajo no tenían fallback.

## `GET /skins?name=...` y `GET /cloaks?name=...` (`public`, estilo 1.5.2)

Skin/capa por query-param (`?name=Steve.png`), como documenta Ely.by para
1.5.2 y abajo: PNG o `404`.

## `GET /skins/:nombre` y `GET /cloaks/:nombre` (`public`, estilo Ely.by)

Skin/capa por nombre (con o sin `.png`, case-insensitive): PNG o `404`.
Para launchers, plugins de servidor y depuración rápida en el navegador.

## `GET /signature-verification-key.pem` (público)

La clave pública en PEM (la misma de `GET /`): sirve para verificar firmas
fuera del juego y para depurar rotaciones.

## `POST /api/profiles/minecraft` (`account`)

```json
["Steve_01", "Alex"]
```

`200` → `[{ "id": "…", "name": "Steve_01" }]` (solo existentes, sin orden
garantizado, máx. 10 por llamada, case-insensitive como Mojang).

## Dominio `step/` (propio del juego, fuera del protocolo Mojang)

Lo consume el agent dentro del juego. UUID con o sin guiones.

## `GET /step/features?uuid=<mc-uuid>` (`account`)

Interruptores de la cuenta (`profiles.mc_realms_enabled`, `mc_friends_enabled`) más
la IP del servidor propio (`profiles.mc_server_address`, `null` = sin entrada):

`200` → `{ "realms": true, "friends": true, "serverAddress": "jugar.ejemplo.com:25565" }`.
`204` si el perfil no existe (el agent lo trata como ambos permitidos, sin servidor).

## `GET /step/friends?uuid=<mc-uuid>&token=<accessToken>` (`account`)

Grafo de amistad: amigos + solicitudes pendientes en ambos sentidos. El token
debe estar vivo y pertenecer al mismo perfil; si no, `403` genérico (sin distinguir):

`200`:

```json
{
  "friends": [{ "id": "<mc-uuid>", "name": "Steve_01" }],
  "incoming": [{ "id": "<mc-uuid>", "name": "Alex" }],
  "outgoing": []
}
```

## Dominio `friends/` (estilo Yggdrasil, para el agent en el juego)

Base configurable del agent + estas rutas. Auth con
`Authorization: Bearer <accessToken>` (sin query `token`). UUID en cable
sin guiones, como el resto del protocolo.

## `GET /friends/list` (`account`)

Amigos de la cuenta (los de `my_friends`, sin pendientes):

`200`:

```json
{ "friends": [{ "id": "uuidsinguiones", "name": "Alex" }] }
```

Vacío (`{ "friends": [] }`) si no hay datos. Errores: `401` sin Bearer ·
`403 Invalid token` si el token no está vivo.

```bash
curl http://localhost:8787/friends/list \
  -H 'Authorization: Bearer <accessToken>'
```

## `GET /friends/presence` (`account`)

Presencia best-effort de cada amigo (misma auth que `/friends/list`):

`200`:

```json
{ "presence": [{ "id": "uuidsinguiones", "online": true, "lastSeen": 1728900000000 }] }
```

`online` = el amigo avisó hace poco (heartbeat o actividad en servidor
dentro de 5 min); sin heartbeats del amigo, como antes: `true` si le queda
un token vivo. `lastSeen` = última actividad vista en epoch ms (`0` = sin
registro): máximo entre el último heartbeat, la emisión del token y los
joins. Con heartbeats, el apagado es en tiempo real (minutos, no días).

## `POST /friends/heartbeat` (`account`)

El juego avisa "sigo online" (misma auth que `/friends/list`):

```json
{ "status": "playing", "ts": 1728900000000 }
```

- `status`: texto corto (1–32, vocabulario abierto: `online`, `menu`,
  `playing`, …). Un valor desconocido **se acepta igual** y se guarda
  normalizado en minúsculas; lo que manda para `online` es la fecha del
  aviso, no el valor. Solo es `400` si falta, viene vacío, supera 32
  caracteres o no es texto (igual que cualquier cuerpo inválido:
  `400 IllegalArgumentException`).
- `ts`: epoch ms del reloj del juego (opcional; sin él vale la hora del
  servidor). Si viene a futuro por desfase de reloj, se recorta a la hora
  del servidor para no dejar `lastSeen` en el futuro.

`200` → `{ "ok": true }`. El aviso se guarda sobre el token usado
(`ygg_tokens.last_seen_at`/`last_status`) y `GET /friends/presence` lo lee
al acto: el siguiente `presence` ya trae el `lastSeen` actualizado.
Errores: `401` sin Bearer · `403 Invalid token` si el token no está vivo ·
`400` cuerpo inválido. Se recomienda avisar cada ~60 s.

```bash
curl -X POST http://localhost:8787/friends/heartbeat \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <accessToken>' \
  -d '{"status":"playing"}'
```

## `/realms/*` (reservado, sin backend)

Namespace reservado para el futuro backend Realms: hoy toda ruta y método
bajo `/realms` responde `501 UnsupportedOperationException` con forma
Yggdrasil (no un 404 genérico).

## Límites y códigos

| HTTP | `error` | Cuándo |
|---|---|---|
| 400 | `IllegalArgumentException` | Cuerpo/query inválido o perfil ya asignado |
| 401 | `UnauthorizedOperationException` | Falta `Authorization: Bearer` (solo `friends/`) |
| 403 | `ForbiddenOperationException` | Credenciales o token inválidos (genérico) |
| 404 | `Not Found` | Ruta inexistente |
| 429 | `TooManyRequestsException` | Límite por IP (trae `Retry-After`) |
| 500 | `InternalError` | Error interno o sin entorno |
| 501 | `UnsupportedOperationException` | Namespace reservado sin backend (`realms/`) |

## Fuera del MVP (futuro)

- Subida Yggdrasil (`PUT/DELETE /api/user/profile/:uuid/:skin|cape`): no se
  implementa a propósito (ver ADR-Y07); la subida vive en la web/`api/`.
- Modelo `slim` total: `api/` no guarda el modelo (clásico por defecto,
  best-effort a futura columna o sufijo `_slim`).
- `feature.enable_profile_key` (firmas de chat 1.19+) y fallback a Mojang.
