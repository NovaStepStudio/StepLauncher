# Lanzamiento: de Jugar a tu mundo

> Qué pasa cuando presionás Jugar: Java correcto, classpath armado, logs en vivo, detección de crash e historial.

## La idea en 30 segundos

Presionar **Jugar** no es "abrir un exe": el launcher elige el Java exacto, arma la línea de comandos con librerías y nativos, abre Minecraft en tu instancia y te muestra los logs en vivo. Si se cierra mal, clasifica el crash y lo guarda en tu historial.

Si algo no abre, el mensaje en español ya te dice si fue Java, memoria, un mod o la descarga.

## Paso a paso de un lanzamiento

1. **Verificación previa (opcional):** si la tenés activa, compara archivos antes de abrir.
2. **Java correcto:** resuelve qué Runtime pide ese `version.json` (ver abajo).
3. **Classpath y nativos:** suma `client.jar` + librerías filtradas por reglas de Mojang, deduce rutas Maven si faltan, deduplica y separa con `;` o `:` según tu sistema. Nativos a `versions/<ver>/natives`.
4. **Argumentos:** agrega memoria, ventana, GPU, args JVM y de juego, más `GameDir / Libraries / Assets / Natives` de tu instancia.
5. **Apertura:** lanza el proceso y emite eventos `starting / started / exited / crashed / stopped`.
6. **Historial:** al salir guarda versión, instancia, jugador, segundos jugados y código de salida. Si crasheó, guarda crash con categoría y rutas de los 3 logs.

## Java: oficial, del sistema o manual

El launcher resuelve Java en este orden:

- **Oficial Mojang (recomendado):** usa el Runtime que pide esa versión (`runtime/<componente>/<sistema>/bin/java`, en Windows `javaw.exe`). Las muy viejas (pre-1.17 sin `javaVersion`) caen a `jre-legacy` (Java 8).
- **Sistema:** busca tu Java con `LookPath` (en Windows prefiere `javaw` para no abrir consola extra).
- **Manual:** la ruta que pusiste vos en Ajustes > Juego. Si apunta a un Java desinstalado, verás "Java not found": volvé a automático.

La tabla de qué Java pide cada Minecraft está en [Java](./java). Regla de oro: si tocaste Java a mano y se rompió, volvé a **automático**.

> [!NOTE]
> `java -version` te dice la versión limpia real. Si el log habla de `UnsupportedClassVersionError`, es Java viejo para ese Minecraft: subí a 17 o 21 según la tabla.

## Logs en vivo y qué mirar

Mientras jugás el launcher transmite:

- **`game_log`:** cada línea del juego tal cual sale.
- **`game_event`:** hitos (`starting`, `started`, `exited`, `crashed`, `stopped`).
- **Log detallado:** si activás `detailedLogs`, agrega `--log-level debug`.

Consejo práctico: cuando algo falla, copiá las últimas 50-100 líneas, no una captura borrosa. Ahí está el culpable (el mod, la clase ausente, el OOM).

## Detección de crash en criollo

El launcher reconoce patrones típicos y te los explica:

- **Sin memoria (`OutOfMemory`):** subí RAM o sacá mods pesados.
- **Clase principal no encontrada:** descarga incompleta o modloader roto. Verificá.
- **Violación de acceso / stack overflow:** drivers, GPU o mod nativo roto.
- **JVM fatal:** Java incorrecto o banderas exóticas copiadas de internet.

Cada crash guarda historial con versión, código de salida, categoría y rutas relativas a tu carpeta de trabajo (launcher, Minecraft y JVM por separado).

## Historial: tus partidas y tus crashes

En el launcher ves:

- **Historial de partidas:** qué versión, en qué instancia, con qué cuenta, cuánto duró.
- **Historial de crash:** qué se rompió, cuándo y con qué logs.
- **Recientes y más jugadas:** tus versiones e instancias favoritas sin anotar nada.
- **Estadísticas:** horas por versión e instancia para decidir qué borrar cuando falta disco.

Todo vive en tu PC. Sirve para pedir ayuda con datos ("2.5.1, 1.21, Fabric, online, log de 80 líneas") en vez de "no me anda".

## RAM, ventana y GPU sin mito

- **Vanilla:** 2 a 4 GB sobra.
- **Con mods:** 4 a 6 GB (modpacks grandes, lo que pida el autor).
- **Nunca más de la mitad de tu RAM total:** el sistema también juega.
- **Más RAM ≠ más FPS:** demasiada heap empeora las pausas del recolector y da tirones.
- **Ventana:** pantalla completa o ancho/alto fijos desde Ajustes > Juego.
- **GPU:** aceleración y preset según tu placa; en laptops con doble gráfica, forzá la dedicada si ves tirones.

No agregues banderas JVM "milagrosas" de internet: la mayoría rompe más de lo que acelera.

## Instancias que se cuidan solas

- **Bloqueo por verificación:** mientras una instancia se verifica, no deja lanzar, editar ni borrar (evita romperla a medias).
- **`instance.lock` con PID:** sabe si esa instancia ya está abierta.
- **Multi-versión:** una instancia puede llevar varias versiones sin mezclar sus jars.
- **Respaldo antes de arriesgar:** modos `off / por sesión / por horas / por días`, comprimidos. Ver [Global e instancias](./instancias).

Siguiente: [Java](./java) para la tabla exacta, [Modloaders y mods](./modloaders-mods) para no mezclar ecosistemas, y [Solución de problemas](./solucion-problemas) si no abre.
