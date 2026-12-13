# El JAR del parche GLFW debe incluir el shim `android.util`

## Resumen

Tras recompilar el parche GLFW a bytecode Java 8, `GLFW.class` ya carga, pero
`GLFW.<clinit>` muere al resolver sus propios campos:

```
java.lang.NoClassDefFoundError: android/util/ArrayMap
    at java.base/java.lang.Class.getDeclaredFields0(Native Method)
    at java.base/java.lang.Class.privateGetDeclaredFields(Class.java:3297)
    at java.base/java.lang.Class.getDeclaredFields(Class.java:2371)
    at org.lwjgl.system.APIUtil.apiClassTokens(APIUtil.java:375)
    at org.lwjgl.glfw.GLFWErrorCallback$1.<init>(GLFWErrorCallback.java:98)
    at org.lwjgl.glfw.GLFWErrorCallback.createPrint(GLFWErrorCallback.java:97)
    at org.lwjgl.glfw.GLFWErrorCallback.createPrint(GLFWErrorCallback.java:86)
    at org.lwjgl.glfw.GLFW.<clinit>(GLFW.java:528)
    at org.lwjgl.Sys.getTime(Sys.java:50)
```

No es un problema de bytecode: es una clase que falta en el JAR.

## Por qué pasa

- El stub de Pojav usa `android.util.ArrayMap` para `mGLFWKeyCodes` y
  `mGLFWWindowMap` (`jre_lwjgl3glfw/src/main/java/org/lwjgl/glfw/GLFW.java`,
  campos declarados en la clase).
- `GLFW.<clinit>` llama a `GLFWErrorCallback.createPrint()` (línea 528), que a
  su vez usa `APIUtil.apiClassTokens` para mapear los campos `GLFW_KEY_*` a
  nombres. `Class.getDeclaredFields()` tiene que resolver el tipo de **todos**
  los campos, incluido `ArrayMap`, y ahí salta el `NoClassDefFoundError`.
- La JVM corre **en proceso** dentro de la app, pero su `AppClassLoader` solo ve
  `java.class.path` (JRE, Minecraft y los JAR del motor). Las clases del
  framework de Android viven en el runtime de Android/ART, no en el classpath
  de la JVM de OpenJDK, así que `android.util.*` no existe para ella.
- Pojav lo resuelve empaquetando el shim dentro del propio JAR: su
  `lwjgl-glfw-classes.jar` contiene `android/util/ArrayMap.class`,
  `ContainerHelpers.class`, `EmptyArray.class`, `MapCollections.class` y
  `Objects.class` (más las clases internas), compiladas desde
  `jre_lwjgl3glfw/src/main/java/android/util/`.
- Nuestro primer recompilado solo incluyó `org/lwjgl` y
  `net/java/openjdk/cacio` (18 clases): faltaban las 11 clases de
  `android/util`.

## Solución

1. Compilar **los 22 fuentes** de `jre_lwjgl3glfw/src/main/java` (no solo
   `org/lwjgl`) con `javac --release 8`, `android.jar` (API 35) y los 11 JAR de
   LWJGL del motor. Resultado: 29 clases, todas major 52.
2. Empaquetar el resultado en `pojav-patched.jar`; el JAR ahora incluye
   `android/util/*.class`.
3. Subir `deployVersion` de `stepruntime.go` de `7` a `8` para que el
   dispositivo reextraiga el motor.

## Cómo verificar

- El registro del juego ya no muestra
  `NoClassDefFoundError: android/util/ArrayMap`.
- `GLFW.<clinit>` termina y Minecraft avanza hacia la creación de la ventana
  EGL.

## Observación: el aviso de versiones de LWJGL es esperado

En la misma ejecución apareció antes
`[LWJGL] Incompatible Java and native library versions detected.` No es un
fallo de configuración: `Library.verify` compara el SHA-1 del `.so` cargado con
el que el JAR de LWJGL espera para Linux ARM64
(`META-INF/linux/arm64/org/lwjgl/liblwjgl.so.sha1`,
`c601f5d6…`), pero Pojav compila su propio `liblwjgl.so` para Android
(`95536457…`, idéntico al de `app_pojavlauncher/src/main/jniLibs/arm64-v8a/`).
La comprobación solo imprime el aviso y continúa; Pojav arrastra el mismo
mensaje.

## Citas

- `StepRuntime/research/02-pojav-launcher/jre_lwjgl3glfw/src/main/java/org/lwjgl/glfw/GLFW.java`
  (líneas 7, 522-539 y campos `mGLFWKeyCodes` / `mGLFWWindowMap`).
- `StepRuntime/research/02-pojav-launcher/app_pojavlauncher/src/main/assets/components/lwjgl3/lwjgl-glfw-classes.jar`
  (`unzip -l`: contiene `android/util/ArrayMap.class` y compañía).
- Registro del juego
  `files/.StepLauncher/logs/game/StepLauncher-1.8.9-2026-12-02.log` (ejecución
  de las 01:46).
