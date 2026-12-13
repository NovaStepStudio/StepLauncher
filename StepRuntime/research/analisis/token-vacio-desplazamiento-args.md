# Token de acceso vacío y desplazamiento de argumentos (1.7.10 / 1.12.2)

## Resumen

Las versiones 1.7.10 y 1.12.2 no arrancaban con StepLauncher en Android. El
síntoma en el registro era:

```
Error: Could not create the Java Virtual Machine.
Error: A fatal exception has occurred. Program will exit.
```

justo después de precargar `libpojavexec.so` y las librerías del JRE. Los
argumentos de JVM eran los mismos que en 1.8.9 (que sí funciona), salvo el
classpath y log4j, así que la causa no estaba en la JVM sino en cómo se
construía la línea de argumentos del juego.

## Causa raíz

`BuildVarsMap` (`launcher/internal/Game/Launch/Args.go`) rellenaba los
marcadores de cuenta con los campos de la configuración. Con una cuenta sin
conexión (offline), `AccessToken` llega **vacío**. Al componer los argumentos
del juego se hace `strings.Fields(minecraftArguments)`: esa llamada parte la
cadena por espacios y **elimina los huecos vacíos**. El resultado es que el
valor de `--accessToken` desaparece y el flag siguiente pasa a ser su valor:

- En 1.7.10 el flag siguiente es `--userProperties` → el juego recibe un
  `--userProperties` comido y falla.
- En 1.12.2 el flag siguiente es `--userType` → mismo desplazamiento.

`user_properties` ya valía `"{}"` en `BuildVarsMap`, pero el problema no era su
valor: era que el hueco vacío del token desplazaba la lista.

## Solución aplicada (en `launcher/`)

En `BuildVarsMap` se sustituyen los campos vacíos por marcadores válidos antes
de componer los argumentos:

- `auth_access_token` / `auth_session` → `"0"` si está vacío.
- `auth_uuid` → `"00000000-0000-0000-0000-000000000000"` si está vacío.
- `auth_player_name` → `"Player"` si está vacío.
- `auth_xuid` / `clientid` → `"0"` si están vacíos.

Así `strings.Fields` ya no tiene huecos que colapsar y el flag siguiente
conserva su posición. Los marcadores son valores que el juego acepta en modo
offline sin intentar validar sesión.

## Cómo verificar

- Lanzar 1.12.2 y 1.7.10 con una cuenta offline: la JVM debe arrancar y llegar
  al menú (mismo comportamiento que 1.8.9).
- Revisar el registro del juego
  (`.../files/.StepLauncher/logs/game/StepLauncher-<versión>-<fecha>.log`): no
  debe aparecer `Could not create the Java Virtual Machine`.

## Estado

- Aplicado en `launcher/internal/Game/Launch/Args.go`.
- Pendiente de confirmar en dispositivo con el APK que lo incluye (compilación
  en curso con `wails3 task android:package`).

## Citas

- `launcher/internal/Game/Launch/Args.go` (`BuildVarsMap`, `strings.Fields`).
- Registro de 1.12.2 citado en el resumen de la sesión de diagnóstico
  (`.../logs/game/StepLauncher-1.12.2-2026-12-02.log`).