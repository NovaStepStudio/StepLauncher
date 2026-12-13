# Dificultad: ejecutar programas externos en Android

Además del JVM, un launcher de Minecraft necesita ejecutar auxiliares:
instaladores de Forge/Fabric, `unpack200` (Java 8), ffmpeg (cinemáticas/plugin),
scripts de mods, etc.

## Lo que hace Pojav

- `jni/utils.c:126` `Java_net_kdt_pojavlaunch_utils_JREUtils_executeBinary`:
  ejecuta un binario en el mismo proceso (`execve`, reemplaza el proceso).
- `jni/utils.c:175` `executeForkedBinary`: `fork()` + ejecución en hijo.
- `jni/utils.c:85` `setLdLibraryPath`: ajusta `LD_LIBRARY_PATH` vía JNI.
- `jni/utils.c:107` `dlopen`: carga bibliotecas desde Java.
- Módulos `forge_installer` y `arc_dns_injector` como agentes Java.
- `custom_env.txt` (`JREUtils.java:267-279`) permite variables extra.
- Hook de `chmod` (`native_hooks/chmod_hook.c`) porque Android restringe cambios
  de permisos en ciertos directorios.

## Complicaciones

| Problema | Detalle | Mitigación |
|---|---|---|
| `noexec` | Particiones montadas sin ejecución (SD card, algunos `Android/data`) | Extraer binarios a `code_cache` o `nativeLibraryDir` |
| SELinux | Un binario propio puede ser bloqueado | Empaquetarlo como `.so` y cargarlo con `dlopen` |
| Permisos | `chmod` puede fallar en almacenamiento compartido | Usar directorio privado |
| W^X | No se puede escribir y ejecutar la misma página | Evitar JIT propio; usar `dlopen` de librerías firmadas |
| FGS | Procesos largos en background necesitan foreground service | Arrancar desde interacción y declarar tipo correcto |
| Alineación 16 KB | Todo ejecutable/` .so` debe reconstruirse | NDK r28+ / flags |
| `LD_LIBRARY_PATH` | Puede contaminar la JVM y cargar la versión equivocada | Construir entorno por proceso, no global |
| stdio | Capturar salida del hijo sin perder logs | `pipe()` + `Logger.appendToLog` |
| Señales | `SIGABRT`/`SIGSEGV` del hijo deben distinguirse del launcher | Manejadores separados + waiter |
| Espera | `waitpid` en el hilo principal bloquea la UI | Hilo dedicado o `CompletableFuture` |
| Android 15 non-SDK | Hooks de linker y `dlopen` internos son cada vez más frágiles | Preferir APIs públicas (`android.dlext` solo si es imprescindible) |

## Para StepRuntime

Diseñar un **ejecutor C** con contrato explícito:

```
sr_exec_run(path, argv[], env[], stdout_cb, exit_cb) -> pid
```

- Extrae el binario a un directorio ejecutable privado.
- Pasa un entorno limpio (no heredar todo el de la app).
- Redirige stdout/stderr a un callback de logs.
- Espera en un hilo, nunca en el hilo de UI ni en un binding.
- Verifica hash y alineación antes de ejecutar.
