# Matriz consolidada de riesgos

Severidad: **A** = bloquea el lanzamiento · **B** = degrada mucho · **C** = molesto.

| # | Riesgo | Área | Sev. | Prob. | Mitigación | Fase |
|---|---|---|:---:|:---:|---|---|
| 1 | `.so` no alineados a 16 KB → SIGSEGV / rechazo en Play | Android 15 | A | Alta | Confirmado: 128/132 `.so` de binpacks JRE fallan. Reconstruir con NDK r28+; `readelf`/`zipalign` en CI | 0 |
| 2 | Sin JRE ARM64 para Java 25 | JRE | A | Media | Zalith ya trae 25.0.3 aarch64; reconstruirlo a 16 KB | 1 |
| 3 | OpenGL 4.4 requerido vs GLES 3.x disponible | Gráficos | A | Alta | GL4ES/Zink/ANGLE + fallback por GPU | 2 |
| 4 | Surface perdida al rotar/suspender | Gráficos | B | Alta | Recrear `EGLSurface` y contexto | 2 |
| 5 | `JNI_Launch` en proceso → crash tumba launcher | JRE | B | Media | Aislar en `fork()+execve` o watchdog | 2 |
| 6 | LMK mata el juego | Memoria | A | Media | Perfil de heap + aviso al usuario | 2 |
| 7 | Foco de audio denegado (API 35) | Audio | B | Media | FGS + `requestAudioFocus` en `onResume` | 2 |
| 8 | FGS timeout / background start denegado | Android 15 | B | Media | FGS tipado, iniciado por interacción | 2 |
| 9 | Non-SDK restrictions rompen hooks | Android 15 | A | Media | Sustituir hooks por APIs públicas | 3 |
| 10 | IME / chat no funciona bien | Entrada | B | Alta | `EditText` dedicado + reenvío de caracteres | 2 |
| 11 | Latencia de input por ring buffer | Entrada | B | Media | Pump por frame + `JavaCritical_*` | 2 |
| 12 | Scoped storage impide importar mundos | Almacenamiento | B | Media | SAF + copia a `gameDir` | 1 |
| 13 | Descargas corruptas / sin espacio | Almacenamiento | B | Media | SHA1 del JSON + caché LRU | 1 |
| 14 | jemalloc/LWJGL con pages de 16 KB | Memoria | B | Media | Alinear pools, `sysconf`, `madvise` | 3 |
| 15 | Throttling térmico | Rendimiento | C | Alta | Opciones de calidad + aviso | 3 |
| 16 | Binarios auxiliares sin `noexec`/SELinux | Externos | B | Media | Extraer a `nativeLibraryDir`, usar `.so` | 3 |
| 17 | Edge-to-edge tapa controles | Android 15 | C | Alta | `WindowInsets` en UI del launcher | 1 |
| 18 | TLS 1.0/1.1 bloqueado (servidores legacy) | Red | C | Baja | Usar endpoints TLS 1.2+ | 3 |
| 19 | Dependencia de un proyecto descontinuado (Pojav) | Estrategia | B | Alta | Seguir Amethyst como fuente viva | 0 |

## Orden de ataque recomendado

1. **Fase 0**: verificar 16 KB y decidir fuente viva de JRE/natives (Amethyst).
2. **Fase 1**: almacenamiento, descargas verificadas y UI edge-to-edge.
3. **Fase 2**: JRE + renderer + input + audio (el núcleo funcional).
4. **Fase 3**: hardening (non-SDK, allocators, binarios, rendimiento).

Regla: no pasar a la fase 2 sin haber resuelto el riesgo 1. Ningún release
"Android 15+" sin el check de alineación en verde.
