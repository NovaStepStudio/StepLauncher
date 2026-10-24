# Ajustes: las seis secciones sin perderse

> General, Juego, Descargas, Almacenamiento, Apariencia y Música explicados con valores sanos y qué no tocar.

## La idea en 30 segundos

Los **Ajustes** son el tablero del launcher: seis secciones con buscador, grupos plegables y guardado al tocar. La mayoría viene bien de fábrica; este doc te dice qué hace cada cosa, qué dejar en automático y qué tocar solo si sabés.

Todo cambio confirmado se guarda al instante en tu `launcher_config.json`. Sin botón de guardar olvidado, sin "aplicar y reiniciar".

## General: lo cotidiano

- **Buscar actualizaciones al iniciar:** te avisa cuando hay release nuevo y enlaza al GitHub.
- **Bandeja al cerrar (`trayOnClose`):** en vez de salir, minimiza al icono del sistema con menú (últimas sesiones, instancias, cuenta, playlists, controles).
- **Presencia en Discord:** muestra qué hacés (menú, descargando, jugando) con reconexión automática.
- **Ocultar launcher al jugar:** libera ventana y recursos mientras Minecraft está abierto.
- **Iniciar con el sistema:** abre StepLauncher al prender la PC (solo si lo usás a diario).
- **Zona de peligro:** restablece una sección o todo a fábrica. Úsala cuando tocaste tanto que ya no sabés qué rompiste.

> [!TIP]
> Si algo anda raro tras toquetear, restablecé solo esa sección antes de borrar todo. El 90% se arregla ahí.

## Juego: RAM, Java y ventana

- **Verificación pre-lanzamiento:** compara archivos antes de abrir. Activada = menos crashes misteriosos.
- **Cuenta y modo offline:** qué perfil usar por defecto y si permitís offline (ver [Cuentas y Yggdrasil](./cuentas-yggdrasil)).
- **RAM (1 a 32 GB, tope real según tu PC):** vanilla 2-4 GB, con mods 4-6 GB. Nunca más de la mitad de tu RAM.
- **Java (`auto / sistema / mojang / manual`):** dejá `auto`. Solo usá manual con un JDK que conozcas y su ruta exacta.
- **GPU (`hwEnabled`, aceleración, tipo y preset):** en PC moderna dejalo activado; en laptops con doble gráfica elegí la dedicada.
- **Ventana:** pantalla completa o ancho/alto fijos.
- **Argumentos (`javaArgs / gameArgs`):** solo si sabés. Las "optimizaciones milagrosas" suelen romper.
- **Logs detallados:** agrega `--log-level debug`. Útil para reportar, ruidoso para jugar.

El detalle de versiones y Java está en [Java](./java) y [Lanzamiento](./lanzamiento).

## Descargas: hilos, velocidad y proxy

- **Preset (`mala / normal / buena`):** ajusta hilos, reintentos y esperas de una vez. Empezá en `normal`.
- **Paralelo (1 a 8, 4 por defecto):** más hilos = más rápido hasta saturar tu red o disco.
- **Límites (máx/mín Mbps):** techo para no matar tu red, piso para abortar conexiones muertas.
- **Descargar Java:** incluye el Runtime oficial. Apagarlo solo sirve si gestionás Javas a mano.
- **Proxy:** **solo para Minecraft**. El actualizador del launcher usa conexión directa a GitHub.
- **Reintentos, espera por stall y reintentos por stall:** 15 / 60 s / 10 de fábrica. Tocalos solo con red muy mala.
- **Verificar integridad:** SHA1 + reparación. Dejalo activado.
- **Caché (TTL por tipo):** manifiestos/versiones/modloaders 24 h, assets/Java 48 h. Botones **Refrescar** y **Eliminar caché** para forzar catálogo nuevo sin reinstalar.

El motor completo (pausa por rangos, `.part`, tandas adaptativas) está en [Descargas](./descargas).

## Almacenamiento: dónde vive todo

- **Modo de directorio (`normal / minecraft / portable / custom`):**
  - `normal`: carpeta de datos del sistema, lo estándar.
  - `minecraft`: fuerza diseño estilo `.minecraft` clásico.
  - `portable`: todo junto al ejecutable, ideal para llevarlo en USB.
  - `custom`: la ruta que elijas vos.
- **Separar directorio de juego (`separateGameDir`):** con `true` cada instancia guarda su juego en `<instancia>/game`; con `false` en la raíz de la instancia. En modo Minecraft se fuerza `false`.
- **Abrir carpeta:** abre `GameDir` o la instancia en tu explorador sin adivinar rutas.

> [!WARNING]
> No borres `shared/` a mano: rompés todas las instancias a la vez. Borrá versiones o instancias desde el launcher y limpiá caché desde Ajustes.

El mapa visual está en [Global e instancias](./instancias).

## Apariencia: tu launcher, tus reglas

Vista previa en vivo + confirmar: deslizadores, textos y colores previsualizan sin guardar; interruptores, selects y archivos guardan al tocar.

- **Fondos (`none / imagen / video / rotación`):** imagen única, video en loop muteado o lista rotando cada 10 a 300 s. **Oscurecer fondo** (velo 0 a 80%) para leer mejor.
- **Zoom (`50 a 200%`) e iconos (`80 a 130%`):** escala la interfaz sin romper layouts.
- **Fuentes:** títulos y UI por separado (`inter / lexend / sistema + importadas`), tamaños (títulos 12-28, textos 11-20) y sombras con color, blur y desplazamiento.
- **Colores:** acento, barra lateral, modal, dock, fondo, superficies, bordes y peligro, todos con alfa. El texto se adapta solo a claro/oscuro según tu modal.
- **Forma y movimiento:** bordes (`suave / redondo / cuadrado / custom`, grosor y radio), sombras, blur (fondo/modal/ambos), animaciones y velocidad (0 a 2x).
- **Avisos:** duración (2 a 10 s) y posición (`arriba-centro / abajo-centro / arriba-izquierda`) con botón **Probar**.
- **Menú:** orden de barra lateral, dock y ocultos con editor visual. `Ajustes` siempre visible para no encerrarte fuera.

Más ideas y música en [Personalización y música](./personalizacion-musica).

## Música: tu biblioteca sin salir

- **Música de fondo:** una pista (`audio/*`) con volumen 0 a 50% para el menú.
- **Carátulas:** estilo (`cuadrada / disco / enorme`), mostrar/ocultar, opacidad y modo de color (`vibrante / dominante / tenue / …`).
- **Biblioteca:** carpetas (solo selector nativo), escaneo (`apagado / al iniciar / cada hora / diario`), tamaño de página (10 a 100) y **Reescanear ahora**.
- **Formatos reales:** mp3, flac, m4a/m4b, ogg, opus, wav, aiff, wma y aac. Límite 5000 rutas por escaneo, índice incremental que solo reprocesa lo cambiado.

Guardá tu música en una carpeta estable (por ejemplo `Música/StepLauncher`): las playlists guardan rutas y si movés archivos hay que re-enlazar.

## Bandeja, actualizador y presencia (lo que no está en el modal)

- **Bandeja (tray):** un icono, clic muestra/oculta, doble clic enfoca, clic derecho abre menú con últimas 5 sesiones, últimas 5 instancias, cuenta activa, playlists favoritas y acciones (ventana, ajustes, descargas, web, GitHub, salir).
- **Actualizador:** directo a GitHub con `CHECKSUMS-SHA256`. En Windows descarga el `*-installer.exe` de tu arquitectura y aplica al cerrar; en Linux/macOS avisa y abre el release para instalación manual.
- **Presencia Discord:** IPC nativo con reconexión cada 3 s. Si falla 5 veces seguidas se suspende hasta que la reactives (no spamea).

Siguiente: [Personalización y música](./personalizacion-musica) para dejarlo lindo, y [Solución de problemas](./solucion-problemas) si algo no abre tras tocar ajustes.
