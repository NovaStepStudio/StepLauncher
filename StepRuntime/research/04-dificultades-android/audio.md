# Dificultad: audio (OpenAL → Android)

## El problema

LWJGL usa **OpenAL** (`liblwjgl_openal.so` + `libopenal.so` nativo) para el sonido
del juego. Android no expone OpenAL: ofrece **AAudio / OpenSLES / AudioTrack**.

El README de Pojav marca "OpenAL (works on most devices)" como funcional, o sea que
es un área resuelta *en la práctica* pero frágil.

## Complicaciones

| Problema | Detalle | Mitigación |
|---|---|---|
| Backend nativo | Compilar OpenAL para `arm64-v8a` contra AAudio/OpenSLES | Reutilizar build existente |
| Latencia | AAudio puede dar baja latencia; OpenSLES no siempre | Preferir AAudio en API 35+ |
| Foco de audio | **Android 15 exige ser app superior o FGS** para `requestAudioFocus`; si no, `AUDIOFOCUS_REQUEST_FAILED` | Pedir foco al iniciar el juego con FGS activo |
| Concurrencia | Música del launcher + juego + notificaciones | Política de `AudioFocus` clara |
| Salida | Altavoz, auriculares Bluetooth, USB | Gestionar cambios de dispositivo |
| Sample rate / formato | Resampler necesario según dispositivo | Configurar en el backend OpenAL |
| Suspend/resume | Al volver al frente puede perderse el foco | Re-solicitar foco en `onResume` |
| `.so` 16 KB | El backend OpenAL debe alinearse | NDK r28+ |

## Para StepRuntime

El puente en C del bridge de audio suele ir en el mismo `libpojavexec.so`:
inicializar el dispositivo, pedir foco y traducir el estado a la JVM.
Medir latencia con un dispositivo real: el emulador no es representativo.
