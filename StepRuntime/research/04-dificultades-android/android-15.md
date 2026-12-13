# Android 15 (API 35): requisitos que afectan directamente al porteo

Fuente: documentación oficial de Android Developers (enlaces en `README.md`).
Estado real de los clones: [`../analisis/auditoria-android15.md`](../analisis/auditoria-android15.md)
(128 de 132 `.so` de los binpacks JRE de Zalith no cumplen; NDK r25 y `targetSdk 34`).

## 1. Páginas de memoria de 16 KB — el bloqueo más serio

- Android 15 permite dispositivos con páginas de **16 KB** (AOSP ya lo soporta).
- Todo `.so` (JRE, LWJGL, GL4ES, ffmpeg, el nuestro) debe estar alineado.
- Google Play: **desde el 1 de febrero de 2027**, las actualizaciones de apps que
  targeteen API 35+ y no soporten 16 KB en 64 bits **no se podrán publicar**.
  Hay un modo "backcompat" con aviso, pero la propia doc dice que no es fiable.

### Cómo se detecta

```sh
adb shell getconf PAGE_SIZE                  # debe devolver 16384 en el dispositivo de prueba
llvm-objdump -p libX.so | grep LOAD          # alineación >= 2**14 (0x4000)
llvm-readelf -Wl libX.so | grep 'LOAD\|RELRO\|Type'
zipalign -c -P 16 -v 4 APK_NAME.apk          # "Verification successful"
```

### Cómo se cumple

- **NDK r28+** compila alineado a 16 KB por defecto.
- Con NDK r27 o inferior:
  `-Wl,-z,max-page-size=16384 -Wl,-z,common-page-size=16384`.
- RELRO: si `GNU_RELRO` comparte segmento `LOAD` con datos escribibles, su fin debe
  ser múltiplo de `0x4000`; si no, el linker marca la página como solo-lectura y
  el proceso muere con **SIGSEGV** al escribir `.data`/`.bss`.
- AGP 8.5.1+ para librerías sin comprimir y `PAGE_ALIGNMENT_16K` en el `.aab`.
- Evitar `PAGE_SIZE` hardcodeado: usar `getpagesize()` / `sysconf(_SC_PAGESIZE)`.
- **LWJGL incluye jemalloc**: los allocators propios deben redimensionar umbrales,
  alinear pools y liberar con `madvise(MADV_DONTNEED)` (guía oficial).

**Consecuencia para StepRuntime:** no basta con usar los `.so` de Pojav; hay que
verificarlos o reconstruirlos. Añadir un *check* de alineación a la pipeline.

## 2. Foreground services (FGS)

- `dataSync` y `mediaProcessing`: máximo **6 horas por periodo de 24 h**; al
  agotarse llega `Service.onTimeout()` y hay que llamar `stopSelf()`, o salta
  `RemoteServiceException`.
- `BOOT_COMPLETED` ya no puede lanzar FGS de tipos `dataSync`, `camera`,
  `mediaPlayback`, `phoneCall`, `mediaProjection`, `microphone`.
- Con `SYSTEM_ALERT_WINDOW` hace falta **una overlay visible**, no solo el permiso.
- Si no: `ForegroundServiceStartNotAllowedException`.

**Aplicación:** el proceso del juego y las descargas largas necesitan un FGS bien
tipado y arrancado desde interacción del usuario. Un "servicio de descargas"
eterno es inviable.

## 3. Edge-to-edge e insets

- Al targetear 35, la app dibuja **por debajo de barras de sistema y cutouts**.
- `setStatusBarColor`, `setNavigationBarColor`, `setDecorFitsSystemWindows` quedan
  deprecated/deshabilitados.
- Hay que aplicar `WindowInsets`; `Configuration.screenWidthDp` ya no excluye barras.

**Aplicación:** los controles táctiles y el HUD del launcher pueden quedar tapados
por la barra de gestos. Reservar insets explícitamente.

## 4. Otras restricciones

| Cambio | Impacto |
|---|---|
| **Non-SDK API restrictions** reforzadas | Los hooks de Pojav (bytehook, linker ns, `dlopen` interno) son de alto riesgo |
| **Audio focus** | Para pedir foco hay que ser app superior o tener FGS (`AUDIOFOCUS_REQUEST_FAILED`) |
| **OpenJDK API changes** | `String.format` más estricto, `Arrays.asList().toArray()` devuelve `Object[]`, `Random.ints()` cambia, `removeFirst()/removeLast()` colisionan con Kotlin |
| **TLS 1.0/1.1 bloqueado** | Afecta a servidores Minecraft muy antiguos y a endpoints legacy de auth |
| Intents más estrictos / background launches | Cuidado con callbacks de login y `PendingIntent` |

## 5. Verificación mínima antes de dar por buen un build

1. Emulador con imagen **Android 15 16 KB ARM64** (`adb shell getconf PAGE_SIZE` → 16384).
2. `zipalign -c -P 16 -v 4` sobre el APK/AAB generado.
3. `llvm-readelf -Wl` sobre **todos** los `.so` incluidos (JRE incluido).
4. Probar arranque de FGS desde background y rotación de pantalla con edge-to-edge.
5. Probar audio concurrente y foco (entrar/salir de la app).

> Nota: el usuario pidió "Android 15 en adelante". Esto implica **targetSdk ≥ 35**
> y diseñar para 16 KB desde el primer `.so`, no añadirlo al final.
