# Reglas para IAs — StepRuntime/research

Zona de investigación. Objetivo: portear Minecraft Java Edition a Android ARM64 (Android 15+).

## Alcance

- Solo escribir dentro de `StepRuntime/research/`.
- Los repos clonados (`02-pojav-launcher/`, `03-zalith-launcher/`) son **de solo lectura**:
  se leen para entender, no se editan. Si surgiera una mejora para ellos, se reporta, no se aplica.
- No modificar `launcher/`, `website/`, `Yggdrasil-New/`, `.github/` ni la raíz del monorepo.

## Convenciones

- Español en documentación y comentarios.
- Los hallazgos se documentan en Markdown dentro de la carpeta temática correspondiente.
- Citar siempre la fuente (archivo del repo clonado, URL o comando) junto a cada afirmación importante.
- Actualizar los clones solo si el usuario lo pide explícitamente, y nunca con
  `git reset`, `git clean` ni `git checkout .`: pedir instrucciones concretas primero.
