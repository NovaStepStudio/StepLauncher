# Personalización y música

> Dejá el launcher a tu gusto (fondos, fuentes, colores, zoom, avisos) y poné una pista de fondo en bucle mientras navegás el menú.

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

## Música de fondo: una pista en bucle

La música de StepLauncher es ambiente del menú, no un reproductor completo: **una sola pista en bucle, sin biblioteca, sin cola y sin carátulas**.

### Cómo se activa

1. Andá a **Ajustes > General > Música de fondo**.
2. Activá la opción y elegí tu archivo de audio. El launcher lo copia a `cache/audio/` de tu carpeta de datos.
3. Ajustá el **volumen (0 a 50 %)**, independiente del juego.

Al terminar el arranque, la pista entra con fundido progresivo y sigue mientras el menú está abierto. Cuando jugás, manda el audio de Minecraft.

> [!TIP]
> Si el archivo no suena en tu sistema, probá con MP3: es el formato que mejor se comporta en Windows, Linux, macOS y Android. El launcher no escanea carpetas ni lleva una biblioteca: una pista, en bucle, y nada más.

## Rendimiento

- En PCs justas: desactivá fondos animados y blur, bajá el zoom y apagá animaciones.
- Si el audio se entrecorta, cerrá apps con audio en modo exclusivo (DAWs, capturadoras).
- Nada de esto toca tus instancias: personalizar y escuchar no rompen mundos.

Siguiente: [Ajustes](./ajustes) para ver las seis secciones completas, y [Web y comunidad](./web-comunidad) para skins 3D y amigos.
