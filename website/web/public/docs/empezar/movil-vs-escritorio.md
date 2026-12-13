# Móvil vs. escritorio

> Qué cambia entre StepLauncher en Windows/Linux/macOS y la versión para Android 15+, por qué pasa y qué esperar de cada una.

## La idea en 30 segundos

Es **el mismo launcher** —la misma interfaz, la misma librería Ui y los mismos tokens visuales— corriendo sobre dos mundos distintos: en escritorio el juego se lanza con Java directamente, y en Android entra **StepRuntime**, un motor de ejecución propio que hace de puente. La versión móvil está **en desarrollo activo** (con su APK llegando a GitHub en la 2.7): puede tener errores, cierres inesperados y diferencias con la de escritorio.

## Tabla de diferencias

|  | Escritorio (Windows · Linux · macOS) | Android 15+ |
|---|---|---|
| **Estado** | Estable, plataforma de referencia | En desarrollo activo, experimental |
| **Cómo se instala** | Instalador/portable desde esta web o GitHub (~20 MB) | APK desde GitHub con la 2.7 (~57 MB), instalación manual |
| **Orientación** | Ventana libre: redimensionable, pantalla completa o resolución a medida | Horizontal, como se juega: la app arranca girada |
| **Entrada** | Mouse y teclado | Pantalla táctil, adaptada a dedos |
| **Ejecución del juego** | Java directo del sistema o descargado | StepRuntime (motor en C, solo Android) + JRE ARM64 |
| **Java** | 5 modos: automático, sistema, oficial de Mojang, descargado y personalizado | Automático con JRE 17 ARM64 (Pojav/OpenJDK); sin Java de escritorio |
| **Interfaz** | Zoom 50–200 %, iconos 80–130 %, fondos, fuentes y colores propios | La misma librería Ui y tokens, ajustada a pantallas táctiles |
| **Datos en el dispositivo** | `launcher_config.json`, `shared/`, `instances/` en tu carpeta de datos | Los mismos conceptos, guardados en el almacenamiento de la app en el celular |
| **Actualizaciones** | Manuales: bajás la versión nueva y la instalás encima | Manuales: nuevo APK desde GitHub, sin auto-instalación |

## StepRuntime: el puente de Android

En escritorio no hace falta nada raro: el launcher arma el comando y ejecuta Java. En Android el juego no puede lanzarse igual —no hay un `java` de escritorio disponible—, así que **StepRuntime** actúa de motor de ejecución (C) entre el launcher y el JRE móvil: prepara el entorno, parches de librerías gráficas (LWJGL) y el puente con el sistema.

> Solo existe en Android. En Windows, macOS y Linux StepRuntime no se aplica ni se activa bajo ninguna circunstancia: ahí se lanza Java directamente, como siempre.

## Java en cada plataforma

- **Escritorio:** cada versión de Minecraft pide su Java (8 en las viejas, 17 en el medio, 21 en las modernas) y el launcher lo resuelve: runtime oficial de Mojang, uno descargado por vos (Adoptium/Zulu) o el del sistema. El detalle completo está en [Java](./java).
- **Android:** corre un **JRE 17 ARM64** pensado para el teléfono, descargado en el primer arranque desde proveedores móviles (Pojav/OpenJDK). Por eso el modo «oficial de Mojang» de escritorio no aplica en el celular: se resuelve como automático con el runtime móvil.

## Cómo se adapta la interfaz

La paridad visual se apoya en que **ambas versiones comparten la librería Ui y los tokens** (`Common/Components/Ui/` y los estilos base): lo que se ajusta en móvil debe seguir siendo coherente con el diseño de escritorio.

- En escritorio mandan la ventana y el zoom (50–200 %): agrandás la interfaz sin romper layouts.
- En Android la app arranca **en horizontal**, con superficies y controles adaptados al tamaño y al tacto de la pantalla.
- La personalización (fondos, fuentes, colores, zoom) se guarda **en cada dispositivo**: la configuración vive en el equipo donde jugás; no hay sincronización automática entre tu PC y tu celular.

## Qué esperar (y qué no)

- **Sí:** la misma lógica de versiones, instancias, descargas verificadas y cuentas, con la interfaz de siempre.
- **Con cuidado:** es una versión en desarrollo. Pueden aparecer errores al descargar, al lanzar o en mods exigentes, y el soporte de cada modloader puede variar respecto del escritorio.
- **Sin sorpresas:** las actualizaciones son manuales en ambas plataformas. Nada se instala solo por detrás: si querés la versión nueva, la bajás de esta web o de GitHub.

> [!WARNING]
> La versión móvil está en desarrollo: esperá errores. Si algo falla, guardá el log del launcher y reportalo en GitHub o Discord — esos reportes son los que pulen la 2.7.

Siguiente: [Java](./java) para el detalle de runtimes, y [Instalación](./instalacion) para bajar la versión de escritorio.
