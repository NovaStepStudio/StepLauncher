# Análisis de ZalithLauncher — proveedores de Java ARM64

Repo clonado: [`../03-zalith-launcher/`](../03-zalith-launcher/) — `git clone --depth 1`
de `https://github.com/ZalithLauncher/ZalithLauncher.git`. **Solo lectura**.

> Nota operativa: el checkout se interrumpió por timeout; se terminó con
> `git restore --source=HEAD --worktree -- :/` sobre el clon recién creado.
> No se borró ni modificó contenido del repo.

## 1. Qué es

- ⚠️ **Repositorio archivado el 11 de abril de 2026** (verificado en
  `https://github.com/ZalithLauncher/ZalithLauncher`: "This repository was archived
  by the owner on Apr 11, 2026. It is now read-only"). El sucesor declarado es
  [ZalithLauncher2](https://github.com/ZalithLauncher/ZalithLauncher2). El HEAD
  del clon es `ed8a5c87` (2026-04-12). **Úsalo como referencia de contratos, no
  como fuente viva de artefactos.**
- "Community remake" de PojavLauncher, GPLv3 (`README.md`).
- Añade gestor de archivos integrado, mejor gestión de versiones, más renderers
  con **plugins**, y descarga de mods/modpacks/recursos/mundos/shaders.
- `ZalithLauncher/build.gradle.kts:53,73-74`: `compileSdk 34`, `minSdk 26`,
  **`targetSdk 34`**. Tampoco apunta a Android 15 (API 35).

## 2. Proveedores de Java ARM64 (pregunta principal)

### 2.1 Runtimes internos (`Jre.kt`)

```kotlin
enum class Jre(val jreName: String, val jrePath: String, val summary: Int) {
    JRE_8("Internal-8",  "components/jre-8",  ...),
    JRE_17("Internal-17","components/jre-17", ...),
    JRE_21("Internal-21","components/jre-21", ...),
    JRE_25("Internal-25","components/jre-25", ...)   // ← clave
}
```

Carpeta: `ZalithLauncher/src/main/assets/components/jre-{8,17,21,25}/`.

| Runtime | Archivos | `release` real (`bin-arm64.tar.xz`) |
|---|---|---|
| `Internal-8` | `universal.tar.xz`, `bin-{arm,arm64,x86,x86_64}.tar.xz`, `version` | `JAVA_VERSION="1.8.0_442"`, `OS_ARCH=aarch64` |
| `Internal-17` | igual + `version` | `JAVA_VERSION="17.0.10"`, `OS_ARCH=aarch64` |
| `Internal-21` | igual + `version` | `JAVA_VERSION="21.0.1"`, `OS_ARCH=aarch64` |
| `Internal-25` | `universal`, `bin-{arm,arm64,x86_64}`, `version` | **`JAVA_VERSION="25.0.3"`**, `OS_ARCH=aarch64` |

Detalles:
- `IMPLEMENTOR="N/A"` en 17/21/25 → **no hay proveedor comercial** (ni Azul Zulu,
  ni Temurin, ni GraalVM). Son **builds propios derivados de OpenJDK multiarch**
  (el README acredita `PojavLauncherTeam/openjdk-multiarch-jdk8u`, GPLv2).
- `jre-25/version` contiene el SHA `7ee336e7a645dafdafaacfb5aa1152d5a6bb3078`
  (versión del binpack, no un número de Java).
- `res/values/strings.xml:650`: *"Java 25 environment, Minecraft 26.1+ depends on
  Java 25."* → **Zalith sí cubre el requisito Java 25 que Pojav no cubre**.

### 2.2 Cómo se instalan

`SplashActivity.kt:112-121` recorre `Jre.entries` y crea un `UnpackJreTask` por cada uno.
`UnpackJreTask.kt:17-52`:

1. Lee `<jre>/version` y lo compara con `MultiRTUtils.readInternalRuntimeVersion`.
2. Si cambió, llama
   `MultiRTUtils.installRuntimeNamedBinpack(universal.tar.xz, bin-arm64.tar.xz, name, version)`.
3. Luego `MultiRTUtils.postPrepare(name)`: renombra `libfreetype.so.6` →
   `libfreetype.so` y copia un `libawt_xawt.so` ficticio.
4. Para Java 8 usa además `unpack200` (los `.pack` heredados).

El binpack se divide en **universal** (config, legal, clases) + **binario por
arquitectura** (solo `bin-arm64.tar.xz` para ARM64). El `release` extraído incluye
`lib/server/libjvm.so`, `lib/libjava.so`, `lib/libsleef.so`, `lib/libsyslookup.so`, etc.

### 2.3 Runtimes del usuario (MultiRT)

Además de los internos, `MultiRTUtils.installRuntimeNamed` acepta cualquier tarball
de JRE. La detección lee `JAVA_VERSION` y `OS_ARCH` del archivo `release`
(`MultiRTUtils.java:38,180-190`). `RTRecyclerViewAdapter` marca los internos con
`isProvidedByLauncher` (no borrables) y muestra "arquitectura incompatible" si
`arch` no coincide con la del dispositivo. El valor `auto` elige el runtime con
el `javaVersion` más cercano al que pide el JSON de Minecraft.

### 2.4 Variables de entorno del runtime

`JREUtils.java:298-343` añade `JSP=libjsph17.so`/`libjsph21.so` para Java > 11,
claves de entorno de los loaders (Forge/Fabric), variables del renderer y
`ZALITH_VERSION_CODE`.

## 3. Renderers (contexto)

`renderer/renderers/`: `GL4ESRenderer`, `FreedrenoRenderer`, `PanfrostRenderer`,
`VirGLRenderer`, `VulkanZinkRenderer`; con sistema de plugins
(`plugins/renderer/RendererPluginManager.kt`, `RendererConfig.kt`).
En `jniLibs/arm64-v8a/`: `libgl4es_114.so`, `libEGL_angle.so`,
`libGLESv2_angle.so`, `libOSMesa_*.so`, `libvulkan_freedreno.so`, `libc++_shared.so`,
`libunpack200.so`, `libimgui-javaarm64.so`.

## 4. ⚠️ Comprobación de alineación 16 KB (Android 15+)

Comandos ejecutados sobre el clon (solo lectura):

```sh
tar -xJOf components/jre-25/bin-arm64.tar.xz ./lib/server/libjvm.so > /tmp/o/libjvm.so
readelf -lW /tmp/o/libjvm.so | grep -E 'LOAD|GNU_RELRO'
readelf -lW jniLibs/arm64-v8a/libgl4es_114.so | grep -m1 LOAD
```

Resultado parcial (ver **[`auditoria-android15.md`](auditoria-android15.md)** para el barrido completo de 132 `.so`):

| Biblioteca | Alineación `LOAD` | ¿16 KB? |
|---|---|---|
| `libjvm.so` (JRE 25) | `0x1000` | ❌ |
| `libc++_shared.so` | `0x1000` | ❌ |
| `libgl4es_114.so` | `0x1000` | ❌ |
| `libvulkan_freedreno.so` | `0x1000` | ❌ |

Además, el fin de `GNU_RELRO` de `libjvm.so` es
`0x1174280 + 0xE8D80 = 0x125D000`, que **no es múltiplo de `0x4000`**
(sobra `0x1000`). Aunque en ese caso concreto el RELRO ocupa todo su segmento
`LOAD` (lo que evita el SIGSEGV por esa vía), la alineación de los segmentos ya
es insuficiente: el dispositivo lo ejecutaría en modo backcompat de 16 KB, con
aviso y sin garantía de estabilidad; y Google Play lo rechazaría para updates
desde el 1 de febrero de 2027.

La auditoría completa matiza este análisis inicial: **128 de 132 `.so`** de los
cuatro binpacks `bin-arm64.tar.xz` no cumplen (96 a `0x1000`, 35 a `0x10000`,
1 a `0x4000`); solo 3 de los 14 `.so` de `jniLibs/arm64-v8a/` pasan. Ojo con
`libjvm.so` de JRE 8: tiene `p_align 0x10000`, que engaña un chequeo superficial,
pero su RELRO queda a `0x2000` de un límite de 16 KB y hay datos escribibles
detrás → riesgo real de `SIGSEGV`.

## 5. Conclusiones para StepRuntime

1. **Zalith resuelve el bloqueo que Pojav no resuelve**: JRE **ARM64 Java 25.0.3**
   listo para Minecraft 26.1+. Es la referencia de contrato, pero el repo está
   archivado: antes de depender de artefactos, verificar ZalithLauncher2
   (y Amethyst, sucesor de Pojav).
2. **No resuelve Android 15**: `targetSdk 34` y todos sus `.so` a 4 KB.
   Para el requisito "Android 15 en adelante" hay que **reconstruir los binpacks**
   con NDK r28+ (o `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`)
   y subir `targetSdk` a 35+, además de revisar FGS/edge-to-edge.
3. El patrón **universal + bin-arm64 + `version` + `release`** es exactamente el
   contrato que StepRuntime debería adoptar en C: descargar solo el binpack de la
   arquitectura, verificar SHA, comprobar `JAVA_VERSION` y alineación antes de arrancar.
4. El proveedor real es "OpenJDK multiarch (build propio, IMPLEMENTOR=N/A)", no
   un vendor comercial. Documentar así para no inventar un proveedor inexistente.

## 6. Pendiente

- Comprobar si Amethyst (sucesor de Pojav) ya publica binpacks alineados a 16 KB.
- Verificar si hay un repositorio de build de los JRE de Zalith con el SHA
  `7ee336e7...` (no aparece referenciado en este repo).
