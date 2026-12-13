---
name: StepLauncher Create News
description: Crear una nueva noticia/versión en launcher/News con plantillas, news.json, index.json y verificación. Usar cuando se publique o registre una nueva versión del launcher.
---

# StepLauncher — Crear una noticia nueva (`launcher/News/`)

Esta skill es el procedimiento operativo para **crear/publicar una versión** en el
sistema de noticias del launcher. Solo aplica al launcher; ni website, api ni
yggdrasil generan noticias.

## Antes de empezar

1. Confirmar la versión en curso: `build/config.yml` → `info.version`
   (ej. `2.6.0`).
2. Leer el `README.md` de `launcher/News/` y el Markdown de la versión en curso
   si ya existe.
3. Consultar `launcher/AGENTS.md` §Changelog para las reglas de escritura.

## Crear una nueva versión (paso a paso)

### 1. Crear la carpeta y copiar plantillas

```powershell
cd launcher
# Sustituye X.Y.Z por la versión real
mkdir News/StepLauncher-X.Y.Z
copy News/Templates/StepLauncher-X.Y.Z.md News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md
copy News/Templates/news.json News/StepLauncher-X.Y.Z/news.json
```

### 2. Rellenar `news.json`

Campos obligatorios:

- `title` — título legible de la versión.
- `body` — resumen ≤ 512 caracteres (sin tablas).
- `type` — uno de `major` | `changes` | `improvements` | `bugfix` | `internal`.
- `date` — `AAAA-MM-DD`.
- `changelog` — `News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`.
- `banner` (opcional) — `./Banner.png`.

### 3. Añadir el `Banner.png` (opcional pero recomendado)

- Tamaño recomendado: **1600×900**.
- Guardar en `News/StepLauncher-X.Y.Z/Banner.png`.
- Solo añadirlo si quieres que la versión salga como tarjeta.

### 4. Registrar la versión en `index.json`

Editar `launcher/News/index.json` y añadir la nueva entrada **la más nueva primero**:

```json
{
  "version": "X.Y.Z",
  "path": "StepLauncher-X.Y.Z",
  "title": "…",
  "date": "AAAA-MM-DD",
  "type": "…",
  "changelog": "News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md",
  "banner": "./Banner.png"
}
```

También actualizar el campo `latest` con la versión nueva. Copia
`News/Templates/index.json` para ver el formato exacto.

### 5. Redactar el Markdown

Archivo: `News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`.

Estructura obligatoria:

- `#` — título de la versión.
- `##` — grupo temático (buscadores, descargas, interfaz…).
- `### N. Título del cambio` (numerado y acumulativo).
- `####` — apartados: *Qué cambió*, *Por qué*, *API afectada*,
  *Comportamiento anterior/nuevo*, *Cómo verificar*.
- `#####`/`######` — subapartados si hace falta.

Reglas:
- **Agrupado por tema**, no por orden de trabajo.
- **Sin tablas** en el cuerpo (los datos de versión van en `news.json`).
- **Solo hechos reales**: código, logs, comportamiento verificado. Nada
  hipotético ni inventado.
- Si es una corrección, va en el grupo `## Correcciones` como
  `### Corrección N. Síntoma` con *El bug en cuestión*, *Qué afectaba y qué
  hacía* y *Solución final*.

### 6. Ampliar una versión ya existente (trabajo en curso)

- Antes de escribir, lee el Markdown de la versión en curso.
- Busca el grupo temático (`##`) que corresponde. Si no existe, créalo donde
  toque por orden de interés para el usuario.
- Añade el cambio como `### N. Título del cambio`. Si el grupo ya tiene
  numeración, **sigue con el siguiente número**; no renumeres lo ya escrito.
- No toques `news.json` ni `index.json` salvo que cambie título, fecha, tipo o
  resumen.
- Nunca crear un segundo changelog, ni duplicar el bloque.

### 7. Verificar

```powershell
cd launcher
node News/Templates/Verify-News.js
# Esperado: "Noticias verificadas: todo correcto"
```

Si falla, corrige lo que indique (tablas, anclas rotas, campos obligatorios) antes
de dar la tarea por terminada.

### 8. Cierre (Definition of Done)

1. Solo creaste/editaste archivos dentro de `launcher/News/`.
2. `Verify-News.js` en verde.
3. `index.json` actualizado con la versión nueva **en primera posición** y
   `latest` apuntando a ella.
4. Sin cambios no pedidos en versiones anteriores ni renumeraciones.

### 9. Comprobar en la app (opcional pero recomendado)

Modo desarrollo: `bun run dev` en `launcher/frontend/` debe pintar la etiqueta
**dev · News local** y las notas deben salir del Markdown local.

## Errores frecuentes

- Crear la noticia en `website/`, `api/` o `yggdrasil/`: las noticias son solo
  del launcher.
- Inventar cambios o documentar hipótesis.
- Usar tablas en el cuerpo del Markdown (el validador las rechaza).
- Olvidar actualizar `latest` en `index.json`.
- No correr `Verify-News.js`.

## Skills relacionadas

- `steplauncher-launcher-news` — reglas y estructura del changelog (lectura/guía).
- `steplauncher-quality` — convenciones globales y verificación.