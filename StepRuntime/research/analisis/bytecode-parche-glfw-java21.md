# Bytecode del parche GLFW: Java 21 no carga en el JRE 17

## Resumen

Tras corregir el orden de precarga del JRE y el *heap pointer tagging*, la JVM
llega a `net.minecraft.client.main.Main` y GL4ES se inicializa, pero el juego
muere al cargar el puente GLFW:

```
java.lang.UnsupportedClassVersionError: org/lwjgl/glfw/GLFW has been compiled
by a more recent version of the Java Runtime (class file version 65.0), this
version of the Java Runtime only recognizes class file versions up to 61.0
    at org.lwjgl.Sys.getTime(Sys.java:50)
    at ave.J(SourceFile:2539)
    at net.minecraft.client.main.Main.main(SourceFile:41)
```

El `UnsupportedClassVersionError` no es de Minecraft: es del JAR de clases
parcheadas que el launcher antepone al classpath.

## Por qué pasa

- `launcher/internal/App/Services/stepruntime_assets/classes/pojav-patched.jar`
  se compiló con **JDK 21 sin `--release`**, así que todas sus clases quedaron
  en bytecode 65 (Java 21). El `MANIFEST.json` lo decía explícitamente:
  «compiladas … con JDK 21 y android.jar (API 35)».
- El Java que corre en el dispositivo es el **OpenJDK 17.0.5 de Pojav**, cuyo
  máximo es bytecode 61 (Java 17). Por eso `GLFW.class` no puede cargarse.
- El JAR parcheado es imprescindible: sustituye `org.lwjgl.glfw.GLFW` por el
  stub de Android (EGL + `CallbackBridge`). En versiones con LWJGL 2 (1.8.9),
  `org.lwjgl.Sys` viene de `lwjgl-lwjglx.jar` y llama a `GLFW.glfwGetTime`
  (`Sys.java:50`), de modo que el stub siempre entra en juego.
- Pojav compila ese mismo parche con toolchain de **Java 8**
  (`jre_lwjgl3glfw/build.gradle`: `languageVersion = JavaLanguageVersion.of(8)`);
  su `lwjgl-glfw-classes.jar` precompilado es major 52. StepLauncher se había
  desviado de esa decisión al compilarlo con JDK 21.

## Solución

1. Recompilar las 29 clases de `jre_lwjgl3glfw/src/main/java` con
   `javac --release 8`, usando `android.jar` (API 35) y los 11 JAR de LWJGL del
   motor como classpath. Incluye el shim `android/util` (`ArrayMap`,
   `MapCollections`, etc.): la JVM del proceso no ve el framework de Android y
   Pojav lo empaqueta en el mismo JAR. Resultado verificado: 29 clases, todas
   major 52.
2. Sustituir `pojav-patched.jar` por el JAR resultante.
3. Subir `deployVersion` de `stepruntime.go` de `6` a `7`: el motor se extrae
   de nuevo en el siguiente arranque y el dispositivo deja de usar la copia
   Java 21 cacheada.
4. Actualizar `MANIFEST.json` y `StepRuntime/README.md` para que la procedencia
   diga la verdad (`javac 21 --release 8`, bytecode Java 8).

No se necesita un JRE 21 en el dispositivo: Java 8 es compatible con el JRE 17
de Pojav y también con el OpenJDK 8 alternativo.

## Cómo verificar

- El registro del juego ya no muestra `UnsupportedClassVersionError` para
  `org/lwjgl/glfw/GLFW`.
- `org.lwjgl.Sys.getTime` deja de fallar y Minecraft sigue avanzando hacia la
  creación de la ventana.
- El JAR desplegado en el dispositivo
  (`files/StepLauncher/stepruntime/classes/pojav-patched.jar`) tiene clases
  major 52, no 65.

## Citas

- `launcher/internal/App/Services/stepruntime_assets/MANIFEST.json` (descripción
  anterior: «compiladas … con JDK 21»).
- `StepRuntime/research/02-pojav-launcher/jre_lwjgl3glfw/build.gradle`
  (`languageVersion = JavaLanguageVersion.of(8)`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/assets/components/lwjgl3/lwjgl-glfw-classes.jar`
  (clases major 52, comprobadas leyendo la cabecera de cada `.class`).
- Registro del juego
  `files/.StepLauncher/logs/game/StepLauncher-1.8.9-2026-12-02.log`.
