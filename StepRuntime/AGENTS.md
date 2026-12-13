# Guía para IAs — StepRuntime

> **StepRuntime es el motor de ejecución en C para Minecraft: Java Edition en
> Android ARM64 (Android 15+).** Está integrado en `launcher/` como ejecutable CLI.
>
> 🔴 **ESTRICTO: este motor SOLO funciona para Android.** En escritorio (Windows,
> macOS, Linux) **no se aplica**: el launcher lanza Java directamente y no debe
> activar StepRuntime bajo ninguna circunstancia. No añadir soporte desktop, ni
> siquiera como fallback del motor.
>
> La integración ya está autorizada y ejecutada en Android; cualquier cambio
> posterior en `launcher/` sigue requiriendo que se respeten sus propias reglas.

---

## 1. Identidad y objetivo

| Concepto | Valor |
|---|---|
| Lenguaje | C (C17), con capa JNI cuando haga falta |
| Plataforma objetivo | **SOLO Android ARM64 (`arm64-v8a`)**, **API 35+ (Android 15 en adelante)**. Desktop NO aplica |
| Dominio | Minecraft: Java Edition (descarga, JRE, natives, lanzamiento, control) |
| Consumidor futuro | `launcher/` (Go/Wails) — **solo planificado, no implementado** |
| Inspiración técnica | PojavLauncher (núcleo de compatibilidad) y ZalithLauncher (JRE 25 ARM64); ambos repos cerrados, estudiar como contratos |
| Estado | Investigación/diseño; esqueleto C mínimo y carpeta `research/` |

### Principio rector

No reescribir Minecraft. StepRuntime debe **orquestar** las piezas que ya hacen
que Minecraft Java funcione en Android (JRE, LWJGL/natives, bridges de entrada y
render) y añadir valor propio: descargas verificadas, selección de runtime,
control táctil, diagnóstico y cumplimiento Android 15+.

Ver el análisis completo en [`research/README.md`](research/README.md) y
[`research/01-minecraft-java-x86/responsabilidades.md`](research/01-minecraft-java-x86/responsabilidades.md).

---

## 2. Alcance y aislamiento (regla de oro)

1. **Todo cambio ocurre dentro de `StepRuntime/`.** No se escribe, renombra ni
   borra nada en `launcher/`, `website/`, `Yggdrasil-New/`, `branding/`,
   `.github/` ni en la raíz del monorepo.
2. `launcher/` puede **leerse** para entender el contexto (por ejemplo, qué
   datos produce hoy), pero **nunca modificarse** en esta fase. No crear
   bindings Wails, imports cruzados ni contratos compartidos.
3. Los repos clonados en `research/02-pojav-launcher/` y
   `research/03-zalith-launcher/` son **de solo lectura**: se investigan, no se
   editan ni se "arreglan".
4. Si una tarea parece exigir un cambio cruzado, **parar y avisar**: se divide
   en dos tareas independientes con permiso explícito del owner.
5. No añadir StepRuntime a la tabla del enrutador de la `AGENTS.md` raíz ni al
   `README.md` raíz sin orden expresa (son documentos del monorepo).

---

## 3. Fases (y qué está permitido en cada una)

| Fase | Entregable | Estado | Permitido ahora |
|---|---|---|---|
| 0 | Entorno C + investigación | ✅ Hecho | Sí |
| 1 | Diseño de contratos (binpack, JRE, renderer, input) y diagramas | En curso | Sí (documentación) |
| 2 | Prototipo en C: parser de manifiesto/JSON, descarga verificada, validador ELF | Pendiente | Solo dentro de `StepRuntime/` |
| 3 | Motor de ejecución (JRE + natives + bridges) | Pendiente | Solo dentro de `StepRuntime/` |
| 4 | Integración con `launcher/` (solo Android) | ✅ Hecha | CLI + binding Go, ver sección 9 |

El puente solo se activa con `runtime.GOOS == "android"`. Nunca se activa en
escritorio ni se extiende a él.

---

## 4. Estructura

```
StepRuntime/
├── AGENTS.md            Esta guía
├── README.md            Visión, estado y hoja de ruta
├── Makefile             Compilación C (make / make run / make clean)
├── .gitignore           build/, *.o, *.exe
├── include/             Cabeceras públicas (stepruntime.h)
├── src/                 Fuentes C (main.c, graphics.c)
├── tools/               CLI intérprete (stepruntime.c)
├── runtime/             JAR de LWJGL de Pojav + SHA256SUMS + MANIFEST.json + JAVA.md
└── research/
    ├── README.md        Índice y hallazgos clave
    ├── AGENTS.md        Reglas de investigación
    ├── 01-minecraft-java-x86/   Arranque de MC Java y responsabilidades
    ├── 02-pojav-launcher/       Clon de Pojav (solo lectura)
    ├── 03-zalith-launcher/      Clon de Zalith (solo lectura)
    ├── 04-dificultades-android/ Problemas y matriz de riesgos
    └── analisis/                Informes de los agentes de investigación
```

---

## 5. Convenciones de código C

- **C17** con `cc -std=c17 -Wall -Wextra -Wpedantic`; cero warnings nuevos.
- Cabeceras en `include/`, fuentes en `src/`, artefactos en `build/` (ignorado).
- Comentarios y comunicación en **español**.
- Nombres en `snake_case` para C; constantes en `SR_*`.
- Sin secretos hardcodeados; sin valores mágicos sin documentar (usar constantes).
- No mantener mutexes en I/O ni en callbacks; nada de bloquear el hilo de UI/Android.
- No editar archivos generados ni clonados.
- Comandos siempre dentro de `StepRuntime/`: `make`, `make run`, `make clean`.

---

## 6. Reglas de investigación

- Español y **citas obligatorias** (`archivo:línea`, URL o comando ejecutado).
- Los hallazgos van en `research/analisis/` (un Markdown por tema), nunca dentro
  de los clones.
- No usar `websearch` (sin créditos, HTTP 402); `webfetch` funciona. Fuente
  principal: el código de los clones y la documentación oficial de Android.
- Prohibidos `git reset`, `git clean`, `git checkout .` para "limpiar". Si un
  clon quedó a medias por timeout, pedir instrucciones antes de tocarlo.
- Todo lo no verificado se marca explícitamente como hipótesis.

---

## 7. Restricción Android 15+ (no negociable)

Cualquier `.so` que entre en el motor (JRE, LWJGL, GL4ES, ffmpeg, propio) debe
poder reconstruirse con **NDK r28+** o con
`-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`.
Verificado en los clones: 128 de 132 `.so` de los binpacks JRE de Zalith no
cumplen 16 KB (96 a `0x1000`, 35 a `0x10000`), y ambos fijan NDK r25 con
`targetSdk 34` → **no sirven tal cual**. Ver
[`research/analisis/auditoria-android15.md`](research/analisis/auditoria-android15.md)
y [`research/04-dificultades-android/android-15.md`](research/04-dificultades-android/android-15.md).

Tampoco se asume `targetSdk 34`: el objetivo es **35+**, con FGS correcto,
edge-to-edge, audio focus y non-SDK APIs bajo control.

---

## 8. Definition of Done

1. **Alcance:** `git status -- StepRuntime` muestra cambios solo en `StepRuntime`.
2. **Sin integración:** no aparece ningún archivo, import, binding ni mención de
   código que conecte con `launcher/`.
3. **Diff mínimo:** sin reformatos, renombres ni reordenaciones no pedidas.
4. **Verificación:** `make` compila sin warnings y `make run` funciona.
5. **Patrones:** el cambio imita lo ya existente en StepRuntime; no inventa un
   sistema nuevo.
6. **Documentación:** si es investigación, hay entrada en `research/analisis/`;
   si es motor, se actualiza este archivo y el README.
7. **Citas:** las afirmaciones técnicas llevan fuente.
8. **Sin secretos** ni rutas absolutas de usuario en el código.
9. **Android 15+:** todo binario nuevo pasa el check de alineación 16 KB.
10. **Android-only:** ningún cambio debe hacer que el motor se active en desktop.

---

## 9. Integración con `launcher/` (solo Android)

- Contrato del CLI: `stepruntime launch --java RUTA --jars-dir DIR --classpath CP
  --main-class CLASE [--jvm-arg ARG]... [--game-arg ARG]... [--work-dir DIR]
  [--native-dir DIR] [--skip-verify]`.
- El CLI valida por SHA-256 los 11 JAR de LWJGL, fusiona el classpath y hace
  `execv()` del JVM: el PID que ve el launcher es el de Java, por lo que
  `waitForExit`, `KillTree` y los eventos siguen igual.
- Lado Go: `internal/Game/Process/StepRuntime.go` (`LaunchProcessForRuntime`),
  `internal/App/Services/stepruntime.go` y su registro en `main.go`.
- Rutas desplegadas: `<WorkDir>/stepruntime/stepruntime` (ejecutable),
  `<WorkDir>/stepruntime/lwjgl` (JAR) y `<WorkDir>/stepruntime/natives`.
- Si no es Android o falta el ejecutable, se usa `LaunchProcess` directo:
  **el escritorio nunca pasa por StepRuntime**.
- Los JAR vienen de Pojav (LWJGL 3.3.3-snapshot, commit `b12ad048`) y están en
  `runtime/lwjgl/` con `SHA256SUMS` y `MANIFEST.json`.
- Todo lo que haga el motor se registra con `src/log.c`: a stderr (log en vivo)
  y al `--log-file` que pasa el launcher. Ninguna decisión importante debe quedar
  sin línea de log: argumentos, hashes, classpath, entorno gráfico, `execv` y
  código de salida.
