# Investigación — StepRuntime

Directorio de investigación para determinar cómo hacer que **Minecraft: Java Edition**
(diseñado para x86-64) funcione en **Android ARM64, desde Android 15 en adelante**.

Todo el contenido está en español. Los repositorios clonados son **solo referencia**
(no se modifica su código).

## Estructura

| Carpeta | Contenido |
|---|---|
| [`01-minecraft-java-x86/`](01-minecraft-java-x86/) | Cómo arranca Minecraft Java en x86-64: manifiesto, JSON de versión, librerías/natives, JVM y responsabilidades/dificultad del porteo |
| [`02-pojav-launcher/`](02-pojav-launcher/) | Clon superficial de `PojavLauncherTeam/PojavLauncher`: arquitectura, comunicación interna y bridge Java↔nativo |
| [`03-zalith-launcher/`](03-zalith-launcher/) | Clon superficial de `ZalithLauncher/ZalithLauncher`: proveedores de Java ARM64 |
| [`04-dificultades-android/`](04-dificultades-android/) | Problemas concretos de ejecutar Minecraft y programas externos en Android 15+ |
| [`analisis/pojav.md`](analisis/pojav.md) | Arquitectura y comunicación interna de Pojav |
| [`analisis/zalith.md`](analisis/zalith.md) | Proveedores de Java ARM64 de Zalith |
| [`analisis/pojav-profundo.md`](analisis/pojav-profundo.md) | Cadena de lanzamiento, JNI, JSON de versión y piezas indispensables de Pojav |
| [`analisis/zalith-profundo.md`](analisis/zalith-profundo.md) | Dependencia con Pojav, binpacks JRE y renderers de Zalith |
| [`analisis/ecosistema-pojav.md`](analisis/ecosistema-pojav.md) | Linaje Boardwalk → Pojav → Zalith/Amethyst y peso del ecosistema |
| [`analisis/auditoria-android15.md`](analisis/auditoria-android15.md) | Auditoría de alineación 16 KB y targetSdk en ambos clones |
| [`analisis/jre-almacenamiento-privado.md`](analisis/jre-almacenamiento-privado.md) | Por qué el JRE no puede vivir en `/sdcard` (namespace `clns-N`) y cómo se instala en la raíz privada |
| [`analisis/orden-precarga-jre-android.md`](analisis/orden-precarga-jre-android.md) | Orden de precarga del JRE en Android: por qué `libnio.so` no encuentra `libnet.so` |
| [`analisis/heap-pointer-tagging-android.md`](analisis/heap-pointer-tagging-android.md) | Android 16 mata la JVM en `free()` por los punteros etiquetados y cómo desactivarlo |
| [`analisis/bytecode-parche-glfw-java21.md`](analisis/bytecode-parche-glfw-java21.md) | El parche GLFW compilado con JDK 21 no carga en el JRE 17: `UnsupportedClassVersionError` y recompilación a Java 8 |
| [`analisis/android-util-shim-jvm.md`](analisis/android-util-shim-jvm.md) | El JAR del parche debe incluir el shim `android.util`: la JVM no ve el framework de Android y `GLFW.<clinit>` muere con `NoClassDefFoundError` |
| [`analisis/redimension-surfaceview-glfw.md`](analisis/redimension-surfaceview-glfw.md) | El juego no cambia de tamaño con la ventana: cadena `sendUpdateWindowSize` → `internalWindowSizeChanged` de Pojav y cómo aplicarla |
| [`analisis/sdl3-lwjgl34-android.md`](analisis/sdl3-lwjgl34-android.md) | Cuándo cambia LWJGL 3.3.3 → 3.4.1 → 3.4.3 y GLFW → SDL3 (1.21.11, 26.1, 26.2, 26.3), orden de arranque y contrato de ventana de Amethyst |

## Fuentes

- [Manifiesto de versiones de Mojang](https://launchermeta.mojang.com/mc/game/version_manifest_v2.json) (`version_manifest_v2.json`).
- [Minecraft Wiki — Java Edition](https://minecraft.wiki/w/Java_Edition) (requisitos: Java 25, GPU OpenGL 4.4, arquitecturas AMD64/ARM).
- Código fuente de los dos launchers clonados.
- Documentación oficial de Android (ver `04-dificultades-android/`).

## Hallazgos clave

1. **Java 25 ARM64 existe**: Zalith incluye `Internal-25` = OpenJDK 25.0.3 `aarch64`,
   con binpack `bin-arm64.tar.xz` ([`analisis/zalith.md`](analisis/zalith.md)).
2. **Ambos proyectos están cerrados**: Pojav descontinuado (sucesor: Amethyst),
   Zalith archivado el 11-04-2026 (sucesor: ZalithLauncher2). Pojav llega hasta
   Java 21 y ambos usan `targetSdk 34`
   ([`analisis/pojav.md`](analisis/pojav.md),
   [`analisis/zalith.md`](analisis/zalith.md),
   [`analisis/ecosistema-pojav.md`](analisis/ecosistema-pojav.md)).
3. **El bloqueo real es Android 15**: ambos launchers apuntan a API 34 y fijan
   NDK r25. En los binpacks JRE de Zalith, **128 de 132 `.so` arm64 no cumplen
   16 KB** (96 a `0x1000`, 35 a `0x10000`, 1 a `0x4000`); solo 3 de 14 `.so` de
   `jniLibs` pasan. Hay que reconstruir con NDK r28+ y subir `targetSdk` a 35
   ([`analisis/auditoria-android15.md`](analisis/auditoria-android15.md),
   [`04-dificultades-android/android-15.md`](04-dificultades-android/android-15.md)).
4. **El orden de precarga importa**: `libjava.so` necesita `libjvm.so`,
   `libnet.so` necesita `libjava.so` y `libnio.so` necesita `libnet.so`.
   Precargar en otro orden deja el namespace `clns-N` sin ellas y la JVM muere
   con `libnet.so not found`
   ([`analisis/orden-precarga-jre-android.md`](analisis/orden-precarga-jre-android.md)).
5. **Android 16 etiqueta los punteros del heap**: el JRE de Pojav hace `free()`
   de un puntero con la etiqueta truncada y el proceso muere con `SIGABRT` en
   `GC Thread#0`. Pojav lo evita con
   `android:allowNativeHeapPointerTagging="false"` en el manifiesto
   ([`analisis/heap-pointer-tagging-android.md`](analisis/heap-pointer-tagging-android.md)).
6. **El parche GLFW debe ser bytecode Java 8**: el JAR `pojav-patched.jar` se
   compiló con JDK 21 y el JRE 17 del dispositivo no podía cargar
   `org.lwjgl.glfw.GLFW` (`UnsupportedClassVersionError`, major 65 contra 61).
   Pojav compila ese parche con toolchain Java 8; recompilar con
   `javac --release 8` lo deja en major 52 y carga en el JRE 17
   ([`analisis/bytecode-parche-glfw-java21.md`](analisis/bytecode-parche-glfw-java21.md)).
7. **El JAR del parche debe llevar el shim `android.util`**: `GLFW.<clinit>`
   refleja sus propios campos y `android.util.ArrayMap` no existe para la JVM
   en proceso, que solo ve `java.class.path`. Pojav empaqueta
   `android/util/*.class` dentro de `lwjgl-glfw-classes.jar`; sin esas clases
   el juego muere con `NoClassDefFoundError`
   ([`analisis/android-util-shim-jvm.md`](analisis/android-util-shim-jvm.md)).
8. **La ventana del juego no se redimensiona sola**: el stub de GLFW usa
   `mGLFWWindowWidth` / `mGLFWWindowHeight`, que `pojavInit` lee una vez del
   `ANativeWindow`. Pojav envía el tamaño con
   `CallbackBridge.sendUpdateWindowSize` → `nativeSendScreenSize` →
   `internalChangeMonitorSize` → `internalWindowSizeChanged`; sin ese camino
   el juego se queda con el viewport de nacimiento
   ([`analisis/redimension-surfaceview-glfw.md`](analisis/redimension-surfaceview-glfw.md)).

## Implicaciones para el diseño de StepRuntime

- **No copiar los atajos de Pojav**: `minecraftArguments` tiene prioridad sobre
  `arguments.game` y las reglas condicionales de Mojang se descartan
  (`pojav-profundo.md` §3). StepRuntime debe evaluar `rules` por OS/arquitectura.
- **Verificación propia**: `installRuntimeNamedBinpack` de Zalith no comprueba
  checksum (`pojav-profundo.md` / `zalith-profundo.md` §5); `pojav_version` es
  solo un marcador. El descargador en C sí debe verificar SHA-256.
- **Contrato de binpack**: `universal.tar.xz` + `bin-arm64.tar.xz` + `version` +
  `release`, con selección por `JAVA_VERSION`/`OS_ARCH`, es lo que conviene
  adoptar; fijar SHA del artefacto porque los repos de origen están cerrados.
- **Aislar el JVM**: Pojav/Zalith cargan `libpojavexec.so` en Dalvik y en el JVM
  y comparten estado vía `POJAV_ENVIRON`; StepRuntime puede simplificar ese
  acoplamiento si define un único contrato C ↔ JVM.
- **No asumir que `JSP` está activo**: `checkAndUsedJSPH` elige `libjsph21` para
  Java 25 aunque no aparece ese `.so` en el checkout (hipótesis documentada).

## Notas de alcance

- Los clones se hicieron con `--depth 1` (historial mínimo, suficiente para investigación).
  El checkout de Zalith se interrumpió por timeout y se terminó con
  `git restore --source=HEAD --worktree -- :/`; por eso su índice muestra entradas
  `D` preexistentes aunque los archivos están presentes en el árbol de trabajo.
  No se aplicaron `git reset`/`clean`/`checkout` para "limpiar".
- Se respeta el aislamiento del monorepo: solo se escribe dentro de `StepRuntime/`.
