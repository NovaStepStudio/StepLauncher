# Java

> Por qué cada Minecraft pide su Java, cuál usar en cada versión y cómo solucionar el clásico "Java incorrecto".

## Por qué Minecraft necesita Java

**Minecraft: Java Edition** está escrito en Java y se ejecuta sobre una **máquina virtual (JVM)**. Cada versión del juego fue compilada contra una versión concreta de Java y no funciona con otra. Por eso el launcher guarda cada Java Runtime en la carpeta compartida (`shared/`) y cada versión o instancia usa el suyo: podés tener una versión vieja con Java 8 y una moderna con Java 21 conviviendo sin pelearse.

## Qué Java usa cada versión (regla general)

| Minecraft | Java necesario |
|---|---|
| 1.0 – 1.16.x | Java 8 |
| 1.17 – 1.17.1 | Java 16 |
| 1.18 – 1.20.4 | Java 17 |
| 1.20.5 en adelante (incluye 1.21.x) | Java 21 |

> Mojang puede mover estos requisitos con el tiempo; si una versión nueva pide otro Java, el launcher y este doc se actualizan. Ante la duda, dejá Java en **automático**.

### Cómo saber cuál tenés

En el launcher, cada instancia muestra su Java asignado. Si el juego crashea al iniciar con mensajes como `UnsupportedClassVersionError`, `Java version mismatch` o "se requiere Java 21", es este problema: la instancia apunta a un Java que no corresponde.

## Los cinco modos de Java

En **Ajustes > Juego > Java** el launcher ofrece cinco modos. El juego lee el `javaVersion` que declara cada versión de Minecraft y el modo decide de dónde sale el ejecutable:

| Modo | Qué hace |
|---|---|
| **Automático** | El launcher resuelve el Java correcto para esa versión del juego. Es el recomendado si no querés pensar en esto. |
| **Oficial de Mojang** | Descarga el runtime que publica la propia Mojang para esa versión (incluido el Java 8 «legacy» de las versiones viejas). Es el modo por defecto. |
| **Del sistema** | Usa una instalación de Java ya presente en tu sistema, elegida de la lista que detecta el launcher. |
| **Descargado por el launcher** | Usa un JRE que bajaste y gestionás desde el propio launcher (ver abajo). |
| **Personalizado** | Apuntás vos a la ruta exacta de un `java.exe`/`java`. Solo si sabés qué JDK querés. |

## Cómo descarga Java el launcher

Con **Gestionar Javas** el launcher puede descargar runtimes completos, verificados y guardados en tu carpeta de datos (compartidos entre versiones e instancias):

1. **Elegís proveedor y versión.** En escritorio: Mojang (oficial), Adoptium (Temurin) o Azul Zulu. En Android: OpenJDK/Pojav para ARM64.
2. **Descarga con fases claras:** el gestor avisa en qué fase está (descargar, verificar checksum, extraer e instalar), así una descarga grande no parece colgada.
3. **Queda registrado** con su metadata (`launcher-java.json`) y aparece en el modo **Descargado por el launcher** para usarlo en cualquier instancia.
4. Podés tener varios a la vez (un Java 8 para 1.16.5, un 21 para 1.21.x) y borrar los que no uses.

En **Android**, el primer arranque descarga automáticamente un **JRE 17 ARM64** con los parches móviles: no hay Java de Mojang de escritorio posible en el teléfono, por eso el modo oficial se resuelve como automático ahí. El detalle de las diferencias está en [Móvil vs. escritorio](./movil-vs-escritorio).

> [!TIP]
> Si tocaste Java a mano y todo se rompió, volvé al modo por defecto (o a Automático) y reintentá: el launcher vuelve a elegir el runtime correcto solo.

## Memoria y banderas

Además de la versión de Java, importa **cuánta RAM** le das:

- Vanilla: 2-4 GB.
- Con mods: 4-6 GB.
- No asignes más de la mitad de tu RAM total; el sistema operativo también juega.

El launcher arma el comando de lanzamiento con la memoria y las banderas adecuadas. No agregues banderas JVM exóticas copiadas de internet salvo que sepas qué hacen: muchas "optimizaciones milagrosas" rompen más de lo que aceleran.

## Errores típicos de Java

- **`UnsupportedClassVersionError`:** Java demasiado viejo para ese Minecraft. Subí a 17 o 21 según la tabla.
- **Juego que cierra al instante sin log claro:** Java de 32 bits en sistema de 64, o ruta manual rota. Volvé a automático.
- **"Java not found":** la ruta manual apunta a un Java desinstalado. Re-elegí.
- **Tirones con mucha RAM asignada:** bajá a 4 GB y probá; demasiada heap empeora las pausas del recolector.
- **Mods que piden otro Java:** algunos modloaders modernos exigen 17/21 aunque el mundo sea viejo. Respetá lo que pida el modloader.

## Java y modloaders

- **Forge viejo (1.16 y anteriores):** Java 8.
- **Fabric/Quilt modernos:** siguen la tabla de Minecraft (17/21).
- **NeoForge (1.20.5+):** Java 21.
- Si mezclás modloader nuevo con Java viejo, el juego ni arranca. Actualizá Java, no el mod.

## Preguntas rápidas

- **¿Tengo que instalar Java yo?** No, el launcher lo gestiona. Solo instalalo manualmente si querés usar tu propio JDK.
- **¿Puedo tener varios Javas?** Sí, y es lo normal: uno por era de Minecraft.
- **¿OpenJDK o Oracle?** Ambos sirven; el launcher usa distribuciones abiertas y probadas.
- **¿Java de 32 o 64 bits?** Siempre 64 bits en sistemas modernos. El de 32 bits limita la RAM a ~1.5 GB y da problemas.
