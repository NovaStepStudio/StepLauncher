# Recetas de código

> De cero a juego con la API pública: última release, descarga verificada, snapshots y assets, en bash, PowerShell y JavaScript.

## Receta 1: última release estable

```bash
# Manifiesto → latest.release → su version.json
LATEST=$(curl -s https://piston-meta.mojang.com/mc/game/version_manifest.json | python3 -c "import json,sys; print(json.load(sys.stdin)['latest']['release'])")
echo "Última release: $LATEST"
curl -s "https://piston-meta.mojang.com/mc/game/version_manifest.json" \
  | python3 -c "import json,sys; vs={v['id']:v['url'] for v in json.load(sys.stdin)['versions']}; print(vs['$LATEST'])"
```

```powershell
$m = Invoke-RestMethod https://piston-meta.mojang.com/mc/game/version_manifest.json
$m.latest.release
($m.versions | Where-Object id -eq $m.latest.release).url
```

```js
// Última release + URL de su version.json
const m = await (await fetch('https://piston-meta.mojang.com/mc/game/version_manifest.json')).json();
const id = m.latest.release;
const url = m.versions.find((v) => v.id === id).url;
console.log(id, url);
```

## Receta 2: descargar client.jar verificando SHA1

```bash
VJSON=$(curl -s "<version.json url>")
URL=$(echo "$VJSON" | python3 -c "import json,sys; print(json.load(sys.stdin)['downloads']['client']['url'])")
SHA=$(echo "$VJSON" | python3 -c "import json,sys; print(json.load(sys.stdin)['downloads']['client']['sha1'])")
curl -L -o client.jar "$URL"
echo "$SHA  client.jar" | sha1sum -c -
```

```powershell
$v = Invoke-RestMethod "<version.json url>"
Invoke-WebRequest $v.downloads.client.url -OutFile client.jar
if ((Get-FileHash client.jar -Algorithm SHA1).Hash.ToLower() -ne $v.downloads.client.sha1) {
  throw "SHA1 no coincide: descarga corrupta"
}
"OK: client.jar verificado"
```

> [!WARNING]
> Verificá **siempre** antes de ejecutar: un jar con SHA distinto va directo a la papelera, nunca a `java -jar`.

## Receta 3: listar snapshots recientes

```js
// Últimos 5 snapshots con fecha de publicación
const m = await (await fetch('https://piston-meta.mojang.com/mc/game/version_manifest.json')).json();
console.table(
  m.versions.filter((v) => v.type === 'snapshot').slice(0, 5)
    .map((v) => ({ id: v.id, fecha: v.releaseTime })),
);
```

## Receta 4: bajar un asset por hash

```bash
# Del assetIndex de tu versión sacás un hash y formás /{2hex}/{hash}
H=0e6d00d4c3f24a4e86eace20e63283a7d409854f
curl -s -o asset.bin "https://resources.download.minecraft.net/${H:0:2}/$H"
echo "$H  asset.bin" | sha1sum -c -
```

## Receta 5: vigilar patch notes nuevas

```js
// Avisá cuando javaPatchNotes.json traiga un contentPath desconocido
const known = new Set(JSON.parse(localStorage.getItem('patchnotes') ?? '[]'));
const notes = await (await fetch('https://launchercontent.mojang.com/javaPatchNotes.json')).json();
const fresh = notes.filter((n) => !known.has(n.contentPath));
if (fresh.length > 0) console.log('Notas nuevas:', fresh.map((n) => n.contentPath));
localStorage.setItem('patchnotes', JSON.stringify(notes.map((n) => n.contentPath)));
```

## Receta 6: recorrer un producto (launcher o Dungeons)

```powershell
# 1. Producto → componentes (ejemplo: launcher Windows x86, hash completo y vigente)
$p = Invoke-RestMethod "https://launchermeta.mojang.com/v1/products/launcher/d03cf0cf95cce259fa9ea3ab54b65bd28bb0ae82/windows-x86.json"
$p.'launcher-core'[0].version          # nombre y fecha
$manifestUrl = $p.'launcher-core'[0].manifest.url

# 2. Manifest → árbol de archivos (cada uno con descargas lzma/raw)
$m = Invoke-RestMethod $manifestUrl
($m.files.PSObject.Properties | Select-Object -First 5).Name

# 3. Descargar un archivo en lzma (pesa menos) y verificar SHA1
$f = $m.files.'launcher.dll'.downloads.lzma
Invoke-WebRequest $f.url -OutFile launcher.dll.lzma
if ((Get-FileHash launcher.dll.lzma -Algorithm SHA1).Hash.ToLower() -ne $f.sha1) {
  throw "SHA1 no coincide: descarga corrupta"
}
```

```bash
# Lo mismo para Dungeons (juego completo, sin zips con contraseña)
curl -s "https://piston-meta.mojang.com/v1/products/dungeons/f4c685912beb55eb2d5c9e0713fe1195164bba27/windows-x64.json" \
  | python3 -c "import json,sys; print(json.load(sys.stdin)['dungeons'][0]['manifest']['url'])"
# Esa URL es el manifest con files[] → cada downloads.lzma/raw apunta a piston-data
```

> [!WARNING]
> Los `.zip` de algunos manifests del launcher vienen protegidos con contraseña (`0E05D20E-74FB-45CD-B90A-DE57A3163D10`, puede cambiar y no nos hacemos responsables de sus usos). Dungeons no tiene zips protegidos.

## Buenas prácticas

- Cacheá `version_manifest.json` (cambia por release, no por segundo) y revalidá con `latest` antes de re-descargarlo entero.
- Poné un `User-Agent` identificable en tus requests: si algo falla, Mojang puede contactarte en vez de bloquearte.
- Descargá en paralelo con límite (4-8 conexiones) y reintentá con backoff ante errores 5xx.
- Nunca redistribuyás jars ni assets: enlazá a los endpoints oficiales o documentá cómo descargarlos, como hace esta sección.
