# News

Centro de noticias del launcher y **historial de cambios del proyecto**. Aquí
vive el changelog oficial de cada versión: un único archivo **Markdown** por
versión, escrito para que el usuario entienda qué cambió, y con el detalle
técnico que hace falta para auditarlo.

Reemplaza a la carpeta `launcher/Changelogs/` (su contenido está en el historial
de git y se conserva en la 2.6.0, que es donde vive ahora todo el detalle).

## Estructura

```
News/
├── index.json                 — manifiesto de versiones (latest + content[])
├── README.md                  — este archivo
├── Templates/
│   ├── StepLauncher-X.Y.Z.md   — plantilla del changelog
│   ├── news.json              — plantilla de la ficha de versión
│   ├── index.json             — plantilla del manifiesto
│   └── Verify-News.js          — verificación del sistema
└── StepLauncher-X.Y.Z/
    ├── news.json              — la ficha (título, resumen, tipo, fecha, banner)
    ├── Banner.png             — banner de la versión (1600×900)
    └── StepLauncher-X.Y.Z.md  — el changelog completo
```

**Un Markdown por versión.** No hay HTML, ni CSS propio, ni plantillas de
documento: el changelog se escribe en Markdown y el launcher lo renderiza con
su propio lector.

## `index.json`

El índice es el **manifijo**: dice qué versiones hay y dónde está cada cosa, sin
tener que abrir ningún `news.json`.

```json
{
  "latest": "2.6.0",
  "old": "./v1/Releases/index.json",
  "content": [
    {
      "version": "2.6.0",
      "path": "./StepLauncher-2.6.0/news.json",
      "title": "StepLauncher 2.6.0 — Centro de noticias, buscadores, cuentas y skins",
      "date": "2026-10-20",
      "type": "major",
      "changelog": "./StepLauncher-2.6.0/StepLauncher-2.6.0.md",
      "banner": "./StepLauncher-2.6.0/Banner.png"
    }
  ]
}
```

- Todas las rutas son **relativas a la carpeta `News/`** (la del propio índice).
- `latest` es la versión más reciente; el orden de `content` va de más nueva a
  más antigua.
- `title`, `date` y `type` deben **coincidir con los del `news.json`**: el
  verificador lo comprueba. Son el respaldo: si el `news.json` no se puede
  leer, la versión sigue apareciendo en el centro de noticias.
- `banner` es opcional (igual que en la ficha).
- `old` es opcional: ruta (relativa a `News/`) de un **índice heredado** con las
  versiones anteriores al formato actual. El lector lo sigue y suma sus
  versiones al final de `content`, sin repetir ninguna que ya esté en el
  índice nuevo; sus rutas se resuelven relativas a la carpeta de ese índice
  viejo (p. ej. `v1/Releases/`). Si el índice heredado no se puede leer, se
  queda solo el índice nuevo y nada se rompe.

## `news.json`

```json
{
  "title":    "StepLauncher 2.6.0 — Centro de noticias, buscadores, cuentas y skins",
  "body":     "Resumen de 2 a 4 líneas (máx. 512 caracteres).",
  "type":     "major | changes | improvements | bugfix | internal",
  "date":     "AAAA-MM-DD",
  "changelog": "News/StepLauncher-2.6.0/StepLauncher-2.6.0.md",
  "banner":   "./Banner.png"
}
```

- `banner` es **opcional**: sin él la versión sale como fila de lista; con él
  sale como tarjeta (héroe o rejilla) y el lector lo muestra al abrir las notas.
- `changelog` apunta al **Markdown** de la versión. La ruta es relativa a la
  carpeta `News/`; el prefijo `News/` es opcional (el lector lo normaliza).
- Sin `banner` o sin `changelog` la versión sigue apareciendo igual de válida.

## Reglas del changelog

- **Sin tablas.** Los datos de la versión (fecha, tipo, estado) viven en el
  `news.json`, no en el cuerpo del documento. El changelog se lee en pantalla:
  una tabla de metadatos no aporta nada y rompe el diseño.
- **Jerarquía de encabezados**:
  - `#` — el título de la versión (lo pinta la barra del lector).
  - `##` — un **grupo temático** (buscadores, descargas, interfaz…).
  - `###` — un cambio o una corrección, numerado.
  - `####` — la sección del cambio (Qué cambió, Por qué, API afectada…).
  - `#####` y `######` — subapartados.
- **Agrupado por tema**, no por orden de trabajo: quien lee busca la
  funcionalidad que le aparece en la app, no el commit que la trajo.
- Cada cambio lleva su detalle: qué cambió, por qué, qué API toca, cómo se
  verifica. Cada corrección lleva su causa raíz.
- Todo en español y en UTF-8 sin BOM; solo los nombres de archivo en inglés.
- El primer párrafo es el **resumen** de la versión; el último apartado es
  **Notas para el usuario** (migraciones, actualizador, qué hacer si algo falla).
  Sin instrucciones de compilación: eso no lo lee el usuario.

## Lectura desde la app

`News/` va **embebida en el binario** (`//go:embed all:News` en `main.go`) y se
lee por dos bindings del `SystemService`:

- `ReadLocalNewsText(rel)` — `index.json`, `news.json` y los Markdown.
- `ReadLocalNewsImage(rel)` — los banners, como data URI.

En el navegador de desarrollo (`bun run dev`) la sirve vite en `/news-local/`, y
si no hay copia local se cae al bucket de Supabase.

## Utilidades (`Templates/Verify-News.js`)

`node News/Templates/Verify-News.js` comprueba que:

- `index.json` apunte a archivos que existen y que `latest` esté en la lista;
- cada `news.json` tenga los campos obligatorios, el `body` no pase de 512
  caracteres y la fecha sea `AAAA-MM-DD`;
- el changelog exista, empiece por su título y **no tenga tablas**;
- los enlaces internos (`#ancla`) apunten a un encabezado real;
- no quede ningún HTML ni CSS suelto en la carpeta.

## Al añadir un cambio (versión en curso)

1. Abre el Markdown de la versión en curso
   (`StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`).
2. Busca el grupo temático (`##`) que corresponde y **amplíalo**: no crees un
   segundo changelog ni renumeres lo que ya está escrito.
3. Añade el cambio como `### N. Título` con los apartados `####` (Qué cambió,
   Por qué, API afectada, Comportamiento anterior/nuevo, Cómo verificar). Si es
   una corrección, va en `## Correcciones` como `### Corrección N. Síntoma`.
4. `node Templates/Verify-News.js`: debe salir "Noticias verificadas: todo
   correcto" (comprueba que no haya tablas, que las anclas internas apunten a
   un encabezado real y que los datos del índice coincidan con los de la ficha).

## Al publicar una versión nueva

1. Copia `Templates/StepLauncher-X.Y.Z.md` a
   `StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md` y `Templates/news.json` a
   `StepLauncher-X.Y.Z/news.json`.
2. Rellena el `news.json` (ver arriba) y pon el `Banner.png` (1600×900) si
   quieres que la versión salga como tarjeta.
3. Copia `Templates/index.json`, pega la entrada de la versión nueva **la
   primera** de `content` y actualiza `latest`.
4. `node Templates/Verify-News.js` desde `launcher/`: todo correcto.
5. En el navegador de desarrollo (`bun run dev` en `launcher/frontend/`) la
   etiqueta **dev · News local** avisa de que las notas salen de esta carpeta.

## Pendiente

- La 2.6.0 sigue en desarrollo: su `news.json` marca la versión como tal hasta
  que se publique.
