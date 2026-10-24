# Desarrolladores

> La API pública de Mojang: dominios, endpoints JSON, ejemplos y qué se puede construir con cada uno. Sin autenticación, todo por HTTPS.

## Para quién es esta sección

Para quienes programan launchers, herramientas, bots, espejos o integraciones con Minecraft: acá está mapeado **todo lo público de Mojang** — manifiestos de versiones, binarios, assets, noticias y configuración de servicios — con sus URLs, ejemplos de código y ideas de qué construir.

Si solo querés jugar, esta sección no te hace falta: el launcher ya hace todo esto por vos.

## Reglas de juego

1. **Todo es GET público sin autenticación.** Ningún endpoint de esta sección pide login ni tokens.
2. **Respetá el EULA:** no redistribuyás `client.jar` / `server.jar` ni assets como si fueran tuyos, no vendas el juego ni hagas pasar tu proyecto por oficial.
3. **Verificá con hashes:** cada archivo trae su `sha1` (o `sha256`). Si no coincide, descartalo y re-descargalo.
4. **Cacheá y no abuses:** guardá los manifiestos en local y revalidá cada tanto; son archivos que cambian con cada release, no en cada segundo.
5. **Los hashes de producto cambian:** rutas como `/v1/products/launcher/<hash>/` rotan con cada actualización; primero resolvé el hash actual, nunca lo hardcodees para siempre.

> [!WARNING]
> Bedrock en PC se distribuye por Microsoft Store (sus JSON solo traen metadatos). Ojo: **Dungeons sí se descarga completo por HTTP** desde su manifest, sin Store. Java Edition es 100% descargable.

## Mapa de dominios

| Dominio | Para qué sirve | Documento |
|---|---|---|
| `launchercontent.mojang.com` | Noticias, patch notes, FAQ, promos, eventos | [Launcher Content](./mojang-launchercontent) |
| `piston-meta.mojang.com` | Manifiesto de versiones Java + Dungeons | [Manifiestos y binarios](./mojang-manifiestos) |
| `piston-data.mojang.com` | Binarios `.jar` por SHA1 | [Manifiestos y binarios](./mojang-manifiestos) |
| `launchermeta.mojang.com` | Manifiestos + productos del launcher + Java Runtime | [Manifiestos y binarios](./mojang-manifiestos) |
| `resources.download.minecraft.net` | Assets (sonidos, texturas) por hash | [Assets y librerías](./mojang-assets) |
| `libraries.minecraft.net` | Repo Maven de librerías Java | [Assets y librerías](./mojang-assets) |
| `redstone-launcher.mojang.com` | Launcher unificado (GameCore) | [Redstone y Discovery](./mojang-redstone) |
| `client.discovery.minecraft-services.net` | Config de servicios Bedrock | [Redstone y Discovery](./mojang-redstone) |

## El flujo típico (Java Edition)

```text
version_manifest.json          # ¿Qué versiones existen?
  → version.json (p. ej. 1.21.json)
      → downloads.client.url   # client.jar en piston-data
      → downloads.server.url   # server.jar en piston-data
      → assetIndex.url         # índice de assets
      → libraries[].downloads  # jars en libraries.minecraft.net
```

Con solo ese encadenamiento podés listar versiones, descargar cliente y servidor, verificar hashes y armar el classpath completo. El paso a paso con código está en [Recetas](./mojang-ejemplos).

> [!DEV]
> StepLauncher consume estos mismos endpoints: el modo global descarga versiones siguiendo `version_manifest.json`, los recursos compartidos (`shared/`) salen de `resources.download` + `libraries`, y cada instancia arma su carpeta con lo de `piston-data`.
