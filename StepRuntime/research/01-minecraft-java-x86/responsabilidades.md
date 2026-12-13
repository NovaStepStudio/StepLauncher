# Responsabilidades y dificultad del porteo a Android ARM64

Escala de dificultad: **1 Baja** · **2 Media** · **3 Alta** · **4 Muy alta** · **5 Extrema**.
La dificultad mide *hacerlo desde cero en StepRuntime*; reutilizar Pojav la reduce casi siempre un nivel.

| # | Responsabilidad | Dificultad | Reutilizable de Pojav/Zalith | Riesgo principal |
|---|---|:---:|---|---|
| 1 | Leer `version_manifest_v2.json` y resolver versiones | 1 | Sí | Cambios de formato del manifiesto |
| 2 | Descargar client JAR, libraries y assets con verificación SHA1 | 1 | Sí | Espacio en disco y descargas grandes |
| 3 | Parsear JSON de versión y reglas (`os.name`, `os.arch`, `features`) | 2 | Sí | Versiones antiguas con `minecraftArguments` |
| 4 | Autenticación Microsoft (OAuth → XSTS → Minecraft profile) | 2 | Sí | Tokens caducados, login en WebView |
| 5 | Construir classpath y argumentos JVM/game | 2 | Sí | Orden de librerías, `-Djava.library.path` |
| 6 | Proveer JRE ARM64 para Java 8/17/21/25 | 3 | Sí (Zalith `Internal-25` = 25.0.3 aarch64) | Tamaño del runtime y alineación 16 KB |
| 7 | JRE como **proceso separado** y IPC con la app | 3 | Sí | Comunicación Java↔nativo, señales, salida de logs |
| 8 | Natives LWJGL compilados para `arm64-v8a` | 4 | Sí | Cada versión de MC cambia LWJGL |
| 9 | GLFW → `ANativeWindow` / EGL en Android | 4 | Sí | Sin X11; superficies, rotación, resize |
| 10 | Render OpenGL ES / Vulkan y shaders | 4 | Parcial | MC pide OpenGL 4.4; GLES no es equivalente |
| 11 | OpenAL sobre audio de Android (AAudio/OpenSLES) | 3 | Sí | Latencia, foco de audio (Android 15) |
| 12 | Entrada táctil → eventos de ratón/teclado | 3 | Sí | Gestos, teclado virtual, joysticks |
| 13 | Sistema de archivos (`gameDir`, scoped storage) | 2 | Sí | `Android/data`, permisos, SAF |
| 14 | Perfiles, mods (Forge/Fabric) y versiones heredadas | 4 | Parcial | `inheritsFrom`, `tweakClass`, cargadores nativos |
| 15 | Gestión de memoria (heap, ZRAM, OOM killer) | 3 | Parcial | LMK mata el proceso; heap grande en móvil |
| 16 | Termmica / batería / rendimiento | 3 | Parcial | Throttling en sesiones largas |
| 17 | Compatibilidad **Android 15+**: .so alineados a 16 KB | 3 | No (verificado: `libjvm.so` y `.so` de Zalith están a `0x1000`) | RELRO mal alineado ⇒ SIGSEGV / rechazo en Play |
| 18 | Foreground service para el proceso del juego | 2 | Sí | Límites de FGS y background start |
| 19 | Edge-to-edge e insets para la UI del launcher | 1 | No | UI tapada por barras del sistema |
| 20 | Non-SDK API restrictions / TLS 1.0-1.1 bloqueado | 2 | Parcial | Crashes en targetSdk 35 |

## Habilidades mínimas por escenario

**Escenario A — integrar con el ecosistema existente**
1, 2, 3, 4, 5, 6, 7 (reutilizando 8-12 de los clones) + 13, 18, 19.
→ Dificultad global: **Media-Alta**. Es el único realista a corto plazo.

**Escenario B — fork propio de natives**
A + 8, 9, 10, 11 + 17.
→ Dificultad global: **Muy alta**. Requiere NDK r28+, toolchain ARM64 y CI con emulador 16 KB.

**Escenario C — reescritura en C del cliente**
Todo lo anterior más reimplementar render, mundo, red, mods y UI.
→ Dificultad global: **Extrema**. No recomendado como camino para "hacer que funcione".

## Hoja de ruta sugerida (para StepRuntime)

| Fase | Entregable | Dificultad acumulada |
|---|---|---|
| 0 | Entorno C + investigación (esto ya hecho) | 1 |
| 1 | Lector de `version_manifest_v2.json` y JSON de versión en C | 1-2 |
| 2 | Descargador con verificación SHA1 y caché en `gameDir` | 1-2 |
| 3 | Generador de classpath/argumentos para JVM | 2 |
| 4 | Integración con un JRE ARM64 provisto externamente | 3 |
| 5 | Bridge de control (C ↔ capa Android ↔ proceso JVM) | 3 |
| 6 | Adaptación táctil y UI edge-to-edge | 2-3 |
| 7 | Hardening Android 15+: 16 KB, FGS, permisos | 3 |

## Ideas que sí podrían aportar valor propio (sin rehacer LWJGL)

- **Perfiles declarativos**: JSON propio con versión de MC, JRE y set de natives, con validación.
- **Resolución de dependencias** en C, rápida y con caché, reutilizando lo que aprendamos de los clones.
- **Capa de compatibilidad**: detectar versión de MC → elegir JRE/natives correctos automáticamente.
- **Diagnóstico**: volcado de logs del proceso JVM y detección de OOM/crash en el launcher.
- **Input mapping**: perfiles de control táctil configurables por juego/mods.

Esto encaja con StepRuntime como runtime *en C* y evita duplicar lo que Pojav ya resuelve.
