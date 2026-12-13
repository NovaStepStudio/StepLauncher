---
name: StepLauncher Launcher News
description: Changelog y memoria del launcher en launcher/News (un Markdown por versión). Usar cuando se registra un cambio o se publica una versión del launcher.
---

# StepLauncher — News / changelog del launcher

El changelog vive en `launcher/News/` y es la memoria del proyecto. Solo aplica al
`launcher/`. Un único Markdown por versión; ya no existe `Changelogs/` (el
changelog de usuario y la memoria son el mismo documento).

## Estructura de un cambio

- `#` — título de la versión (lo pinta la barra del lector).
- `##` — **grupo temático** (buscadores, descargas, interfaz…).
- `###` — un cambio o una corrección, **numerado**.
- `####` — apartado del cambio: Qué cambió, Por qué, API afectada,
  Comportamiento anterior/nuevo, Cómo verificar.
- `#####` y `######` — subapartados.

Agrupado por tema, no por orden de trabajo. **Sin tablas**: los datos de la
versión van en `news.json`, nunca en el cuerpo. Todo en español; solo los nombres
de archivo y carpeta en inglés.

## Cómo documentar un cambio nuevo (paso a paso)

1. **Elige la versión en curso**: la de `build/config.yml` → `info.version` y abre
   su Markdown: `launcher/News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`.
2. **Busca el grupo temático** (`##`) correspondiente. Si no existe, créalo donde
   toque por orden de interés para el usuario.
3. **Añade el cambio** como `### N. Título del cambio` con los apartados de
   `####`. Si el grupo ya tiene numeración, **sigue con el siguiente número**;
   no renumeres lo ya escrito.
4. **Si es una corrección**, va en el grupo `## Correcciones` como
   `### Corrección N. Síntoma` con *El bug en cuestión*, *Qué afectaba y qué
   hacía* y *Solución final*.
5. **No toques `news.json` ni `index.json`** salvo que cambie título, fecha, tipo
   o resumen de la versión: eso se hace al publicar.
6. **Al terminar, verifica**:
   `node launcher/News/Templates/Verify-News.js` desde `launcher/`. Si falla,
   corrige lo que diga (tablas, anclas rotas, campos obligatorios) antes de dar
   la tarea por terminada.

## Cómo publicar una versión nueva (paso a paso)

1. `launcher/News/StepLauncher-X.Y.Z/` ← copia de `Templates/StepLauncher-X.Y.Z.md`
   renombrado a `StepLauncher-X.Y.Z.md`, y de `Templates/news.json` a
   `news.json`.
2. Rellena `news.json`: `title`, `body` (máx. 512 caracteres), `type`
   (`major` | `changes` | `improvements` | `bugfix` | `internal`), `date`
   (`AAAA-MM-DD`), `changelog`
   (`News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`) y `banner`
   (`./Banner.png`, opcional).
3. Añade `Banner.png` (1600×900) si quieres que la versión salga como tarjeta.
4. Suma la versión a `launcher/News/index.json` (**la más nueva primero**) con
   `version`, `path`, `title`, `date`, `type`, `changelog` y `banner`; actualiza
   `latest` con la versión nueva. Copia `Templates/index.json` para ver el formato.
5. `node launcher/News/Templates/Verify-News.js` desde `launcher/`: debe decir
   "Noticias verificadas: todo correcto".
6. Comprueba en la app: el modo desarrollo (`bun run dev` en
   `launcher/frontend/`) pinta la etiqueta **dev · News local** y las notas
   salen del Markdown local.

## Plantillas disponibles

- `launcher/News/Templates/StepLauncher-X.Y.Z.md`
- `launcher/News/Templates/news.json`
- `launcher/News/Templates/index.json`

## Reglas duras

- Solo hechos reales: código, logs, comportamiento verificado. Nada hipotético
  ni inventado.
- El trabajo en curso se acumula en el Markdown de la versión en curso: lee el
  MD de esa versión y amplía el grupo temático que corresponda. Nunca crear un
  segundo changelog, ni duplicar el bloque, ni reenumerar lo ya escrito.
- `news.json`/`index.json` no se tocan salvo cambios de título, fecha, tipo o
  resumen de la versión.
- Verificador obligatorio:
  `node launcher/News/Templates/Verify-News.js` desde `launcher/`.

## Definition of Done

1. Solo tocaste archivos dentro de `launcher/News/` (y solo la versión en curso).
2. `node News/Templates/Verify-News.js` dice "Noticias verificadas: todo
   correcto".
3. Sin tablas en el cuerpo, numeración continua del grupo temático, idioma
   español (nombres de carpeta/archivo en inglés).
4. Hechos reales y verificables; si algo no está hecho en el código, **no** va
   en la News.

## Trampas comunes

- Documentar en `News/` cosas de `website/`/`api/`/`yggdrasil/` (solo launcher).
- Inventing o inventar entradas ficticias.
- Fragmentar una tarea en varios MD: una tarea = una entrada, un Markdown por
  versión.