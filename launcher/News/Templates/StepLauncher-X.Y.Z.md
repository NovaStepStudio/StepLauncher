# StepLauncher X.Y.Z — <tipo de actualización>

> Plantilla del changelog de una versión del centro de noticias.
> Copia este archivo a `News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md` y
> acompáñalo de su `news.json` (plantilla en `Templates/news.json`).

## Resumen

Dos a cuatro líneas: qué trae la versión y por qué actualizar. Sin tablas: los
datos de la versión (fecha, tipo, estado) viven en el `news.json`, no aquí.

## Contenido de esta versión

- [Primer grupo temático](#primer-grupo-temático)
- [Segundo grupo temático](#segundo-grupo-temático)

## Primer grupo temático

Agrupado por tema, no por orden de trabajo: el lector busca la.feature que le
aparece en la app, no el commit que la trajo.

### 1. Título del cambio, en una línea

#### Qué cambió

- Qué se toca (archivos, componentes, endpoints) y qué hace ahora.
- Si el cambio tiene varias partes, se listan aquí como viñetas.

#### Por qué

- El motivo: qué problema resuelve o qué mejora.

#### API afectada

- Bindings, modelos, claves de configuración o eventos que cambian.
- Si no hay ninguno: "Sin cambios de bindings".

#### Comportamiento anterior/nuevo

- **Antes**: qué había antes.
- **Ahora**: qué hay después.

### 2. Otro cambio del mismo grupo

Mismo esqueleto que el anterior.

## Segundo grupo temático

### 3. Cambio de otro grupo

#### Qué cambió

- ...

## Correcciones

### Corrección 1. Síntoma en una línea

#### El bug en cuestión

- Qué pasaba y dónde se notaba.

#### Qué afectaba y qué hacía

- A qué parte del launcher rompía y qué se veía en pantalla.

#### Solución final

- Cómo se resolvió y por qué esa solución funciona.

## Notas para el usuario

- Migraciones, cambios de UUID, el actualizador y qué hacer si algo falla.
- Sin instrucciones de compilación: esto lo lee el usuario final.
