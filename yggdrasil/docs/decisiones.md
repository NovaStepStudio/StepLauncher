# Decisiones de Yggdrasil (ADRs)

Registro de **qué se decidió y por qué**. Antes de un cambio grande, leer esto
y añadir un ADR nuevo en vez de reescribir historia.

## ADR-Y01 — Servicio separado fuera de `api/` (2026-09-23)

- **Contexto**: el usuario exige carpeta propia para Yggdrasil, sin tocar la
  API principal. El protocolo exige rutas en raíz (`/authserver/*`) y errores
  propios, incompatibles con `/v1` y su sobre `ok()`/`fail()`.
- **Decisión**: subproyecto `yggdrasil/` con Worker propio
  (`steplauncher-yggdrasil`), sin imports compartidos con `api/`. Lee la misma
  base Supabase pero con tablas propias (`ygg_tokens`, `ygg_joins`).
- **Consecuencias**: dos despliegues (api + yggdrasil); la raíz debe exceptuar
  `yggdrasil/wrangler.jsonc` en `.gitignore` (cambio cruzado pendiente de
  permiso explícito). `api/` queda intacta.

## ADR-Y02 — Sin registro aquí: Supabase como fuente única (2026-09-23)

- **Contexto**: `api/` ya es dueña de cuentas (registro, confirmación,
  recupero, `profiles` con `mc_uuid` garantizado).
- **Decisión**: Yggdrasil verifica con `signInWithPassword` + lee `profiles`;
  exige email confirmado. Nada de altas, nada de doble fuente.
- **Consecuencias**: sin cuenta confirmada no hay juego; el registro/recupero
  se hace en la web/`api/`.

## ADR-Y03 — Tokens Yggdrasil propios, no JWT Supabase (2026-09-23)

- **Contexto**: el protocolo pide `accessToken`/`clientToken` opacos con
  rotación y perfil atado, ajenos a Supabase Auth.
- **Decisión**: tabla `ygg_tokens`, expiración 15 días, máx. 10 vivos por
  usuario (se revoca la más vieja), rotación en `refresh`, revocación total
  en `signout`, `join` de 30 s en `ygg_joins`.
- **Consecuencias**: dos familias de tokens conviven (Supabase para la cuenta,
  Yggdrasil para el juego) y nunca se mezclan.

## ADR-Y04 — Formato de errores del protocolo, no el de `api/` (2026-09-23)

- **Contexto**: `api/` obliga a `ok()`/`fail()`; authlib-injector y el juego
  solo entienden `{ error, errorMessage, cause? }` con sus HTTP.
- **Decisión**: todo este servicio responde en forma Yggdrasil, incluidos
  rate-limit (429) y validación (400). El 404 y el 500 usan la misma forma.
- **Consecuencias**: excepción documentada y consciente a la regla de `api/`;
  no se copia `respond.ts` a propósito.

## ADR-Y05 — MVP sin skins: perfiles sin `textures` (2026-09-23)

- **Contexto**: firmar texturas exige clave RSA, subida con re-codificación
  PNG, hash como nombre, whitelist y quota (riesgo de RCE y PNG-bomb).
- **Decisión**: MVP devuelve perfiles sin `properties`; la infraestructura de
  firma (`YGG_SIGN_PRIVATE_KEY`, `signaturePublickey`) ya queda cableada para
  la fase 2.
- **Consecuencias**: skins por defecto hasta la fase 2; `unsigned=false` aún
  no firma (documentado en `contrato.md`).

## ADR-Y06 — Compatibilidad real con StepLauncher (2026-09-23)

- **Contexto**: el launcher ya habla Yggdrasil (`internal/Core/Auth/Authlib.go`,
  `internal/Core/Accounts/Manager.go`, `internal/Core/Launcher/Launcher.go`),
  pero con dos hábitos que el spec estricto rechaza: guarda y reenvía
  `accessToken` con guiones (`normalizeAccessToken`) y manda `selectedProfile`
  en TODOS los refresh. Sin adaptarlo, cada validate/refresh/join daría 403/400.
- **Decisión**: aceptar tokens/UUID con o sin guiones (se comparan sin ellos),
  aceptar refresh con el MISMO perfil atado (400 solo ante perfil distinto,
  con nombre refrescado desde la base) y responder metadatos también en
  `GET /authserver` (el pre-verify del launcher espera 200 en la URL configurada).
- **Consecuencias**: cero cambios en `launcher/`; el servidor es tolerante en
  lo que recibe y estricto en lo que emite (responde sin guiones, como el spec).

## ADR-Y07 — Skins en lectura, subida en `api/` (2026-09-24)

- **Contexto**: el launcher pide `profile?unsigned=false` para el avatar y el
  juego necesita `properties.textures` firmadas; sin eso todo carga sin skin
  (ADR-Y05 lo había diferido). `api/` ya guarda PNGs verificados (≤1 MB) en
  buckets `skins`/`capes` con libro `file_uploads` (rutas únicas por subida).
- **Decisión**: Yggdrasil LEE la última subida por tipo, sirve los bytes por
  `GET /textures/:hash` (SHA-256, `image/png`, caché inmutable) y firma el
  payload con `YGG_SIGN_PRIVATE_KEY`. Mapa hash→ubicación en `ygg_textures`.
  La SUBIDA Yggdrasil no se implementa: vive en la web/`api/` (por eso no hay
  `uploadableTextures`). Sin skin/capa, perfil sin `properties` (defecto).
- **Consecuencias**: el avatar del launcher y la skin del juego funcionan sin
  tocar `api/`; `/textures/:hash` es público por diseño (hash impredecible,
  igual que Mojang). Limitación honesta: no se re-codifica el PNG al servir
  (se sirve tal cual lo validó `api/`); el modelo es siempre clásico (`api/`
  no guarda slim).

## ADR-Y08 — Auditoría de joins verificados (2026-09-24)

- **Contexto**: `ygg_joins` solo se llena con handshake online; en servidores
  offline o con auth por plugins el cliente nunca anuncia `join` y verla
  vacía es normal (no un bug). Pero cuando sí hay joins, interesa saber
  cuáles llegaron a verificarse y desde qué servidor.
- **Decisión**: columnas `verified_at` + `server_ip` (IP del servidor que
  llamó a `hasJoined`), escritas best-effort al verificar. La tabla sigue
  siendo interna del Worker (`service_role`, sin RLS de cliente).
- **Consecuencias**: re-pegar `db/01_ygg.sql` (idempotente, agrega columnas);
  dashboard de uso real por servidor sin tabla nueva.

## ADR-Y09 — Paridad Ely.by: clave pública y endpoints por nombre (2026-09-24)

- **Contexto**: Ely.by (referencia madura) expone su pública para verificar
  firmas, sirve skins/capas por nombre y documenta montaje sin JVM-args y
  versiones <1.7.2. Nuestro servicio ya firmaba y servía por hash, pero
  faltaba esa capa de acceso y de docs.
- **Decisión**: `GET /signature-verification-key.pem` (misma clave de
  `GET /`), `GET /skins/:nombre` + `GET /cloaks/:nombre` (además del legacy
  `/skins/MinecraftSkins/:usuario.png`), y docs de BungeeCord-sin-args y de
  versiones soportadas (1.7.2+ vía injector; <1.7.2 fuera de alcance).
  El `refresh` acepta repetir el mismo perfil y rechaza uno distinto (más
  cercano al spec que Ely, que ignora el parámetro).
- **Consecuencias**: paridad de acceso con Ely sin copiar su modelo de
  cuentas; la subida sigue en la web/`api/` (sin `uploadableTextures`).

## ADR-Y10 — Compatibilidad con 1.16 y abajo: skins y capas legacy (2026-10-07)

- **Contexto**: el servicio funcionaba en moderno (1.21+) pero en 1.16 y
  abajo las skins y capas no cargaban. Investigación con datos reales:
  spec oficial authlib-injector (`yushijinhun.github.io/authlib-injector`,
  `Yggdrasil-servidor-técnico` + `README` flags), troubleshooting de
  Blessing Skin (whitelist, firmas, CDN) y sistema de skins de Ely.by
  (`/skins`, `/cloaks`, `/textures/{nick}`, `/profile/{nick}`,
  `?name=` para 1.5.2). Causas encontradas en este servicio:
  1) `SKIN_DOMAINS` con `https://` (el spec pide solo-host; nunca matchea);
  2) `GET /` sin `feature.legacy_skin_api` (el injector resolvía legacy en
  local y nuestra ruta de servidor quedaba muerta);
  3) sin capa legacy (`MinecraftCloaks`) ni estilo `?name=` (1.5.2);
  4) `profile/:uuid` ignoraba `?unsigned=` (firmaba siempre, contra spec);
  5) sin `ELYTRA` duplicada de `CAPE` (1.9+ la pide para la elytra);
  6) URLs de texturas atadas al host de la petición (cliente y servidor
  podían verse con hosts distintos y fallar la whitelist);
  7) búsqueda por lotes case-sensitive (la caja varía según versión).
- **Decisión**: normalizar `skinDomains` a solo-host (`env.ts`), corregir
  `wrangler.jsonc` a hosts pelados, publicar flags explícitos en `GET /`
  (`legacy_skin_api:true`, resto en `false`, versión `0.2.0`), respetar
  `?unsigned=`, duplicar `CAPE` como `ELYTRA`, origen canónico
  (`TEXTURES_BASE_URL` o petición), endpoints legacy de capa
  (`/MinecraftCloaks` en raíz y `/skins`, `?name=` en skins/cloaks),
  `/textures/:nombre` en JSON (Ely) + `/profile/:nombre`, y lote
  case-insensitive con fallback `ilike`. Soporte best-effort de `slim`
  (columna futura o sufijo `_slim` en el path).
- **Consecuencias**: 1.7.2+ vía injector (login, sesión, skins, capas y
  elytras) con un solo backend; <1.7.2 sigue fuera de alcance (sin
  Yggdrasil, requiere parche manual como documenta Ely). Requiere
  re-despliegue del Worker; los clientes re-descargan metadatos solos
  (prefetch en el arranque). Sin cambios en `api/` ni `launcher/`.

## ADR-Y11 — Lo que el repo authlib-injector exige al servidor (2026-10-07)

- **Contexto**: la 1.12.2 seguía en Steve tras la 0.2.0. Se clonó
  `yushijinhun/authlib-injector` (`develop`) y se leyó el camino real:
  `AuthlibInjector` (filtros/flags), `URLProcessor` + `DefaultURLRedirector`,
  `YggdrasilClient`/`YggdrasilResponseBuilder`, `YggdrasilKeyTransformUnit`,
  `SkinWhitelistTransformUnit` (+ `SkinWhitelistTest`), `LegacySkinAPIFilter`,
  `QueryProfileFilter`, `PublickeysFilter`, `MC52974Workaround` y
  `MainArgumentsTransformer`. Hallazgos en
  `contexto/yggdrasil-cliente-mc26.4-snapshot-3.md` §§12–14.
- **Decisión**: el servidor ya cumple los tres puntos duros que el injector
  exige (`properties` siempre como arreglo, `?unsigned=false` solo con firma,
  `skinDomains` solo-host en minúsculas); se mantiene
  `feature.legacy_skin_api=true` (con ruta de servidor implementada) y solo se
  pule `GET /skins` y `GET /cloaks` sin `?name=` a `404` (antes `400`).
  Sin cambios de protocolo: el resto del caso 1.12.2 es diagnóstico con datos
  (skin subida, perfil 200, firma, whitelist, log del injector, Java 8/TLS,
  rate-limit), no más código a ciegas.
- **Consecuencias**: el §14 del contexto es el protocolo oficial ante un Steve;
  la 0.2.0 sigue vigente sin bump de versión.

## ADR-Y12 — Dominio `step/`: interruptores y amigos para el juego (2026-10-09)

- **Contexto**: el agent necesita por cuenta (a) saber si Realms/Amigos están
  permitidos y (b) la lista de amigos sin pasar por Microsoft. El juego no tiene
  sesión de Supabase: solo UUID-MC + token Yggdrasil.
- **Decisión**: nuevo router `routes/step.ts` (un dominio = un archivo):
  `GET /step/features?uuid=` lee `profiles.mc_realms_enabled/mc_friends_enabled`
  (columnas nuevas de `api/`, defecto `true`); `GET /step/friends?uuid=&token=`
  valida el token vivo con `findLiveToken` y exige que sea del mismo perfil,
  y sirve `my_friends` + pendientes vía `service_role` (documentado en el código).
  Nada del protocolo Mojang cambia.
- **Consecuencias**: el agent hace gating de sus hooks con estos flags y pinta
  la lista con este grafo. Sin perfil → `204` (el agent lo trata como permitido).

## ADR-Y13 — Amigos y presencia estilo Yggdrasil + reserva de Realms (2026-10-11)

- **Contexto**: el agent en el juego necesita lista de amigos y presencia con
  base URL configurable, auth `Bearer` y errores con forma Mojang. Las
  amistades ya existen en la base compartida (`my_friends` + `friend_requests`
  de `api/`); la presencia en tiempo real exigiría un heartbeat que el agent
  aún no envía.
- **Decisión**: nuevo router `routes/friends.ts` (`GET /friends/list`,
  `GET /friends/presence`) con `Authorization: Bearer <accessToken>` (401 sin
  token, 403 si no está vivo; reutiliza `findLiveToken` + `fetchFriendGraph`,
  sin tablas nuevas y sin strings de marca). Presencia best-effort en
  `fetchFriendsPresence`: `online` = token vivo en `ygg_tokens`, `lastSeen` =
  actividad máxima entre `ygg_tokens.issued_at` y
  `ygg_joins.created_at/verified_at` (`0` si no hay registro). Namespace
  `/realms/*` reservado con stub 501 (`routes/realms.ts`), sin backend.
- **Consecuencias**: el agent consume amigos/presencia sin sesión de Supabase;
  `online` puede tardar en apagarse (el token vive 15 días). La presencia
  exacta queda pendiente de un heartbeat futuro (p. ej.
  `POST /friends/heartbeat` + tabla propia) cuando el agent lo envíe.

## ADR-Y14 — Heartbeat de presencia en tiempo real (2026-10-11)

- **Contexto**: ADR-Y13 dejó la presencia best-effort (`online` = token vivo
  de 15 días) y pendiente un heartbeat futuro. El agent en el juego ya puede
  avisar "sigo online" cada ~60 s; falta dónde guardarlo sin tablas
  caprichosas y cómo lo lee `GET /friends/presence`.
- **Decisión**: `POST /friends/heartbeat` (`{ status, ts? }` → `{ ok: true }`,
  auth `Bearer`, `401` sin token, `403` si no está vivo, `400` cuerpo
  inválido, rate `account` como el resto de `friends/`). El aviso se guarda
  sobre el token usado con dos columnas nuevas en `ygg_tokens`
  (`last_seen_at`, `last_status`, `ALTER … ADD COLUMN IF NOT EXISTS` en
  `db/01_ygg.sql`, mismo patrón idempotente que `verified_at`/`server_ip`
  de ADR-Y08; sin tablas nuevas ni cambios de RLS). `status` es vocabulario
  abierto (se acepta y se guarda en minúsculas; no decide `online`).
  `fetchFriendsPresence` lee el máximo `last_seen_at` entre los tokens vivos
  del amigo: `lastSeen` = máximo entre heartbeat, `issued_at` y joins;
  `online` = actividad reciente (ventana 5 min) o, sin heartbeats del amigo,
  la regla previa (token vivo) para no apagar a clientes que aún no avisan.
  Escritura y lectura best-effort: sin columnas aplicadas (SQL sin re-pegar),
  el heartbeat responde éxito y la presencia degrada al cálculo previo.
- **Consecuencias**: el apagado pasa de días (expiración del token) a minutos
  (ventana de 5 min) para clientes que avisan; los que no avisan siguen como
  antes. Re-pegar `db/01_ygg.sql` (idempotente) para activar el tiempo real.

## Plantilla para el próximo ADR

```md
## ADR-Y0X — Título (AAAA-MM-DD)

- **Contexto**: ...
- **Decisión**: ...
- **Consecuencias**: ...
```
