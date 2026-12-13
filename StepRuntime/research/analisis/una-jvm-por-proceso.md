# Una JVM por proceso: el reinicio obligatorio al salir del juego

## Resumen

StepRuntime lanza Minecraft con `JLI_Launch` **dentro del proceso de la app**
para compartir la `SurfaceView` (ver `jre_almacenamiento_privado` y
`redimension-surfaceview-glfw`). Eso impone un límite de HotSpot: **solo se
puede crear una JVM por proceso**. Cuando Minecraft termina, la JVM se destruye
pero el proceso sigue vivo (gracias a `ExitGuard`), y una segunda llamada a
`JLI_Launch` en ese mismo proceso **mata la app**.

## Evidencia

Prueba en el host con OpenJDK 21 (Temurin 21.0.13.1+2), llamando a
`JLI_Launch` dos veces seguidas con `-version` en el mismo proceso:

```
== lanzamiento 1 devolvio 0 ==
== lanzamiento 2 ==
# A fatal error has been detected by the Java Runtime Environment:
# SIGSEGV (0xb) at pc=... Problematic frame:
# C  [libjli.so+0x94f3]  AddOption+0xa3
```

El segundo lanzamiento no devuelve un código de error: el proceso muere con
`SIGSEGV`. No es un fallo de Android ni del JRE de Pojav, es el estado global de
HotSpot (`vm_created`) y de `libjli`, que no se reinicia al destruir la VM.

## Decisión

1. El hallazgo se documenta, pero **el reinicio automático se retiró**: el
   usuario tiene otra idea para el ciclo de partidas. Hoy, al salir del juego
   la app vuelve al menú y sigue viva; lanzar otra partida en el mismo proceso
   volvería a provocar el `SIGSEGV`, así que cualquier intento futuro debe
   partir de un proceso nuevo.
2. Pendiente de diseño: cómo reabrir el proceso sin perder el estado del menú
   (intent con `FLAG_ACTIVITY_CLEAR_TASK`, relanzar con autoarranque, etc.).

## Consecuencias

- El menú se recupera tras cada partida sin cerrar la app, pero una segunda
  partida exige un proceso nuevo; hasta decidir cómo reabrirlo, hay que cerrar
  y abrir StepLauncher a mano.
- Se pierde el estado en memoria del menú, no la configuración (vive en
  `launcher_config.json`) ni los registros.
- Un crash nativo de la JVM (SIGSEGV/SIGABRT) sigue matando el proceso: no hay
  forma de sobrevivir a él desde Java.
