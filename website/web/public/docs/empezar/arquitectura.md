# Por dentro: cómo está hecho StepLauncher

> Qué hay detrás de la ventana: app nativa con Go + Wails, interfaz en Vue, un motor central y tu configuración en un solo archivo.

## La idea en 30 segundos

StepLauncher no es una página web disfrazada ni un script suelto: es una **app de escritorio nativa** para Windows, Linux y macOS. Por dentro tiene tres piezas que se hablan entre sí:

- **Backend en Go:** descarga, verifica, lanza Minecraft, gestiona Java, instancias, música y cuentas.
- **Interfaz en Vue 3 + TypeScript:** todo lo que ves y tocas (menú, descargas, ajustes, música).
- **Puente Wails v3:** conecta ambas partes sin que tengas que abrir terminal ni editar archivos.

Vos solo tocás botones en español; el backend hace el trabajo pesado (hilos, hashes, classpath, logs) y te avisa qué pasó.

## Stack real, sin humo

| Capa | Tecnología |
|---|---|
| App nativa | Go + Wails v3 (solo escritorio: Windows, Linux, macOS) |
| Interfaz | Vue 3.5 + TypeScript + Vite, estilos SCSS |
| Datos locales | Un solo archivo: `launcher_config.json` |
| Juego | Descargas oficiales de Mojang, Java Runtime oficial |
| Música | Biblioteca local con índice propio (`index_v2`) |
| Web | Esta web + tu panel de cuenta (proyecto separado, no se mezclan) |

Todo el código es abierto bajo **GPL-3.0** y cada release publica su `CHECKSUMS-SHA256.txt` para verificar que el instalador es el oficial.

> [!NOTE]
> No hay versión web jugable ni app de celular. Si ves "StepLauncher online" fuera de esta web o del GitHub oficial, no es oficial.

## El motor: un director de orquesta

Al abrir la app arranca un **motor central** que deja todo listo antes de mostrarte el menú:

1. Lee tu `launcher_config.json` (o crea uno con valores sanos la primera vez).
2. Prepara carpetas de trabajo, caché y logs.
3. Calienta el catálogo de versiones de Mojang en segundo plano.
4. Carga apariencia, fondo, música y ajustes.
5. Recién ahí te entrega el menú principal.

Ese arranque con pasos visibles ("cargando apariencia / fondo / ajustes…") no es decoración: si algo falla ahí, el error te dice qué paso se trabó en vez de dejarte una ventana negra.

## Diez servicios, cada uno con su tarea

El backend se organiza por dominios, uno por responsabilidad. A vos te sirven para entender qué hace cada parte del launcher:

| Servicio | Qué hace por vos |
|---|---|
| Sistema | Ventana, directorios, actualizador, diagnósticos, tray |
| Configuración | Tu config general, caché, red y proxy solo para Minecraft |
| Instancias | Crear, clonar, verificar, respaldar y borrar perfiles |
| Juego | Lanzar y detener Minecraft, historial y crashes |
| Descargas | Bajar versiones y manifiestos con pausa y reanudación |
| Cuentas | Perfiles offline/online y presencia en Discord |
| Modloaders | Instalar Fabric, Quilt, LegacyFabric, Forge y NeoForge |
| Mods | Instalar contenido Modrinth (mods, shaders, texturas, modpacks) |
| Música | Escanear tu carpeta, indexar y servir carátulas |
| Apariencia | Fondos, fuentes, colores, zoom y assets |

Si un modloader falla al instalar, por ejemplo, la instalación sigue con un aviso en vez de romper todo: cada servicio cuida su parte.

## Tu config vive en un solo lugar

Toda tu configuración durable vive en **`launcher_config.json`**. No hay opciones escondidas en el registro, ni cookies, ni cinco archivos peleándose:

- Minecraft y launcher (RAM, Java, verificación, directorios).
- Música y apariencia (carpetas, paginado, temas, fondos).
- El motor aparte (carpeta de trabajo, hilos, reintentos, caché).

La primera vez el launcher elige valores sanos por vos: RAM a la mitad de tu equipo (entre 2 y 8 GB), paleta oscura, presencia en Discord activa. Después cada cambio que confirmás se guarda al toque, sin botones de "guardar" olvidados.

> [!TIP]
> Si venís de otro launcher, no copies su carpeta encima. Creá instancias nuevas e importá tus mundos uno por uno: es más lento una vez, pero evita corrupciones misteriosas.

## Cómo se hablan la ventana y el motor

La interfaz nunca toca archivos del juego directamente: le pide todo al backend por un **puente único**. Eso significa:

- Los botones de descargar, pausar, lanzar o verificar llaman al servicio que corresponde.
- El progreso, la velocidad y los logs llegan en vivo a la ventana.
- Si no hay backend (por ejemplo en esta web), la interfaz muestra valores de fábrica en vez de romperse.

Para vos la consecuencia es simple: cada acción tiene un responsable claro y un mensaje de error en español cuando algo no sale.

## Dónde vive cada cosa en tu disco

```text
datos-de-steplauncher/
├── launcher_config.json   # Tu configuración (la única fuente durable)
├── shared/                # Recursos compartidos (assets, librerías, Java)
├── instances/             # Una carpeta por instancia
├── cache/                 # Catálogos, música (index_v2), temporales
└── logs/                  # Logs rotativos por día
```

- **`shared/`** se descarga una vez y se reutiliza (menos disco, menos espera).
- **`instances/<Nombre>/`** es dueña de lo suyo: jar, nativos, `saves/`, `mods/`, `config/`, capturas y logs.
- **`cache/`** acelera (manifiestos 24 h, assets/Java 48 h) y se puede limpiar desde Ajustes sin miedo.
- **`logs/`** guarda descargas, lanzamientos y sesiones con retención configurable.

El detalle carpeta por carpeta está en [Global e instancias](./instancias) y [Ajustes](./ajustes).

## Lo que sigue

- [Instalación](./instalacion) para bajarlo verificado y dejarlo andando.
- [Primeros pasos](./primeros-pasos) para tu primera versión global o instancia.
- [Descargas](./descargas) para entender hilos, pausa y verificación SHA1.
- [Lanzamiento](./lanzamiento) para entender Java, logs en vivo e historial.
- [Ajustes](./ajustes) para dominar las seis secciones sin perderte.
