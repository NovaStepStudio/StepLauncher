# 04 — Dificultades de ejecutar Minecraft (y programas externos) en Android

Objetivo: inventariar **qué se rompe**, **por qué** y **cómo mitigarlo** al ejecutar
Minecraft Java y binarios auxiliares en **Android 15 (API 35) o superior, ARM64**.

## Documentos

| Archivo | Contenido |
|---|---|
| [`android-15.md`](android-15.md) | Cambios obligatorios de API 35: páginas de 16 KB, FGS, edge-to-edge, non-SDK, audio, TLS |
| [`java-arm64.md`](java-arm64.md) | JRE ARM64: versiones, arranque JLI, señales, heap, alineación |
| [`graficos.md`](graficos.md) | OpenGL de escritorio → EGL/GLES/Vulkan en Android |
| [`entrada-tactil.md`](entrada-tactil.md) | Ratón/teclado → pantalla táctil y gamepad |
| [`audio.md`](audio.md) | OpenAL → audio de Android |
| [`almacenamiento-permisos.md`](almacenamiento-permisos.md) | Scoped storage, rutas y permisos |
| [`memoria-rendimiento.md`](memoria-rendimiento.md) | RAM, LMK, ZRAM, termmica, batería |
| [`programas-externos.md`](programas-externos.md) | Ejecutar binarios: instaladores, ffmpeg, unpack200 |
| [`matriz-riesgos.md`](matriz-riesgos.md) | Tabla consolidada de severidad y mitigación |

## Fuente de los requisitos Android 15

- [Page sizes — Android Developers](https://developer.android.com/guide/practices/page-sizes)
- [Behavior changes — Android 15](https://developer.android.com/about/versions/15/behavior-changes-15)

## Regla de oro

Todo componente nativo que se introduzca al proyecto (JRE, LWJGL, GL4ES, Zink, ffmpeg,
nuestro propio `.so`) debe poder reconstruirse con NDK r28+ / alineación 16 KB.
Si un `.so` no se puede reconstruir, **no es candidato para Android 15+**.
