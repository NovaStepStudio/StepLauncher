# Dificultad: memoria, rendimiento y termmica

## Presión de memoria

Un móvil tiene entre 4 y 12 GB de RAM, compartidos con el sistema y otras apps.
Minecraft Java es exigente: heap configurable, texturas, chunk caches, JVM metaspace,
nativos y el propio launcher.

| Fenómeno | Consecuencia |
|---|---|
| **LMK (Low Memory Killer)** | El sistema mata el proceso del juego sin aviso |
| **ZRAM** | Comprime páginas; con 16 KB, una página con un solo objeto vivo queda pinned |
| **Heap fijo** | `-Xms == -Xmx` evita crecimiento dinámico, pero puede ser demasiado alto |
| **jemalloc de LWJGL** | Pensado para 4 KB: umbrales de liberación y tamaños de slab fallan con 16 KB |
| **Hilos de la JVM** | GC, JIT y render compiten con los núcleos pequeños |

Pojav fuerza `-Xms/-Xmx` (`JREUtils.java:306-307`) y ofrece
`-XX:ActiveProcessorCount=<cores>` (`:315`) además de
`POJAV_BIG_CORE_AFFINITY` (`bigcoreaffinity.c`, `JREUtils.java:222`).

## Rendimiento

- Resolución: `PREF_SCALE_FACTOR` en `CallbackBridge`/`MinecraftGLSurface`.
- Distancia de render, FPS y VSync: `FORCE_VSYNC`, `POJAV_VSYNC_IN_ZINK`.
- Zink/VirGL añade una capa de traducción Vulkan → GL con coste de CPU.
- GL4ES traduce GL → GLES con coste de CPU.
- Cold start: descomprimir JRE + JARs + assets desde almacenamiento lento.

## Termmica y batería

- Throttling tras 10-20 min de juego: bajada sostenida de FPS.
- Carga/descarga del heap y del linker incrementa el consumo.
- JIT de la JVM consume CPU extra al arrancar.

## Mitigación

1. Perfil de memoria automático según RAM total y memoria disponible.
2. Alinear pools del allocator al tamaño de página en runtime (`sysconf`).
3. `madvise(MADV_DONTNEED)` al liberar buffers grandes.
4. Opciones de calidad (render distance, resolución, VSync) en el launcher.
5. Telemetría local: logged OOM, SIGABRT y temperatura si el sistema la expone.
6. Probar en dispositivo real; el emulador 16 KB no reproduce throttling ni LMK.
