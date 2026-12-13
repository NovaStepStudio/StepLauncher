# Auditoría técnica de preparación para Android 15+ (API 35) en los clones Pojav y Zalith

**Fecha:** 2026-11-29.
**Alcance:** solo inspección estática. Repos clonados en `../02-pojav-launcher/` y
`../03-zalith-launcher/` (**solo lectura**; no se editó, borró ni reseteó nada).
Artefactos extraídos a `/tmp/opencode/android15-audit/` únicamente para leerlos.
Requisito de StepRuntime: **Android 15 (API 35) en adelante**, ARM64.

**Herramientas usadas:** `grep`, `readelf` (GNU), `objdump`, `tar`, y como contraste
`llvm-readelf` del NDK instalado. Referencia normativa:
[developer.android.com/guide/practices/page-sizes](https://developer.android.com/guide/practices/page-sizes)
(y el resumen local `../04-dificultades-android/android-15.md`).

> Límite del entorno: no se intentó ningún build completo ni arranque en dispositivo.
> `adb devices` devolvió `List of devices attached` (vacío), es decir, **no hay
> dispositivo/emulador 16 KB conectado**. Sí existen `build-tools/34.0.0`,
> `build-tools/35.0.0` (con `zipalign`) y NDK `26.3.11579264`, pero no se usaron
> para compilar, solo `llvm-readelf` como doble comprobación de un resultado.

---

## 1. compileSdk / minSdk / targetSdk frente a API 35

### 1.1 PojavLauncher

Comando y salida real:

```sh
$ grep -nE 'compileSdk|minSdkVersion|targetSdkVersion' \
    ../02-pojav-launcher/app_pojavlauncher/build.gradle
93:    compileSdk = 34
116:        minSdkVersion 21
117:        targetSdkVersion 34
```

Contexto (`app_pojavlauncher/build.gradle:90-122`):

```groovy
android {
    namespace 'net.kdt.pojavlaunch'

    compileSdk = 34
    ...
    defaultConfig {
        applicationId "net.kdt.pojavlaunch"
        minSdkVersion 21
        targetSdkVersion 34
```

Otros datos de build del mismo archivo:

```sh
$ grep -nE 'ndkVersion|buildToolsVersion|useLegacyPackaging|AGP|com.android' ...
build.gradle:3:     id 'com.android.application' version '8.7.2' apply false   # raíz del repo
app_pojavlauncher/build.gradle:161:    ndkVersion = "25.2.9519653"
app_pojavlauncher/build.gradle:182:            useLegacyPackaging = true
app_pojavlauncher/build.gradle:192:    buildToolsVersion = '34.0.0'
```

### 1.2 ZalithLauncher

```sh
$ grep -nE 'compileSdk|minSdk|targetSdk' \
    ../03-zalith-launcher/ZalithLauncher/build.gradle.kts
53:    compileSdk = 34
73:        minSdk = 26
74:        targetSdk = 34
```

Contexto (`ZalithLauncher/build.gradle.kts:51-79`):

```kotlin
android {
    namespace = nameId
    compileSdk = 34
    ...
    defaultConfig {
        applicationId = nameId
        minSdk = 26
        targetSdk = 34
```

Otros datos:

```sh
$ grep -nE 'ndkVersion|buildToolsVersion|useLegacyPackaging|com.android.tools.build' ...
build.gradle.kts:9:  classpath("com.android.tools.build:gradle:8.2.2")   # AGP 8.2.2 (raíz)
ZalithLauncher/build.gradle.kts:161:    ndkVersion = "25.2.9519653"
ZalithLauncher/build.gradle.kts:176:            useLegacyPackaging = true
ZalithLauncher/build.gradle.kts:187:    buildToolsVersion = "34.0.0"
```

### 1.3 Tabla y significado frente a API 35

| Proyecto | compileSdk | minSdk | targetSdk | AGP | NDK | ¿Cumple "Android 15+"? |
|---|---|---|---|---|---|---|
| Pojav | 34 (`:93`) | 21 (`:116`) | **34** (`:117`) | 8.7.2 | 25.2.9519653 | ❌ targetSdk < 35 |
| Zalith | 34 (`:53`) | 26 (`:73`) | **34** (`:74`) | 8.2.2 | 25.2.9519653 | ❌ targetSdk < 35 |

Implicaciones concretas:

1. **Ninguno de los dos targetea API 35.** El propio requisito del usuario ("Android 15
   en adelante") exige `targetSdk >= 35`. Con `targetSdk 34` no se activan los
   comportamientos de Android 15 (edge-to-edge, restricciones de FGS, non-SDK,
   TLS 1.0/1.1 bloqueado, cambios OpenJDK) y Google Play no aplica el nuevo
   requisito de compatibilidad, pero el launcher tampoco declara soporte.
2. **`compileSdk 34` impide compilar contra las APIs 35**; hay que subirlo a 35+.
3. **`minSdk` no es el problema**: 21 (Pojav) y 26 (Zalith) son inferiores a 35 y
   eso es correcto. No debe subirse `minSdk` a 35: Android 15 es el *target*, no el
   mínimo. Nota aparte: Android 15+ exige **64 bits** para los `.so` nuevos;
   Pojav arrastra soporte de 32 bits (`minSdk 21`), Zalith ya es más moderno.
4. **AGP**: Pojav (8.7.2) ya supera el mínimo 8.5.1 para librerías sin comprimir y
   alineación ZIP 16 KB; **Zalith (8.2.2) no**. Ambos además fijan
   `useLegacyPackaging = true`, que es justamente el *fallback* que la doc oficial
   recomienda **solo cuando no se puede subir a AGP 8.5.1**. Con AGP moderno hay que
   quitarlo y publicar `.so` sin comprimir y con alineación `PAGE_ALIGNMENT_16K`.
5. **NDK 25.2.9519653** es r25: muy por debajo de r28, por lo que **no alinea a
   16 KB por defecto** y necesita los flags `-z max-page-size/common-page-size`.

---

## 2. Inventario y alineación ELF de todos los `.so` ARM64 de Zalith

### 2.1 `ZalithLauncher/src/main/jniLibs/arm64-v8a/` (14 `.so`)

Salida real:

```sh
$ ls -1 ZalithLauncher/src/main/jniLibs/arm64-v8a/
libc++_shared.so
libEGL_angle.so
libgl4es_114.so
libGLESv2_angle.so
libimgui-javaarm64.so
libjnidispatch.so
libOSMesa_2121.so
libOSMesa_2300d.so
libOSMesa_8.so
libshaderconv.so
libunpack200.so
libvirgl_test_server.so
libVkLayer_khronos_timeline_semaphore.so
libvulkan_freedreno.so
```

Salida de `readelf -lW ... | grep -E 'LOAD|GNU_RELRO'` (extraídos a
`/tmp/opencode/android15-audit/jniLibs/`):

```text
===== libc++_shared.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x0ee630 0x0ee630 R E 0x1000
  LOAD           0x0ee630 0x00000000000ef630 0x00000000000ef630 0x008b60 0x008b60 RW  0x1000
  LOAD           0x0f7190 0x00000000000f9190 0x00000000000f9190 0x000130 0x007a20 RW  0x1000
  GNU_RELRO      0x0ee630 0x00000000000ef630 0x00000000000ef630 0x008b60 0x0099d0 R   0x1
===== libEGL_angle.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x04a0a0 0x04a0a0 R E 0x4000
  LOAD           0x04a0a0 0x000000000004e0a0 0x000000000004e0a0 0x001228 0x001f60 RW  0x4000
  LOAD           0x04b2c8 0x00000000000532c8 0x00000000000532c8 0x0000a0 0x002660 RW  0x4000
  GNU_RELRO      0x04a0a0 0x000000000004e0a0 0x000000000004e0a0 0x001228 0x001f60 R   0x1
===== libgl4es_114.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x2722d0 0x2722d0 R E 0x1000
  LOAD           0x2722d0 0x00000000002732d0 0x00000000002732d0 0x013d28 0x013d30 RW  0x1000
  LOAD           0x285ff8 0x0000000000287ff8 0x0000000000287ff8 0x0004b0 0x00cb98 RW  0x1000
  GNU_RELRO      0x2722d0 0x00000000002732d0 0x00000000002732d0 0x013d28 0x013d30 R   0x1
===== libGLESv2_angle.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x505990 0x505990 R E 0x4000
  LOAD           0x505990 0x0000000000509990 0x0000000000509990 0x022ee8 0x023670 RW  0x4000
  LOAD           0x528878 0x0000000000530878 0x0000000000530878 0x026cc8 0x02b630 RW  0x4000
  GNU_RELRO      0x505990 0x0000000000509990 0x0000000000509990 0x022ee8 0x023670 R   0x1
===== libimgui-javaarm64.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x4acf40 0x4acf40 R E 0x4000
  LOAD           0x4acf40 0x00000000004b0f40 0x00000000004b0f40 0x011230 0x0120c0 RW  0x4000
  LOAD           0x4be170 0x00000000004c6170 0x00000000004c6170 0x006b10 0x838200 RW  0x4000
  GNU_RELRO      0x4acf40 0x00000000004b0f40 0x00000000004b0f40 0x011230 0x0120c0 R   0x1
===== libjnidispatch.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x025338 0x025338 R E 0x10000
  LOAD           0x025ba0 0x0000000000035ba0 0x0000000000035ba0 0x0006a4 0x000ee0 RW  0x10000
  GNU_RELRO      0x025ba0 0x0000000000035ba0 0x0000000000035ba0 0x000460 0x000460 R   0x1
===== libOSMesa_2121.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x46fca0 0x46fca0 R   0x1000
  LOAD           0x46fca0 0x0000000000470ca0 0x0000000000470ca0 0xb6f7d0 0xb6f7d0 R E 0x1000
  LOAD           0xfdf470 0x0000000000fe1470 0x0000000000fe1470 0x0fe590 0x0feb90 RW  0x1000
  LOAD           0x10dda00 0x00000000010e0a00 0x00000000010e0a00 0x12ef00 0x1c6730 RW  0x1000
  GNU_RELRO      0xfdf470 0x0000000000fe1470 0x0000000000fe1470 0x0fe590 0x0feb90 R   0x1
===== libOSMesa_2300d.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x5bd2a4 0x5bd2a4 R   0x1000
  LOAD           0x5bd2b0 0x00000000005be2b0 0x00000000005be2b0 0x8c7910 0x8c7910 R E 0x1000
  LOAD           0xe84bc0 0x0000000000e86bc0 0x0000000000e86bc0 0x07b770 0x07b770 RW  0x1000
  LOAD           0xf00330 0x0000000000f03330 0x0000000000f03330 0x008288 0x03e960 RW  0x1000
  GNU_RELRO      0xe84bc0 0x0000000000e86bc0 0x0000000000e86bc0 0x07b770 0x07c440 R   0x1
===== libOSMesa_8.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x51c744 0x51c744 R   0x1000
  LOAD           0x51c750 0x000000000051d750 0x000000000051d750 0x8cb9c0 0x8cb9c0 R E 0x1000
  LOAD           0xde8110 0x0000000000dea110 0x0000000000dea110 0x091e80 0x091e80 RW  0x1000
  LOAD           0xe79f90 0x0000000000e7cf90 0x0000000000e7cf90 0x009ce8 0x0405e0 RW  0x1000
  GNU_RELRO      0xde8110 0x0000000000dea110 0x0000000000dea110 0x091e80 0x091ef0 R   0x1
===== libshaderconv.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x16ba80 0x16ba80 R E 0x1000
  LOAD           0x16ba80 0x000000000016ca80 0x000000000016ca80 0x011f08 0x011f08 RW  0x1000
  LOAD           0x17d988 0x000000000017f988 0x000000000017f988 0x000038 0x003d69 RW  0x1000
  GNU_RELRO      0x16ba80 0x000000000016ca80 0x000000000016ca80 0x011f08 0x012580 R   0x1
===== libunpack200.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x025a00 0x025a00 R E 0x10000
  LOAD           0x025b40 0x0000000000035b40 0x0000000000035b40 0x001fc0 0x0023f0 RW  0x10000
  GNU_RELRO      0x025b40 0x0000000000035b40 0x0000000000035b40 0x0014c0 0x0014c0 R   0x1
===== libvirgl_test_server.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x0997fc 0x0997fc R   0x1000
  LOAD           0x09a000 0x000000000009a000 0x000000000009a000 0x0a70a0 0x0a70a0 R E 0x1000
  LOAD           0x142000 0x0000000000142000 0x0000000000142000 0x00ff88 0x00ff88 RW  0x1000
  LOAD           0x152000 0x0000000000152000 0x0000000000152000 0x008558 0x00cd58 RW  0x1000
  GNU_RELRO      0x142000 0x0000000000142000 0x0000000000142000 0x00ff88 0x010000 R   0x1
===== libVkLayer_khronos_timeline_semaphore.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x0314c0 0x0314c0 R E 0x1000
  LOAD           0x0314c0 0x00000000000324c0 0x00000000000324c0 0x002a48 0x002a48 RW  0x1000
  LOAD           0x033f08 0x0000000000035f08 0x0000000000035f08 0x000058 0x000b49 RW  0x1000
  GNU_RELRO      0x0314c0 0x00000000000324c0 0x00000000000324c0 0x002a48 0x002b40 R   0x1
===== libvulkan_freedreno.so =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x54f34c 0x54f34c R   0x1000
  LOAD           0x54f350 0x0000000000550350 0x0000000000550350 0x33c890 0x33c890 R E 0x1000
  LOAD           0x88bbe0 0x000000000088dbe0 0x000000000088dbe0 0x06c588 0x06d420 RW  0x1000
  LOAD           0x8f8168 0x00000000008fb168 0x00000000008fb168 0x001be4 0x004ee0 RW  0x1000
  GNU_RELRO      0x88bbe0 0x000000000088dbe0 0x000000000088dbe0 0x06c588 0x06d420 R   0x1
```

### 2.2 JRE incluidos: `components/jre-{8,17,21,25}/bin-arm64.tar.xz`

Metadatos reales de los binpacks:

```sh
$ for v in 8 17 21 25; do echo "=== jre-$v ==="; \
    tar -xJOf jre-$v/bin-arm64.tar.xz ./release | grep -E 'JAVA_VERSION|OS_ARCH|IMPLEMENTOR'; done
=== jre-8 ===
JAVA_VERSION="1.8.0_442"
OS_ARCH="aarch64"
=== jre-17 ===
IMPLEMENTOR="N/A"
JAVA_VERSION="17.0.10"
JAVA_VERSION_DATE="2024-01-16"
OS_ARCH="aarch64"
=== jre-21 ===
IMPLEMENTOR="N/A"
JAVA_VERSION="21.0.1"
JAVA_VERSION_DATE="2023-10-17"
OS_ARCH="aarch64"
=== jre-25 ===
IMPLEMENTOR="N/A"
JAVA_VERSION="25.0.3"
JAVA_VERSION_DATE="2026-04-21"
OS_ARCH="aarch64"
```

Inventario completo de `.so` por binpack (comando
`tar -tJf jre-$v/bin-arm64.tar.xz | grep -E '\.so$'`):

| JRE | `.so` | Rutas |
|---|---|---|
| 8 (1.8.0_442) | **35** | `lib/aarch64/`: `libjli.so`, `libawt_headless.so`, `libawt.so`, `libawt_xawt.so`, `libdt_socket.so`, `libfontmanager.so`, `libfreetype.so`, `libhprof.so`, `libinstrument.so`, `libj2gss.so`, `libj2pcsc.so`, `libj2pkcs11.so`, `libjaas_unix.so`, `libjava_crw_demo.so`, `libjava.so`, `libjawt.so`, `libjdwp.so`, `libjpeg.so`, `libjsdt.so`, `libjsig.so`, `libjsound.so`, `liblcms.so`, `libmanagement.so`, `libmlib_image.so`, `libnet.so`, `libnio.so`, `libnpt.so`, `libsctp.so`, `libsunec.so`, `libtinyiconv.so`, `libunpack.so`, `libverify.so`, `libzip.so`; más `lib/aarch64/jli/libjli.so` y `lib/aarch64/server/{libjvm.so,libjsig.so}` |
| 17 (17.0.10) | **31** | `lib/`: `libawt_headless.so`, `libawt.so`, `libdt_socket.so`, `libextnet.so`, `libfontmanager.so`, `libfreetype.so`, `libinstrument.so`, `libj2gss.so`, `libj2pkcs11.so`, `libjaas.so`, `libjavajpeg.so`, `libjava.so`, `libjawt.so`, `libjdwp.so`, `libjimage.so`, `libjli.so`, `libjsig.so`, `liblcms.so`, `libmanagement_agent.so`, `libmanagement_ext.so`, `libmanagement.so`, `libmlib_image.so`, `libnet.so`, `libnio.so`, `libprefs.so`, `librmi.so`, `libsctp.so`, `libverify.so`, `libzip.so`; más `lib/server/{libjvm.so,libjsig.so}` |
| 21 (21.0.1) | **32** | los mismos 31 de 17, sustituyendo `librmi.so` por `libsyslookup.so` (incluye `lib/server/libjvm.so`) |
| 25 (25.0.3) | **34** | los mismos 32 de 21, más `libawt_xawt.so` y `libsleef.so` (incluye `lib/server/libjvm.so`) |

Extracción e inspección de los cuatro `libjvm.so`:

```sh
$ tar -xJOf jre-8/bin-arm64.tar.xz  ./lib/aarch64/server/libjvm.so > /tmp/opencode/android15-audit/jre8/libjvm.so
$ tar -xJOf jre-17/bin-arm64.tar.xz ./lib/server/libjvm.so         > /tmp/opencode/android15-audit/jre17/libjvm.so
$ tar -xJOf jre-21/bin-arm64.tar.xz ./lib/server/libjvm.so         > /tmp/opencode/android15-audit/jre21/libjvm.so
$ tar -xJOf jre-25/bin-arm64.tar.xz ./lib/server/libjvm.so         > /tmp/opencode/android15-audit/jre25/libjvm.so
$ ls -l /tmp/opencode/android15-audit/jre*/libjvm.so
-rw-r--r-- 1 stepnicka stepnicka 15295472 nov 29 15:04 .../jre17/libjvm.so
-rw-r--r-- 1 stepnicka stepnicka 23032808 nov 29 15:04 .../jre21/libjvm.so
-rw-r--r-- 1 stepnicka stepnicka 19350128 nov 29 15:04 .../jre25/libjvm.so
-rw-r--r-- 1 stepnicka stepnicka 12190384 nov 29 15:04 .../jre8/libjvm.so
```

Salida real de `readelf -lW ... | grep -E 'LOAD|GNU_RELRO'`:

```text
===== libjvm.so (JRE 8) =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0xae6eb0 0xae6eb0 R E 0x10000
  LOAD           0xae7c90 0x0000000000af7c90 0x0000000000af7c90 0x0b7fa0 0x12e7f0 RW  0x10000
  GNU_RELRO      0xae7c90 0x0000000000af7c90 0x0000000000af7c90 0x08e370 0x08e370 R   0x1
===== libjvm.so (JRE 17) =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0xd9dcb0 0xd9dcb0 R E 0x1000
  LOAD           0xd9e688 0x0000000000d9f688 0x0000000000d9f688 0x0f75d8 0x175d08 RW  0x1000
  GNU_RELRO      0xd9e688 0x0000000000d9f688 0x0000000000d9f688 0x0db978 0x0db978 R   0x1
===== libjvm.so (JRE 21) =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x552b2c 0x552b2c R   0x1000
  LOAD           0x552b40 0x0000000000553b40 0x0000000000553b40 0xaaba40 0xaaba40 R E 0x1000
  LOAD           0xffe580 0x0000000001000580 0x0000000001000580 0x0e7578 0x0e7578 RW  0x1000
  LOAD           0x10e6000 0x00000000010e9000 0x00000000010e9000 0x01d968 0x0a0798 RW  0x1000
  GNU_RELRO      0xffe580 0x0000000001000580 0x0000000001000580 0x0e7578 0x0e7a80 R   0x1
===== libjvm.so (JRE 25) =====
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x5e5a44 0x5e5a44 R   0x1000
  LOAD           0x5e5a80 0x00000000005e6a80 0x00000000005e6a80 0xb8c800 0xb8c800 R E 0x1000
  LOAD           0x1172280 0x0000000001174280 0x0000000001174280 0x0e8238 0x0e8d80 RW  0x1000
  LOAD           0x125b000 0x000000000125e000 0x000000000125e000 0x018b38 0x0b5648 RW  0x1000
  GNU_RELRO      0x1172280 0x0000000001174280 0x0000000001174280 0x0e8238 0x0e8d80 R   0x1
```

Doble comprobación con el `llvm-readelf` del NDK instalado (misma salida):

```sh
$ /home/stepnicka/Android/Sdk/ndk/26.3.11579264/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf -Wl /tmp/opencode/android15-audit/jre25/libjvm.so | grep -E 'LOAD|RELRO|Type'
  Type           Offset   VirtAddr           PhysAddr           FileSiz  MemSiz   Flg Align
  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x5e5a44 0x5e5a44 R   0x1000
  LOAD           0x5e5a80 0x00000000005e6a80 0x00000000005e6a80 0xb8c800 0xb8c800 R E 0x1000
  LOAD           0x1172280 0x0000000001174280 0x0000000001174280 0x0e8238 0x0e8d80 RW  0x1000
  LOAD           0x125b000 0x000000000125e000 0x000000000125e000 0x018b38 0x0b5648 RW  0x1000
  GNU_RELRO      0x1172280 0x0000000001174280 0x0000000001174280 0x0e8238 0x0e8d80 R   0x1
```

### 2.3 Cálculo de si el fin de GNU_RELRO es múltiplo de 0x4000

La doc oficial usa **(VirtAddr + MemSiz) % 0x4000 == 0**. Se calculan también
(Offset + FileSiz) y la condición alternativa "RELRO ocupa todo el resto del LOAD"
por transparencia. Cálculo real:

```text
JRE8  libjvm.so: off+filesz = 0xae7c90 + 0x08e370 = 0xb76000 → mod 0x4000 = 0x2000
                 va+memsz  = 0xaf7c90 + 0x08e370 = 0xb86000 → mod 0x4000 = 0x2000
JRE17 libjvm.so: off+filesz = 0xd9e688 + 0x0db978 = 0xe7a000 → mod 0x4000 = 0x2000
                 va+memsz  = 0xd9f688 + 0x0db978 = 0xe7b000 → mod 0x4000 = 0x3000
JRE21 libjvm.so: off+filesz = 0xffe580 + 0x0e7578 = 0x10e5af8 → mod 0x4000 = 0x1af8
                 va+memsz  = 0x1000580 + 0x0e7a80 = 0x10e8000 → mod 0x4000 = 0x0
JRE25 libjvm.so: off+filesz = 0x1172280 + 0x0e8238 = 0x125a4b8 → mod 0x4000 = 0x24b8
                 va+memsz  = 0x1174280 + 0x0e8d80 = 0x125d000 → mod 0x4000 = 0x1000
```

> Matiz importante: JRE 8 tiene `LOAD ... 0x10000` (64 KB, sí es múltiplo de 16 KB),
> pero su RELRO **no** termina en límite de 16 KB y hay datos escribibles detrás →
> **no basta con mirar solo `p_align`**. JRE 21 sí tiene `(va+memsz) % 0x4000 == 0`,
> pero sus segmentos `LOAD` son `0x1000` → sigue sin ser compatible.

### 2.4 Barrido de los 132 `.so` de los cuatro JRE

Además de los `libjvm.so`, se extrajeron todos los `.so` de los cuatro binpacks:

```sh
$ for v in 8 17 21 25; do tar -xJf jre-$v/bin-arm64.tar.xz -C /tmp/opencode/android15-audit/jre_all/$v --wildcards '*.so'; done
$ find /tmp/opencode/android15-audit/jre_all -name '*.so' | wc -l
132
$ # readelf -lW sobre los 132, agrupando por alineación mínima de LOAD:
  0x1000: 96 archivos
  0x10000: 35 archivos
  0x4000: 1 archivos
  Total NO alineados a 16 KB: 96 de 132
```

Desglose y veredicto con las **tres** reglas oficiales de RELRO:

```text
JRE 8  (35 .so): align 0x10000 en los 35 → 3 CUMPLE, 32 NO CUMPLE (RELRO)
JRE 17 (31 .so): align 0x1000 en los 31  → 31 NO CUMPLE
JRE 21 (32 .so): align 0x1000 en los 32  → 32 NO CUMPLE
JRE 25 (34 .so): 33 a 0x1000, 1 a 0x4000 → 1 CUMPLE (libawt_xawt.so), 33 NO CUMPLE
```

Es decir, **128 de 132 `.so` de los JRE no son compatibles con 16 KB**, y los 4 que
"cumplen" son librerías pequeñas (ej. `libsunec.so`, `libawt_xawt.so`) que no
representan al runtime: sus `libjvm.so` —lo que verdaderamente importa— fallan.

---

## 3. Tabla resumen: archivo → alineación → múltiplo de 16 KB → consecuencia

Criterio oficial (doc citada arriba): (a) todos los `LOAD` con `p_align >= 0x4000`;
y (b) RELRO conforme si no hay `GNU_RELRO`, o `(va+memsz) % 0x4000 == 0`, o el
`GNU_RELRO` ocupa todo el resto del `LOAD` que lo contiene.

| Archivo | min LOAD align | `(off+filesz) mod 0x4000` | `(va+memsz) mod 0x4000` | `LOADfin==RELROfin` | Veredicto |
|---|---|---|---|---|---|
| `jniLibs/libEGL_angle.so` | 0x4000 | 0x32c8 | **0x0** | True | **CUMPLE** ✅ |
| `jniLibs/libGLESv2_angle.so` | 0x4000 | 0x878 | 0x1000 | True | **CUMPLE** ✅ (vía condición 3) |
| `jniLibs/libimgui-javaarm64.so` | 0x4000 | 0x2170 | 0x3000 | True | **CUMPLE** ✅ (vía condición 3) |
| `jniLibs/libc++_shared.so` | 0x1000 | 0x3190 | 0x1000 | False | NO CUMPLE |
| `jniLibs/libgl4es_114.so` | 0x1000 | 0x1ff8 | 0x3000 | True | NO CUMPLE |
| `jniLibs/libOSMesa_2121.so` | 0x1000 | 0x1a00 | **0x0** | True | NO CUMPLE (solo LOAD) |
| `jniLibs/libOSMesa_2300d.so` | 0x1000 | 0x330 | 0x3000 | False | NO CUMPLE |
| `jniLibs/libOSMesa_8.so` | 0x1000 | 0x1f90 | **0x0** | False | NO CUMPLE (solo LOAD) |
| `jniLibs/libshaderconv.so` | 0x1000 | 0x1988 | 0x3000 | False | NO CUMPLE |
| `jniLibs/libunpack200.so` | 0x10000 | 0x3000 | 0x3000 | **False** | NO CUMPLE → riesgo SIGSEGV |
| `jniLibs/libjnidispatch.so` | 0x10000 | 0x2000 | 0x2000 | **False** | NO CUMPLE → riesgo SIGSEGV |
| `jniLibs/libvirgl_test_server.so` | 0x1000 | 0x1f88 | 0x2000 | False | NO CUMPLE |
| `jniLibs/libVkLayer_khronos_timeline_semaphore.so` | 0x1000 | 0x3f08 | 0x1000 | False | NO CUMPLE |
| `jniLibs/libvulkan_freedreno.so` | 0x1000 | 0x168 | 0x3000 | True | NO CUMPLE (solo LOAD) |
| `JRE8/libjvm.so` | 0x10000 | 0x2000 | 0x2000 | **False** | NO CUMPLE → riesgo SIGSEGV |
| `JRE17/libjvm.so` | 0x1000 | 0x2000 | 0x3000 | False | NO CUMPLE |
| `JRE21/libjvm.so` | 0x1000 | 0x1af8 | **0x0** | False | NO CUMPLE (solo LOAD) |
| `JRE25/libjvm.so` | 0x1000 | 0x24b8 | 0x1000 | True | NO CUMPLE (solo LOAD) |

**Leyenda de consecuencias:**

- **`LOAD = 0x1000`** (11 de 14 `jniLibs`; 96 de 132 `.so` de JRE; 3 de 4
  `libjvm.so`): el dispositivo con páginas de 16 KB entra en **modo backcompat**
  (aviso al arrancar, rendimiento y estabilidad no garantizados) y la app
  **será rechazada por Google Play** para actualizaciones desde el **1 de febrero
  de 2027** (targetSdk 35+ y 64 bits).
- **`LOAD = 0x10000` pero RELRO no alineado con datos escribibles detrás**
  (`libjnidispatch.so`, `libunpack200.so`, `libjvm.so` de JRE 8): aunque el
  `p_align` pase, el linker marca de solo-lectura la página de 16 KB que contiene
  el final de RELRO y **los `.data`/`.bss` contiguos mueren con `SIGSEGV`** al
  escribirse. Es el caso más traicionero: un chequeo superficial de `LOAD` lo
  daría por bueno.
- **`LOAD = 0x4000` y RELRO conforme** (`libEGL_angle.so`, `libGLESv2_angle.so`,
  `libimgui-javaarm64.so`): **reutilizables tal cual** desde el punto de vista ELF.
- **`targetSdk 34`**: ni siquiera dispara el requisito de Play, pero tampoco
  declara Android 15 y deja sin activar FGS/edge-to-edge/non-SDK/TLS/OpenJDK.

**Contraste con Pojav** (mismo clon, solo lectura): `libgl4es_114.so` y
`libjnidispatch.so` son **idénticos en tamaño y cabeceras** a los de Zalith
(2.649.480 y 168.176 bytes); su `libvulkan_freedreno.so` es distinto (7.763.168
bytes) pero también a `0x1000`. Reutilizar los `.so` de Pojav **no mejora nada**.

---

## 4. Cambios de build exactos necesarios

Fuente oficial confirmada por `webfetch` a
`https://developer.android.com/guide/practices/page-sizes` (texto citado en
`../04-dificultades-android/android-15.md`):

> "Starting February 1, 2027, if your app updates don't support 16 KB memory page
> sizes, you won't be able to release these updates."
>
> "NDK version r28 and higher compile 16 KB-aligned by default." / "To support
> compiling 16 KB-aligned shared libraries with Android NDK version r27 or lower,
> use the following linker flags: `-Wl,-z,max-page-size=16384`
> `-Wl,-z,common-page-size=16384`."
>
> "Upgrade to AGP version 8.5.1 or higher and use uncompressed shared libraries."
> "If you see `PAGE_ALIGNMENT_16K` then you know your bundle requests 16 KB zip
> alignment."
>
> "When `GNU_RELRO` shares a writable `LOAD` segment with subsequent writable
> data [...], the end address [...] (`VirtAddr` + `MemSiz`) must be 16 KB aligned
> (`0x4000`) [...] crashing the app at runtime with a segmentation fault
> (`SIGSEGV`)."
>
> "`PAGE_SIZE` is undefined when 16 KB mode is enabled on NDK r27 and higher."
>
> "Set the `android:pageSizeCompat` property to enabled or disabled to turn on or
> off backcompat mode for a specific app in its `AndroidManifest.xml`."

### 4.1 Gradle (aplica al contenedor Android de StepRuntime; Pojav/Zalith son referencia)

**Pojav — `app_pojavlauncher/build.gradle`:**

```groovy
android {
    compileSdk = 35                 // antes 34  (línea 93)
    defaultConfig {
        minSdkVersion 21            // se mantiene
        targetSdkVersion 35         // antes 34  (línea 117)
    }
    ndkVersion = "28.0.12433566"    // antes "25.2.9519653" (línea 161)
    buildToolsVersion = '35.0.0'    // antes '34.0.0' (línea 192)
    packagingOptions {
        jniLibs {
            useLegacyPackaging = false   // antes true (línea 182): .so sin comprimir
        }
    }
}
```

**Zalith — `build.gradle.kts` (raíz) y `ZalithLauncher/build.gradle.kts`:**

```kotlin
// build.gradle.kts:9
classpath("com.android.tools.build:gradle:8.5.1")   // antes 8.2.2
// ZalithLauncher/build.gradle.kts
compileSdk = 35                                     // antes 34 (línea 53)
minSdk = 26                                         // se mantiene (línea 73)
targetSdk = 35                                      // antes 34 (línea 74)
ndkVersion = "28.0.12433566"                        // antes "25.2.9519653" (línea 161)
buildToolsVersion = "35.0.0"                        // antes "34.0.0" (línea 187)
packaging {
    jniLibs {
        useLegacyPackaging = false                  // antes true (línea 176)
        pickFirsts += listOf("**/libbytehook.so")    // se conserva
    }
}
```

### 4.2 Flags de enlazado (NDK r27 o inferior, o cualquier build C externo)

`ndk-build` → `Android.mk` (los dos clones usan `externalNativeBuild.ndkBuild`,
`Android.mk:90` / `:99`), añadir a cada módulo:

```make
LOCAL_LDFLAGS += -Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384
```

CMake:

```cmake
target_link_options(${CMAKE_PROJECT_NAME} PRIVATE
    "-Wl,-z,max-page-size=16384"
    "-Wl,-z,common-page-size=16384"
)
```

GNU Make (el gestor de StepRuntime, `make` desde `StepRuntime/`): propagar los
mismos flags en la regla de enlazado, p. ej.
`LDFLAGS += -Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`, y
**recompilar también cada `.so` precompilado que se importe**, porque la doc
dice explícitamente: *"If your app uses any prebuilt shared libraries, you must
also recompile them in the same way and reimport the 16 KB-aligned libraries"*.

### 4.3 ZIP / AAB / manifiesto

```sh
# Verificación del AAB: debe decir PAGE_ALIGNMENT_16K
bundletool dump config --bundle=app.aab | grep alignment
# Verificación del APK: última línea "Verification successful"
zipalign -c -P 16 -v 4 app.apk
```

```xml
<!-- AndroidManifest.xml: dentro de <application>, para controlar el backcompat -->
<application android:pageSizeCompat="disabled" ... >
```

En los dos clones **no aparece** ni `android:pageSizeCompat` ni
`extractNativeLibs` (comprobado con `grep` sobre sus `AndroidManifest.xml`), y
ambos tienen `useLegacyPackaging = true`, así que hoy dependen del fallback de
AGP antiguo.

### 4.4 `PAGE_SIZE` y allocators

- Pojav `app_pojavlauncher/src/main/jni/driver_helper/nsbypass.c:58,60,77` y
  Zalith `ZalithLauncher/src/main/jni/driver_helper/nsbypass.c:50,51,64` usan
  `PAGE_SIZE` en `mprotect`/redondeo de punteros. Con NDK r27+ en modo 16 KB,
  **`PAGE_SIZE` queda indefinido**; hay que sustituirlo por
  `sysconf(_SC_PAGESIZE)` / `getpagesize()`. Además, es código de *linker namespace
  bypass* con `dlsym("__loader_android_create_namespace")`: Non-SDK restrictions
  reforzadas en Android 15 lo convierten en alto riesgo (ya señalado en
  `../04-dificultades-android/android-15.md`).
- LWJGL incluye **jemalloc**. La guía oficial exige: umbrales de liberación
  calculados con `sysconf(_SC_PAGESIZE)` (no constantes de 8 KB), asignación
  *dense-first*, pools y límites de tamaño múltiplos de la página en tiempo de
  ejecución, `madvise(MADV_DONTNEED/MADV_FREE)` inmediato al cachear buffers >64 KB,
  y poner a cero en `free()` para ZRAM.

---

## 5. Checklist reproducible de verificación antes de cualquier release "Android 15+"

Todos los comandos se ejecutan desde `StepRuntime/`. No sustituyen la prueba en
dispositivo: son la **puerta previa**.

```sh
# 1) Declaración de SDK (en el contenedor Gradle; StepRuntime es C puro)
grep -nE 'compileSdk|minSdk|targetSdk' app/build.gradle{,.kts}
#    esperado: compileSdk >= 35, targetSdk >= 35, minSdk sin cambios

# 2) Herramientas
grep -nE 'ndkVersion|buildToolsVersion' app/build.gradle{,.kts}
#    esperado: NDK >= r28, build-tools >= 35.0.0
bundletool dump config --bundle=app.aab | grep alignment
#    esperado: PAGE_ALIGNMENT_16K

# 3) Alineación ELF de TODOS los .so arm64 (incluidos los extraídos de los JRE)
find . -name '*.so' -path '*arm64*' -print0 |
  while IFS= read -r -d '' f; do
    a=$(readelf -lW "$f" | awk '$1=="LOAD"{print $NF}' | sort -u)
    echo "$f -> $a"
  done
#    esperado: solo 0x4000 / 0x10000 (nunca 0x1000 ni inferior)

# 4) Regla RELRO oficial: (VirtAddr + MemSiz) % 0x4000 == 0
find . -name '*.so' -path '*arm64*' -print0 |
  while IFS= read -r -d '' f; do
    readelf -lW "$f" | grep -E 'GNU_RELRO|LOAD' | sed "s|^|$f: |"
  done
#    revisar a mano o con check_elf_alignment.sh (oficial, de AOSP):
#    check_elf_alignment.sh app.apk   → "ALIGNED" para cada arm64-v8a/*.so

# 5) ZIP del APK/AAB
zipalign -c -P 16 -v 4 app.apk        # "Verification successful"

# 6) Código que asume página de 4 KB / non-SDK
grep -rn 'PAGE_SIZE\|__loader_android_create_namespace\|mprotect(' src/ jni/ || true
#    esperado: sysconf(_SC_PAGESIZE)/getpagesize(); sin dlsym interno del linker

# 7) En dispositivo/emulador 16 KB (NO ejecutable en este entorno: adb devices vacío)
adb shell getconf PAGE_SIZE           # debe ser 16384
adb shell setprop bionic.linker.16kb.app_compat.enabled fatal   # Android 17: abortar si incompatible
adb shell setprop pm.16kb.app_compat.disabled true
```

**Estado de ejecución de este checklist en la auditoría:** pasos 1-6 ejecutables
por estática; **paso 7 no ejecutado** (sin dispositivo ni imagen 16 KB). Tampoco
se generó APK/AAB, así que `zipalign -c` y `check_elf_alignment.sh` quedan
pendientes de la pipeline de release.

---

## 6. Conclusión

### 6.1 Reutilizable tal cual (verificado por ELF)

- **`libEGL_angle.so`, `libGLESv2_angle.so`, `libimgui-javaarm64.so`** de
  `jniLibs/arm64-v8a/`: `LOAD 0x4000` y RELRO conforme. Se pueden incorporar sin
  reconstruir (sí verificar hash y licencia al copiarlos).
- **3 `.so` menores de los JRE** (`libsunec.so` en JRE 8, `libawt_xawt.so` en
  JRE 25, etc.) pasan el criterio, pero son auxiliares: no cubren el runtime.
- **El contrato de empaquetado** de Zalith (`universal.tar.xz` + `bin-arm64.tar.xz`
  + `version` + `release` con `JAVA_VERSION`/`OS_ARCH`) es reutilizable como
  *diseño* para StepRuntime en C; y **Java 25.0.3 ARM64** es el único runtime de
  los dos clones que cubre Minecraft 26.1+ (ver `zalith.md`).

### 6.2 Debe reconstruirse sí o sí

- **Los 4 `libjvm.so`** (JRE 8/17/21/25). Los de 17/21/25 tienen `LOAD 0x1000`;
  el de 8 tiene `0x10000` pero RELRO sin alinear con datos escribibles detrás
  (riesgo de `SIGSEGV`). Y con ellos, los **128 de 132 `.so`** de los binpacks.
- **11 de los 14 `.so` de `jniLibs/arm64-v8a/`**, en particular
  `libgl4es_114.so`, `libc++_shared.so`, `libvulkan_freedreno.so` (los tres
  explícitamente pedidos), `libjnidispatch.so` y `libunpack200.so` (estos dos
  con doble problema: `0x10000` + RELRO peligroso).
- **Los `.so` de Pojav**: idénticos o peores; no son una vía de atajo.
- **La configuración de build**: `compileSdk/targetSdk 35+`, NDK r28+ (o flags
  `-z max-page-size/common-page-size=16384`), AGP 8.5.1+,
  `useLegacyPackaging = false`, `zipalign -P 16`, `PAGE_ALIGNMENT_16K`.
- **`nsbypass.c`** en ambos clones: sustituir `PAGE_SIZE` por
  `sysconf(_SC_PAGESIZE)` y reevaluar el uso de símbolos internos del linker
  (`__loader_android_create_namespace`) por Non-SDK restrictions.
- **Allocator de LWJGL/jemalloc**: ajustar umbrales, densidad, alineación y
  `madvise` según la guía oficial.

### 6.3 No verificable sin dispositivo/NDK en este entorno

- **Ejecución real en 16 KB**: `adb devices` vacío, sin imagen de emulador
  Android 15 16 KB ARM64 (el SDK local tiene build-tools 34/35 y NDK 26.3, pero
  no se hizo ningún build completo por instrucción). No se puede confirmar
  ausencia de `SIGSEGV`, ni el comportamiento del backcompat, ni FGS/audio/
  edge-to-edge.
- **`zipalign -c -P 16 -v 4` y `bundletool dump config`**: no hay APK/AAB
  generado en los clones (comprobado: sin `*.apk`/`*.aab`).
- **Fijación del backcompat** mediante `android:pageSizeCompat`: ninguno de los
  dos manifiestos la declara; hay que decidir el valor y probarlo en dispositivo.
- **Origen/rebuild de los JRE de Zalith**: el `release` dice `IMPLEMENTOR="N/A"`
  y el `version` de JRE 25 es el SHA `7ee336e7a645dafdafaacfb5aa1152d5a6bb3078`;
  este repo no contiene el pipeline que los generó (pendiente ya anotado en
  `zalith.md`), por lo que **no se puede reproducir el rebuild desde aquí**: hay
  que localizar el build de OpenJDK multiarch y aplicarle los flags de §4.2.

**Veredicto final:** ninguno de los dos clones está listo para "Android 15 en
adelante". Sirven como **fuente de diseño y de Java 25 ARM64**, no como fuente de
binarios: prácticamente todo el código nativo empaquetado debe reconstruirse con
NDK r28+ y revalidarse con la doc oficial antes del primer release.
