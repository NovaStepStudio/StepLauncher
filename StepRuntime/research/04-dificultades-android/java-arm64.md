# Dificultad: JRE ARM64 en Android

## Qué hay que resolver

Minecraft Java no es un binario: es bytecode que necesita un **JVM**. En Android
hay que proporcionar un OpenJDK compilado para `arm64-v8a`, con sus `.so`
(`libjvm.so`, `libjli.so`, `libjava.so`, `libnet.so`, ...) y su `release`.

| Minecraft | Java requerido (aprox.) | Estado en Pojav |
|---|---|---|
| ≤ 1.16.5 | Java 8 | ✅ `jre8-pojav` |
| 1.17+ | Java 16/17 | ✅ OpenJDK 17 |
| 1.20.5+ / 1.21 | Java 21 | ✅ OpenJDK 21 |
| Versión actual (26.x) | **Java 25** (Minecraft Wiki) | ✅ Zalith `Internal-25` (25.0.3 aarch64) |

Pojav construye sus JRE en
[`android-openjdk-build-multiarch`](https://github.com/PojavLauncherTeam/android-openjdk-build-multiarch)
(`README.md` del repo clonado, fase "Detailed Build").

## Problemas concretos

1. **Alineación 16 KB**: todos los `.so` del JRE deben reconstruirse con NDK r28+
   o los flags de 16 KB. Un `libjvm.so` 4 KB alineado provoca SIGSEGV en Android 15.
2. **Señales**: la JVM instala sus propios handlers; Android protege `SIGSEGV`.
   Pojav limpia todas las señales y usa `SIG_IGN` para `SIGSEGV` antes de
   `JLI_Launch` (`jni/jre_launcher.c:127-140`). frágil con non-SDK restrictions.
3. **JLI dentro del proceso del juego**: Pojav usa un proceso Android `:game`
   separado, pero `VMLauncher.launchJVM` llama a `JLI_Launch` **dentro de ese
   proceso** (no `fork/exec` del JVM). Ventaja: bridges directos. Inconveniente:
   un crash del juego tumba ese proceso; ART y JVM comparten espacio en él.
   `libpojavexec.so` se carga dos veces (Dalvik + JVM) y comparte estado
   mediante `POJAV_ENVIRON` ([`../analisis/pojav-profundo.md`](../analisis/pojav-profundo.md)).
4. **Heap**: `-Xms` = `-Xmx` fijos (Pojav los fuerza en `JREUtils.java:306-307`).
   Un heap demasiado grande dispara el **low memory killer**; demasiado pequeño,
   OOM dentro del juego.
5. **Detección de versión**: Pojav lee `JAVA_VERSION` y `OS_ARCH` del archivo
   `release` (`MultiRTUtils.java:36,153-169`). StepRuntime puede copiar el patrón
   en C con un parser de propiedades.
6. **Espacio**: cada JRE ocupa decenas o cientos de MB; Several runtimes → storage
   enorme. Descargar solo el que corresponda al JSON de versión.
7. **Java 8 `.pack`**: necesita `unpack200` para convertir packs a jars
   (`MultiRTUtils.java:180-183`). En Java 9+ ya no aplica (Jigsaw).

## Mitigación recomendada

- Tratar el JRE como **dependencia externa verificada**:manifest con `javaVersion`,
  `arch`, `sha256` y `pageSizeAligned: true`.
- No empaquetar todos los JRE en el APK: descargar bajo demanda a `gameDir/runtimes/`.
- Validar antes de arrancar: `release` legible + `.so` alineados + versión suficiente.
- Para Java 25, partir del binpack `Internal-25` de Zalith (25.0.3 aarch64),
  **reconstruyéndolo con alineación 16 KB**: verificado `libjvm.so` a `0x1000`
  en [`../analisis/zalith.md`](../analisis/zalith.md). También vigilar Amethyst.
