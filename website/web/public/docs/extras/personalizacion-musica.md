# Personalización y música

> Dejá el launcher a tu gusto (fondos, fuentes, colores, zoom, avisos) y escuchá tu biblioteca local sin salir de la app.

## Personalización con vista previa en vivo

Todo está en **Ajustes > Apariencia** y funciona con el patrón vista-previa + confirmación: deslizadores, textos y colores previsualizan al instante (`aplicar`), e interruptores, selects y archivos guardan al tocar. Sin botón de guardar olvidado: si no te gusta, revertís.

### Fondos

- **Tipos (`none / imagen / video / rotación`):** imagen única, video en loop muteado o lista de imágenes rotando.
- **Duración de rotación:** 10 a 300 segundos por fondo.
- **Oscurecer fondo (velo 0 a 80%):** baja el fondo para leer logs y listas largas.
- **Galería con dedup por URL:** no duplica el mismo fondo dos veces.

Consejo: fondo neutro + velo medio = texto legible y capturas limpias para compartir.

### Zoom, fuentes y colores

- **Zoom de interfaz (50 a 200%)** e iconos (80 a 130%): escala sin romper layouts. Ideal en pantallas chicas o 4K.
- **Fuentes por rol:** títulos y UI por separado (`inter / lexend / sistema + importadas`), con tamaño propio (títulos 12-28, textos 11-20) y sombra propia (color, blur 0-12, desplazamiento).
- **Slots de fuentes:** importás por nombre y tipo (`Normal / Destacada`), con paginado y vista previa.
- **Colores tematizables:** acento, barra lateral, modal, dock, fondo, superficies, bordes y peligro, todos con alfa. El texto se adapta solo a claro/oscuro según tu modal.
- **Forma:** bordes (`suave / redondo / cuadrado / custom`, grosor 0-4, radio 0-28), sombras sutiles y blur (fondo/modal/ambos).

Mantené contraste alto: texto claro sobre fondo oscuro cansado menos al leer logs largos.

### Movimiento y avisos

- **Animaciones con interruptor global:** apagalas si te distraen o si tu PC es justa (se respeta `data-anim="off"`).
- **Velocidad (0 a 2x):** más lento = más legible, más rápido = más snappy.
- **Avisos:** duración 2 a 10 s y posición (`arriba-centro / abajo-centro / arriba-izquierda`) con botón **Probar** para ver los cuatro tipos (`éxito / info / aviso / peligro`).
- **Menú a tu medida:** orden de barra lateral, dock y ocultos con editor visual. `Ajustes` siempre queda visible para no encerrarte fuera. Podés apagar el widget de noticias si te distrae (también corta su fetch).

> [!TIP]
> La personalización es solo visual: no toca versiones, mundos ni Java. Personalizá tranquilo sin respaldar.

## Música: biblioteca local de verdad

El panel de música no es un reproductor de fondo: es una **biblioteca local** con índice persistente (`index_v2`, ~1 MB cada 5000 pistas) y escaneo incremental (solo reprocesa lo que cambió de tamaño o fecha).

### Formatos y límites reales

- **Formatos:** mp3, flac, m4a/m4b, ogg, opus, wav, aiff, wma y aac.
- **Límite:** 5000 rutas por escaneo, 3 workers en paralelo, timeout generoso por archivo.
- **Carátulas:** deduplicadas por hash, thumbnails de 512 px para que la lista vuele.
- **Búsqueda:** por título, artista, álbum o ruta, con paginado 20/50/100.

Si un archivo no suena, convertilo a MP3 y reescaneá. Evitá carpetas temporales o USB que se desconectan: las playlists guardan rutas.

### Secciones del panel

| Sección | Qué hacés |
|---|---|
| **Inicio** | Resumen con carátula grande, paleta extraída de la cover y stats (pistas, listas, cola) |
| **Música** | Lista paginada con búsqueda, carátulas y paginación |
| **Biblioteca** | Playlists con grid de carátulas, edición y selector visual para agregar sin escribir rutas |
| **Ahora suena** | Carátula enorme, progreso y cola lateral paginada |
| **Cola** | Lista numerada con reorden y limpieza |

**Reproductor (`PlayerBar`):** anterior/siguiente, ±10 s, aleatorio/bucle, volumen con popup y mini-cola en fondo/biblioteca.

### Ajustes > Música que sí importan

- **Música de fondo:** una pista para el menú con volumen 0 a 50%.
- **Carátulas:** estilo (`cuadrada / disco / enorme`), mostrar/ocultar, opacidad y modo de color.
- **Biblioteca:** carpetas (selector nativo), auto-escaneo (`apagado / al iniciar / cada hora / diario`), tamaño de página y **Reescanear ahora**.

Guardá todo en una carpeta estable como `Música/StepLauncher` y dejá el auto-escaneo en `al iniciar` si agregás música seguido.

## Rendimiento

- En PCs justas: desactivá fondos animados y blur, bajá el zoom y apagá animaciones.
- Si el audio se entrecorta, cerrá apps con audio en modo exclusivo (DAWs, capturadoras).
- Nada de esto toca tus instancias: personalizar y escuchar no rompen mundos.

Siguiente: [Ajustes](./ajustes) para ver las seis secciones completas, y [Web y comunidad](./web-comunidad) para skins 3D y amigos.
