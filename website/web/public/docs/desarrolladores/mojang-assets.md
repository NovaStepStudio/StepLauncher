# Assets y librerías

> `resources.download.minecraft.net` y `libraries.minecraft.net`: sonidos, texturas y dependencias Java, con sus patrones de URL.

## Assets: resources.download.minecraft.net

Guarda cada recurso (sonidos, texturas, idiomas) en la ruta `/{2hex}/{hash-completo}`, donde `2hex` son los dos primeros caracteres del SHA1.

```text
https://resources.download.minecraft.net/0e/0e6d00d4c3f24a4e86eace20e63283a7d409854f
```

### Cómo enumerarlos: assetIndex

No hay listado directo: primero se descarga el `assetIndex` de la versión (sale de su `version.json`, campo `assetIndex.url`) y ese JSON enumera cada objeto con su hash.

```bash
# 1. El version.json dice dónde está el índice (ejemplo 1.20.5)
curl -s <assetIndex.url> -o assets.json

# 2. Cada clave de "objects" trae su hash → se forma la URL /{2hex}/{hash}
```

```powershell
$a = Get-Content assets.json | ConvertFrom-Json
($a.objects.PSObject.Properties | Select-Object -First 3).Name
```

Con cada hash formás `https://resources.download.minecraft.net/<2hex>/<hash>` y descargás directo, sin autenticación.

## Librerías: libraries.minecraft.net

Es un repositorio **Maven** público con todas las dependencias Java del juego. Las rutas siguen coordenadas `grupo/artefacto/versión`:

```text
https://libraries.minecraft.net/net/minecraftforge/forge/1.20.2/forge-1.20.2.jar
```

No hay un JSON que liste todo el repo: las URLs completas salen de cada `version.json`, en `libraries[].downloads.artifact.url` (más `classifiers` para nativos por SO). Si necesitás armar el classpath, leé ese campo y descargá tal cual.

## Qué se puede hacer

- **Pre-descargador de assets:** bajar todo el `assetIndex` de una versión para instalaciones offline o espejos locales.
- **Verificador de integridad:** comparar hashes locales contra el índice y re-descargar solo lo corrupto (es lo que hace el botón Verificar).
- **Constructor de classpath:** resolver `libraries[]` + nativos del SO y armar el `-cp` para lanzar el juego a mano.
- **Espejo Maven parcial:** cachear las librerías de tus versiones objetivo y servirlas en LAN (útil para cibercafés o eventos).
- **Analizador de peso:** sumar `size` de assets + librerías y predecir cuánto va a descargar una versión antes de bajarla.

> [!TIP]
> Los assets se comparten entre versiones cuando el `assetIndex` coincide: guardalos una sola vez indexados por hash (como hace `shared/`) en vez de duplicarlos por versión.
