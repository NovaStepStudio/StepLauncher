# Manifiestos y binarios

> `piston-meta`, `launchermeta` y `piston-data`: cómo listar versiones, resolver descargas y bajar `client.jar` / `server.jar` verificando SHA1.

## Los tres dominios

| Dominio | Rol | Endpoints clave |
|---|---|---|
| `piston-meta.mojang.com` | Manifiestos de versiones Java + Dungeons | `/mc/game/version_manifest.json`, `/mc/game/version_manifest_v2.json`, `/v1/products/dungeons/<hash>/windows-x64.json` |
| `launchermeta.mojang.com` | Manifiestos + productos del launcher + Java Runtime | `/mc/game/version_manifest.json`, `/v1/products/launcher/<hash>/<plataforma>.json`, `/v1/products/java-runtime/<hash>/all.json` |
| `piston-data.mojang.com` | Binarios por SHA1 | `/v1/objects/<sha1>/<archivo>` |

## Paso 1: el manifiesto de versiones

```bash
curl -s https://piston-meta.mojang.com/mc/game/version_manifest.json | head -c 400
```

```powershell
$m = Invoke-RestMethod https://piston-meta.mojang.com/mc/game/version_manifest.json
$m.latest        # última release y snapshot
$m.versions[0]   # { id, type, url, time, releaseTime }
```

Cada entrada trae `url` al JSON de esa versión. Ese JSON trae:

```json
{
  "downloads": {
    "client": { "sha1": "<sha1>", "size": 123456, "url": "https://piston-data.mojang.com/v1/objects/<sha1>/client.jar" },
    "server": { "sha1": "<sha1>", "size": 123456, "url": "https://piston-data.mojang.com/v1/objects/<sha1>/server.jar" }
  },
  "assetIndex": { "id": "17", "sha1": "<sha1>", "url": "..." },
  "libraries": [ "..." ]
}
```

> [!DEV]
> `launchermeta.mojang.com/mc/game/version_manifest.json` lista lo mismo pero apuntando a `piston-meta` para los JSON de versión: son dos puertas al mismo sistema.

## Paso 2: descargar y verificar binarios

```bash
# Descargar el cliente de una versión (URL sacada de su version.json)
curl -L -o client.jar "https://piston-data.mojang.com/v1/objects/<sha1>/client.jar"

# Verificar SHA1 (debe coincidir con downloads.client.sha1)
sha1sum client.jar
```

```powershell
Invoke-WebRequest "https://piston-data.mojang.com/v1/objects/<sha1>/client.jar" -OutFile client.jar
(Get-FileHash client.jar -Algorithm SHA1).Hash
```

Si el hash no coincide con el del manifiesto, el archivo está corrupto o incompleto: borralo y reintentá. Nunca ejecutes un jar sin verificar.

## Productos del launcher: sí devuelven datos (y binarios)

El producto del launcher vive en **`launchermeta`** (no en `launchercontent`) y el `<hash>` debe ir **completo**: con el hash truncado devuelve 404. URL verificada funcionando:

```text
https://launchermeta.mojang.com/v1/products/launcher/d03cf0cf95cce259fa9ea3ab54b65bd28bb0ae82/windows-x64.json
```

Devuelve un objeto por componente (`jre-x64`, `jre-x86`, `launcher-bootstrap`, `launcher-bootstrap-ado`, `launcher-core`, `launcher-core-ado`, `launcher-core-v2`, `launcher-java`, `launcher-msi-patch`), cada uno con esta forma real:

```json
{
  "launcher-core": [
    {
      "availability": { "group": 957, "progress": 100 },
      "manifest": {
        "sha1": "97607c8f1f99e865075036b85f991228b6b0417b",
        "size": 28892,
        "url": "https://piston-meta.mojang.com/v1/packages/97607c8f1f99e865075036b85f991228b6b0417b/manifest.json"
      },
      "version": { "name": "2.2.2008", "released": "2021-02-23T14:50:39+00:00" }
    }
  ]
}
```

Cada `manifest.url` apunta a `piston-meta.com/v1/packages/<sha>/manifest.json`, que lista el árbol de archivos real con doble descarga por archivo (`lzma` liviano y `raw` completo):

```json
{
  "files": {
    "launcher.dll": {
      "downloads": {
        "lzma": { "sha1": "630b45…", "size": 14420826, "url": "https://piston-data.mojang.com/v1/objects/630b45…/launcher.dll" },
        "raw": { "sha1": "5fd583…", "size": 20496712, "url": "https://piston-data.mojang.com/v1/objects/5fd583…/launcher.dll" }
      },
      "executable": false,
      "type": "file"
    }
  }
}
```

Elegí `lzma` para descargar menos y descomprimir en local, o `raw` para bajar el archivo tal cual. Verificá siempre el SHA1 del formato que elegiste.

> [!WARNING]
> Algunos manifests del launcher incluyen `.zip` protegidos con contraseña. La contraseña conocida por la comunidad es `0E05D20E-74FB-45CD-B90A-DE57A3163D10`, pero **puede cambiar sin aviso y no nos hacemos responsables de sus usos**: sirve solo para fines de investigación e interoperabilidad, respetando el EULA.

El `<hash>` del producto **rota con cada actualización del launcher**: resolvelo cada vez a partir de índices comunitarios o del propio launcher, no lo hardcodees para siempre.

## Java Runtime: con hash vigente

El listado de JRE oficiales sigue el mismo esquema, pero **sin hash no existe**: `…/java-runtime/all.json` a secas devuelve 404. El patrón real es:

```text
https://launchermeta.mojang.com/v1/products/java-runtime/<hash>/all.json
```

Los hashes viejos mueren (el histórico `2ec0cc96…` ya devuelve 404), así que conseguí el hash vigente de la misma forma que el del launcher y tratá este endpoint como rotativo.

## Dungeons: el juego completo por HTTP

Acá estaba lo más roto: Dungeons **sí** se descarga entero por HTTP, sin Store y sin zips con contraseña. El producto también lleva hash (verificado funcionando):

```text
https://piston-meta.mojang.com/v1/products/dungeons/f4c685912beb55eb2d5c9e0713fe1195164bba27/windows-x64.json
```

Devuelve casi lo mismo que el launcher:

```json
{
  "dungeons": [
    {
      "availability": { "group": 169, "progress": 100 },
      "manifest": {
        "sha1": "be87f824e3d0be9ad76131d649d14c2878d39fa7",
        "size": 93769,
        "url": "https://piston-meta.mojang.com/v1/packages/be87f824e3d0be9ad76131d649d14c2878d39fa7/manifest.json"
      },
      "version": { "name": "12688467_cert_bugfixpatch1_2022-11-23", "released": "2022-11-24T04:11:58+00:00" }
    }
  ]
}
```

Y su manifest trae el **árbol completo del juego** (`Dungeons.exe`, `Dungeons/Binaries/Win64/Dungeons-Win64-Shipping.exe`, `Dungeons/Content/Movies/…mp4`, etc.), cada archivo con descargas `lzma`/`raw` desde `piston-data`, igual que el launcher pero sin zips protegidos.

## Qué se puede hacer

- **Listador de versiones:** releases, snapshots y betas con fecha, tipo y URL, sin scrapear la wiki.
- **Downloader con verificación:** bajar `client.jar` / `server.jar` y validar SHA1 + tamaño antes de lanzar.
- **Auto-actualizador de servidores:** vigilar `latest.release` y regenerar el servidor cuando cambia.
- **Resolvedor de Java:** leer `java-runtime/<hash>/all.json` (con hash vigente) y elegir el JRE oficial según la versión.
- **Instalador del launcher o Dungeons:** recorrer producto → componente → manifest → `files[]` y bajar cada archivo (`lzma` o `raw`) verificando SHA1.
- **Espejo de manifiestos:** cachear `version_manifest.json` y servirlo a tus propios clientes.

> [!WARNING]
> No hay índice público en `piston-data`: solo podés descargar SHA1 que ya conozcas (salen de los manifiestos). No intentes "adivinar" hashes por fuerza bruta.
