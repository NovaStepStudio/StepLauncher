# 01 — Cómo funciona Minecraft Java (x86-64)

Objetivo: entender la cadena completa de arranque para saber qué hay que sustituir al llevarla a Android ARM64.

## 1. Qué es Minecraft Java Edition

- Es la edición original, escrita en **Java**, soportada oficialmente en Windows/macOS/Linux.
- Según la [Minecraft Wiki](https://minecraft.wiki/w/Java_Edition): versiones actuales requieren
  **Java SE 25**, sistema **64 bits**, **OpenGL 4.4** y librerías nativas (LWJGL).
- La wiki indica que la arquitectura **ARM ya aparece como soportada** (Snapdragon X, Apple M1),
  es decir, el juego en sí es portable a ARM siempre que exista JRE y librerías nativas ARM64.
- La última versión con soporte de 32 bits fue **1.20.4**; por debajo de ahí hay otro mundo
  (Java 8, LWJGL 2, OpenGL 2.1).

## 2. Cadena de arranque (x86-64)

```
version_manifest_v2.json
        │  (latest.release / versions[])
        ▼
<id>.json  (manifiesto de versión)
        │  downloads.client + libraries[] + assetIndex + arguments + mainClass
        ▼
Descargas a .minecraft/
        │  versions/<id>/<id>.jar
        │  libraries/<ruta Maven>/...        ← JARs (Java)
        │  libraries/.../*-natives-linux.jar ← .so x86_64 (nativos)
        │  assets/objects/<aa>/<hash>        ← texturas/sonidos
        ▼
Extracción de natives a <natives dir>
        ▼
Construcción del classpath y de los argumentos
        ▼
java [JVM args] -cp <classpath> net.minecraft.client.main.Main [game args]
        ▼
LWJGL → GLFW (ventana) → OpenGL (render) / OpenAL (audio) → juego
```

### 2.1 Campos importantes del JSON de versión

| Campo | Función |
|---|---|
| `id` / `type` / `releaseTime` | Identificador y tipo (`release`, `snapshot`) |
| `downloads.client` | URL, `sha1` y tamaño del JAR del juego |
| `libraries[]` | Coordenadas Maven, reglas por OS/arquitectura y `natives` por clasificador |
| `assetIndex` | Índice de recursos (`assets/indexes/<id>.json`) |
| `arguments.jvm` / `arguments.game` | Lista con `rules` (por `os.name`, `os.arch`, `features`) |
| `minecraftArguments` | Forma antigua (versiones ≤ 1.12) de los argumentos de juego |
| `mainClass` | Normalmente `net.minecraft.client.main.Main` (legacy: `net.minecraft.client.Minecraft`) |
| `javaVersion.majorVersion` | Java requerido (8, 17, 21, 25 según versión) |
| `logging` | Configuración Log4j |
| `inheritsFrom` | Herencia para perfiles (Forge/Fabric) |

Las reglas de `libraries[]` y `arguments` son el punto exacto donde un launcher decide
"en Linux x86_64 uso este native, en Windows uso este otro". En Android no existe
clasificador oficial: hay que inventarlo o parchear el JSON.

> Nota de implementación: el modelo interno de Pojav **no evalúa** esas reglas
> condicionales (`Tools.java:456-461,503-510`) y su `DependentLibrary` no tiene
> campo `natives`; los natives reales vienen de un `.aar` de JNA y de
> `NativesExtractor` ([`../analisis/pojav-profundo.md`](../analisis/pojav-profundo.md)).
> StepRuntime debe decidir si copia ese atajo o evalúa las reglas correctamente.

### 2.2 Argumentos típicos

**JVM:** `-Xmx2G`, `-Djava.library.path=<natives>`, `-Dlog4j.configurationFile=...`,
`-Dminecraft.client.jar=...`, `-cp <todos los JARs + client.jar>`.

**Juego:** `--username`, `--uuid`, `--accessToken`, `--userType`, `--version`,
`--gameDir`, `--assetsDir`, `--assetIndex`, `--versionType`, `--resolutionWidth/Height`.
En versiones antiguas se usa `--tweakClass` (LegacyLaunchWrapper / OptiFine).

### 2.3 Natives (el verdadero bloqueo)

El JAR de LWJGL contiene Java, pero las llamadas a `glCreateShader`, `glfwCreateWindow`
o `alcOpenDevice` saltan a bibliotecas compartidas:

- `liblwjgl.so`, `liblwjgl_opengl.so`, `liblwjgl_glfw.so`, `liblwjgl_openal.so`, `liblwjgl_stb.so`
- `libglfw.so` / sistema de ventanas (X11, Wayland, Win32, Cocoa)
- `libGL.so` / driver OpenGL del sistema
- OpenAL (ALSA / PulseAudio / CoreAudio)

Esos `.so` son **x86_64** en el manifiesto oficial. En Android no hay X11 ni libGL de escritorio:
hay `ANativeWindow` + EGL + OpenGL ES / Vulkan. Por eso no basta con cambiar el JRE.

## 3. Responsabilidades y dificultad del porteo

Detalle completo en [`responsabilidades.md`](responsabilidades.md). Resumen:

| # | Responsabilidad | Dificultad |
|---|---|---|
| 1 | Descarga y verificación de versiones/librerías/assets | Baja |
| 2 | Autenticación Microsoft → perfil/token | Media |
| 3 | Construcción de classpath y argumentos | Media |
| 4 | JRE ARM64 (Java 8/17/21/25) | Alta |
| 5 | Natives LWJGL/GLFW/OpenAL para ARM64 | Muy alta |
| 6 | Ventana y contexto gráfico (EGL/ANativeWindow) | Muy alta |
| 7 | Audio | Alta |
| 8 | Entrada táctil → ratón/teclado | Alta |
| 9 | Sistema de archivos y permisos | Media |
| 10 | Mods y versiones antiguas | Muy alta |
| 11 | Rendimiento y memoria en móvil | Alta |
| 12 | Cumplimiento Android 15+ (16 KB, FGS, edge-to-edge) | Alta |

## 4. Qué se podría llegar a hacer

- **Escenario A (recomendado, viabilidad media-alta):** StepRuntime es un *frontend* C/Android
  que delega en un JRE ARM64 y en un set de natives LWJGL ya parcheados.
  Pojav se queda en Java 21; **Zalith incluye `Internal-25` (Java 25.0.3 aarch64)**,
  que es la fuente que cubre la versión actual de Minecraft. Ver
  [`../analisis/zalith.md`](../analisis/zalith.md).
  Aporta valor en descargas, perfiles, control táctil y UX, sin reescribir el juego.
- **Escenario B (viabilidad baja):** mantener nuestro propio fork de LWJGL/GLFW/OpenAL ARM64.
  Máximo control, coste enorme y obligación de reconstruir con alineación 16 KB (Android 15+).
- **Escenario C (viabilidad muy baja):** reimplementar el cliente Minecraft en C. Equivale a
  rehacer el juego; solo plausible como proyecto de años, no como "hacer que funcione".

Ver Tabla de responsabilidades y hoja de ruta en [`responsabilidades.md`](responsabilidades.md).
