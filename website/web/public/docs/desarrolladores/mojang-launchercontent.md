# Launcher Content

> `launchercontent.mojang.com`: noticias, notas de parche, FAQ y promociones del launcher oficial, todo en JSON público.

## Qué es

Es el CMS público del launcher oficial: JSON con noticias, patch notes de cada edición, preguntas frecuentes, calendarios promocionales y diálogos destacados. Solo **información**, nunca binarios: las imágenes que referencia salen de CDN público.

Base: `https://launchercontent.mojang.com`

## Endpoints

| Ruta | Qué devuelve | Ejemplo |
|---|---|---|
| `/javaPatchNotes.json` | Notas de parche de Java Edition | `https://launchercontent.mojang.com/javaPatchNotes.json` |
| `/v2/javaPatchNotes/{version}.json` | Nota de una versión (formato moderno) | `https://launchercontent.mojang.com/v2/javaPatchNotes/26-3.json` |
| `/bedrockPatchNotes.json` | Notas de parche de Bedrock | `https://launchercontent.mojang.com/bedrockPatchNotes.json` |
| `/dungeonsPatchNotes.json` | Notas de parche de Dungeons | `https://launchercontent.mojang.com/dungeonsPatchNotes.json` |
| `/launcherPatchNotes_v2.json` | Notas del propio launcher | `https://launchercontent.mojang.com/launcherPatchNotes_v2.json` |
| `/news.json` | Noticias del launcher | `https://launchercontent.mojang.com/news.json` |
| `/faq.json` | Preguntas frecuentes oficiales | `https://launchercontent.mojang.com/faq.json` |
| `/accountMigration.json` | Info de migración de cuentas | `https://launchercontent.mojang.com/accountMigration.json` |
| `/promotionalCalendars.json` | Calendario de promociones | `https://launchercontent.mojang.com/promotionalCalendars.json` |
| `/games.json` | Metadatos de productos (Java/Bedrock/Dungeons) | `https://launchercontent.mojang.com/games.json` |
| `/highlightDialogs.json` | Diálogos destacados | `https://launchercontent.mojang.com/highlightDialogs.json` |
| `/voteEvent.json` | Eventos de votación (mob vote) | `https://launchercontent.mojang.com/voteEvent.json` |
| `/customCallouts.json` | Mensajes personalizados | `https://launchercontent.mojang.com/customCallouts.json` |
| `/testing/{archivo}.json` | Variante experimental de cada JSON | `https://launchercontent.mojang.com/testing/javaPatchNotes.json` |
| `/dungeonsDLC/{locale}.json` | DLC de Dungeons por idioma | `https://launchercontent.mojang.com/dungeonsDLC/en-US.json` |

## Familias dinámicas: contentPath

Las notas de parche no traen el texto inline: traen un campo `contentPath` que apunta al JSON hijo con el contenido real.

```json
{ "contentPath": "javaPatchNotes/2jGcniennFj3vCVcWggiFh.json" }
```

Para leerlo, concatenás la base:

```bash
# 1. Traé el índice
curl -s https://launchercontent.mojang.com/javaPatchNotes.json | head -c 600
```

```powershell
# Lo mismo en Windows (PowerShell)
(Invoke-RestMethod https://launchercontent.mojang.com/javaPatchNotes.json)[0].contentPath
```

```text
# 2. Bajá el hijo referenciado
https://launchercontent.mojang.com/javaPatchNotes/2jGcniennFj3vCVcWggiFh.json
```

El patrón es siempre el mismo: índice → `contentPath` (o `image.url`) → recurso hijo.

## Qué se puede hacer

- **Feed de noticias propio:** mostrar las noticias oficiales dentro de tu launcher o web sin scrapear nada.
- **Visor de patch notes:** listar versiones y renderizar sus notas (ideal para una pantalla de "novedades").
- **Detector de releases:** comparar el índice cada X minutos y avisar cuando aparece una nota nueva.
- **FAQ espejo:** reutilizar el FAQ oficial como base de tu ayuda (citando fuente).
- **Calendario de eventos:** leer `voteEvent.json` y `promotionalCalendars.json` para banners temporales.

> [!TIP]
> La rama `/testing/` muestra datos experimentales antes de publicarse: sirve para anticipar cambios, pero nunca la uses como fuente estable porque cambia sin aviso.
