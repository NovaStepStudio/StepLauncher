---
name: StepLauncher Report Issue
description: Reportar problemas, bugs o errores de StepLauncher (launcher/web/api/ygg) recopilando diagnósticos y abriendo un issue en GitHub. Usar cuando el usuario pida reportar un fallo.
---

# StepLauncher — Reportar un problema / bug / error

Esta skill guía el proceso para **reportar un problema** del proyecto en GitHub de
forma útil y reproducible. Puedes combinarla con la skill `report` del harness,
que ya recopila diagnósticos estándar; aquí se añaden las reglas específicas del
monorepo.

## Antes de reportar (triage rápido)

1. **Clasificar el área afectada** usando el routing de `steplauncher-overview`:
   - Launcher (app de escritorio): `launcher/`.
   - Web: `website/`.
   - API: `api/`.
   - Yggdrasil: `yggdrasil/`.
   - CI/docs: `.github/` o raíz.
2. Verificar si el problema reproduce con la **última versión/beta** o solo en dev.
3. Buscar issues abiertos para evitar duplicados (usar `gh issue list` o la web).
4. Reunir **mínimo**:
   - Versión del launcher (de `build/config.yml` o la app).
   - SO y arquitectura.
   - Pasos de reproducción claros.
   - Comportamiento esperado vs. actual.
   - Capturas / logs / stack traces (sin secretos).

## Plantilla de issue del proyecto

El repo usa `.github/ISSUE_TEMPLATE/bug_report.yml` (en español). Campos
obligatorios a completar:

- **Descripcion**: claro y conciso.
- **Pasos para reproducir**: numerados, verificables (1., 2., 3., 4.).
- **Comportamiento esperado**: qué debería ocurrir.
- **Capturas** (si aplica).
- **Sistema operativo**: Linux/Windows/macOS.
- **Version del launcher**: ej. `v2.5.0-beta`.
- **Plataformas afectadas**: checkboxes.
- **Contexto adicional**: logs (sin tokens ni URLs privadas), config relevante.

También existe `feature_request.yml` para funcionalidades nuevas (en ese caso no
usar la etiqueta de bug).

## Diagnósticos por subproyecto

- **Launcher**: logs en `~/.local/share/opencode/log/opencode.log` o los logs del
  launcher. No incluyas tokens ni `launcher_config.json` con datos personales.
- **Website**: consola del navegador, pestaña Network, errores de Vite/build.
- **API/Yggdrasil**: `wrangler dev` output, `requestId` del error, código HTTP,
  respuesta genérica (sin stack/SQL/secretos). No pegues `service_role` ni
  `YGG_SIGN_PRIVATE_KEY`.
- Siempre redactar datos sensibles antes de publicar.

## Abrir el issue con GitHub CLI (opcional pero recomendado)

```powershell
# Ejemplo genérico; ajusta título, etiquetas y cuerpo
gh issue create --repo NovaStepStudio/StepLauncher `
  --title "[Bug] Descripcion corta" `
  --label "type:unconfirmed-bug" `
  --body-file .github/ISSUE_TEMPLATE/bug_report.yml
```

Si prefieres la web, usa la plantilla `Bug Report (Español)`.

## Crear un reporte estructurado (AI-friendly)

Si vas a redactar el reporte automáticamente, estructura así:

```markdown
## Descripcion
...

## Pasos para reproducir
1. ...
2. ...

## Comportamiento esperado
...

## Comportamiento actual
...

## Entorno
- Launcher: vX.Y.Z
- SO: Windows 11 / etc.
- Área: launcher | website | api | yggdrasil | ci

## Evidencia
- logs (redactados)
- capturas
```

## Buenas prácticas

- Un issue = un problema. No mezcles varias incidencias.
- Sé específico: "el botón X no responde" > "no funciona".
- Incluye `requestId` cuando venga de API/Yggdrasil.
- No publiques secretos, tokens, URLs privadas ni contenido de `launcher_config.json`
  sin redactar.
- Si falta información para reproducir, pide al usuario antes de publicar.

## Skills relacionadas

- `report` — skill del harness para recopilar diagnósticos estándar.
- `steplauncher-overview` — decidir qué subproyecto toca el problema.
- `steplauncher-quality` — convenciones y verificación.