# Java para StepRuntime (Android)

## Respuesta corta

**Proveedor: OpenJDK multiarch de la comunidad (linaje PojavLauncher/ZalithLauncher),
no un proveedor comercial.** En el `release` de los binpacks aparece
`IMPLEMENTOR="N/A"` y `JAVA_RUNTIME_VERSION="25.0.3-internal-adhoc.runner.openjdk"`.

Para la versión actual de Minecraft (26.1+ en adelante) hay que usar
**OpenJDK 25.0.3 para `aarch64`**, tomado del binpack `Internal-25` de Zalith.

## Artefacto concreto

Repositorio de origen: `https://github.com/ZalithLauncher/ZalithLauncher` (archivado;
sucesor: ZalithLauncher2). Dentro del clon:

```
ZalithLauncher/src/main/assets/components/jre-25/
├── universal.tar.xz        (conf/, legal/, clases)
├── bin-arm64.tar.xz        (lib/server/libjvm.so, lib/*.so)
├── bin-x86_64.tar.xz
└── version                 7ee336e7a645dafdafaacfb5aa1152d5a6bb3078
```

Datos leídos del `release` dentro de `bin-arm64.tar.xz`:

```
JAVA_VERSION="25.0.3"
OS_NAME="Linux"
OS_ARCH="aarch64"
IMPLEMENTOR="N/A"
```

Zalith lo instala como runtime `Internal-25` mediante `UnpackJreTask.kt` →
`MultiRTUtils.installRuntimeNamedBinpack(universal, bin-arm64, name, version)`.

## Matriz de versiones

| Minecraft | Java requerido | Runtime del binpack |
|---|---|---|
| ≤ 1.16.5 | Java 8 | `Internal-8` (1.8.0_442) |
| 1.17 – 1.17.1 | Java 16/17 | `Internal-17` (17.0.10) |
| 1.18 – 1.20.4 | Java 17 | `Internal-17` |
| 1.20.5 – 1.21.x | Java 21 | `Internal-21` (21.0.1) |
| 26.1+ (actual) | **Java 25** | **`Internal-25` (25.0.3)** |

Fuentes: `Minecraft Wiki — Java Edition` y
`ZalithLauncher/src/main/res/values/strings.xml:650`
("Java 25 environment, Minecraft 26.1+ depends on Java 25").

## Nota actualizada (Android / StepRuntime)

En Android, StepRuntime **no usa el JRE que configura el launcher**: incorpora y extrae
su propio **OpenJDK 17.0.5 ARM64 de Pojav** (`jre17-ec28559`, release
`jre17-arm64-20210825`) porque el JRE 8 de Zalith se cae en `JNI_CreateJavaVM`
con `Field too big for insn`. Para Minecraft 1.12.2 añade los `--add-opens`
necesarios. La tabla de abajo sigue siendo la referencia general de versiones.

## Notas para quien integre

1. **StepLauncher ya descarga Java correctamente** (`internal/Game/Java/` con
   Mojang, Temurin y Azul Zulu). No hace falta rehacer esa parte: StepRuntime
   recibe `--java <ruta>` y solo ejecuta.
2. Para Android, el binario debe ser **OpenJDK multiarch aarch64**, no un JRE
   de escritorio. El launcher puede seguir gestionando la descarga; el
   artefacto final debe ser el binpack de arriba.
3. ⚠️ **Alineación**: los `.so` del binpack están a 4 KB (`0x1000`). Antes de
   publicar para Android 15+ hay que reconstruirlos con NDK r28+ o
   `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`.
   Ver `research/analisis/auditoria-android15.md`.
4. El contrato entre launcher y StepRuntime es `--java`, `--jars-dir`,
   `--classpath`, `--main-class`, `--jvm-arg`, `--game-arg`, `--work-dir`,
   `--native-dir`, `--cache-dir`, `--renderer`. Ver `README.md` §11.
