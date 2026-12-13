# StepLauncher 2.7.0 — Panel de mods y lista de contenido

Resumen de la versión: el botón **Mods** del menú principal ya abre su propio
panel funcional, que lista, enciende o apaga y borra el contenido instalado
(mods, paquetes de recursos, shaders) en el juego global o en cada instancia,
abriendo cada archivo en el explorador con un toque. Su navegador además busca
contenido real en **Modrinth** (mods, shaders, texturas y modpacks) con filtros,
orden y un selector de resultados por página (hasta 100). También se liberan las
notas de la 2.7.0 en el centro de noticias, ahí donde vive el changelog por
versión.

## Contenido de esta version

- [Panel de mods](#panel-de-mods)
- [Descargas](#descargas)
- [Cuentas](#cuentas)
- [Instancias](#instancias)
- [Java](#java)
- [Motor de ejecucion StepRuntime](#motor-de-ejecucion-stepruntime-android)
- [La aplicacion en si](#la-aplicacion-en-si)
- [Notas para el usuario](#notas-para-el-usuario)
- [Documentación y repositorio](#documentacion-y-repositorio)

## Panel de mods

### 1. Botón Mods del menú ya es funcional

#### Que cambio

- El boton `mods` de `MENU_REGISTRY` ya no lleva el estado fijo `soon`; sí
  necesita internet, porque abre el navegador de Modrinth, así que sin red
  muestra el aviso de sin conexión y no abre.
- El boton deja de estar oculto de fabrica: aparece en la barra lateral
  por defecto, junto a Instancias, Capturas, Registros y Ajustes.
- La entrada del menu ahora abre el panel del dominio `Mods/`, igual que
  Instancias o Capturas, bajo demanda (defineAsyncComponent).

#### Por que

- El panel existe ya y funciona, por tanto el botón de "Pronto" mentía:
  confundía al usuario que veía que el lobby mostraba el boton pero no
  hacía nada (se desactivaba en lugar de abrirse).
- Sin `needsNet: true` el boton abriria el navegador de Modrinth sin red y el
  panel solo mostraria el error de conexion; el contenido ya instalado se
  gestiona en **Mods instalados**, que sigue funcionando sin internet.

#### API afectada

- `MainMenu/MainMenu.ts`: estado `modsOpen`, handlers en `onSelectSection`,
  `onDockAction` y cierre `closeMods`.
- `MainMenu/MainMenu.vue`: montaje de `ModsPanel`.
- `MainMenu/Layout.ts`: entrada `mods` sin estado fijo, con `needsNet: true`
  y fuera de `defaultHidden`.
- `Common/Composables/RichPresence.ts` y `internal/App/App.go`: sección
  nueva `mods`.

#### Comportamiento anterior/nuevo

- **Antes**: el boton mostraba el badge "Pronto", se quedaba oculto y al
  pulsarlo no pasaba nada.
- **Ahora**: al pulsar se abre el panel de mods; el boton se emplea como un
  acceso normal, movible entre barra lateral y dock. Sin internet el boton se
  apaga con el aviso de sin conexion, y el contenido ya instalado se sigue
  gestionando desde **Mods instalados**.

### 2. Panel de mods básico: contenido instalado gestionable

#### Que cambio

- Nuevo dominio frontend `frontend/src/Mods/` con su `ModsPanel`,
  `ModsContentList` y hojas SCSS propias.
- El panel permite elegir destino (juego global o una instancia del
  launcher) y lista lo que haya instalado agrupado por tipo (mods, paquetes
  de recursos, shaders, config).
- Cada fila permite encender o apagar el contenido, borrarlo en dos toques
  (el primero arma, el segundo borra) y abrir la carpeta en el explorador.
- El resumen del destino muestra número total, tipos y piezas apagadas.

#### Por que

- Existía el servicio (`ModsService`) y la pestaña "Mods" del detalle de
  una instancia, pero no una puerta de entrada única en el menú para gestionar
  todo el contenido global, ni lo instalado en varias instancias desde un solo
  sitio.
- Con el mismo flujo del panel de instancias el usuario no tiene que abrir
  carpeta por carpeta ni recordar dónde guardó un mod.

#### API afectada

- Puente nativo nuevo `frontend/src/Common/NativeWails/Mods.ts` con
  `listInstalledContent`, `setInstalledContentEnabled`,
  `deleteInstalledContent` y `revealInstalledContent`.
- `Common/NativeWails/Index.ts`: reexporta el nuevo puente.
- `Common/NativeWails/Instance.ts`: la pestaña de mods de una instancia ahora
  reutiliza el mismo puente (se quita la duplicación del binding anterior).
- `Common/NativeWails/Mods.ts`: también publica `CONTENT_KIND_LABELS`,
  adoptado por la pestaña de instancia para no duplicar etiquetas.
- `Common/Format.ts`: formato transversal de bytes, reexportado por
  `Instances/Format.ts`.

#### Comportamiento anterior/nuevo

- **Antes**: el usuario gestiona el contenido por instancia, en su propia
  carpeta o desde la pestaña del detalle.
- **Ahora**: el usuario abre Mods desde el menú, elige global/instancia y
  gestiona todo desde aquí.

### 3. Presencia de Discord: "Gestionando mods"

#### Que cambio

- Se añade la sección `mods` al tipo `RichPresenceSection` del puente,
  apuntando al backend.
- `internal/App/App.go`: constante `presenceSectionMods = "mods"` y el caso
  `presenceSectionMods` en `presenceSectionState`, que devuelve "Gestionando
  mods".

#### Por que

- Mantener el texto en disco del backend (regla del proyecto: el texto visible
  de la presencia, nunca en el frontend).

#### Como verificar

- Abrir el panel de Mods y revisar el estado de Discord, que debe leer
  "Gestionando mods".

### 5. Navegador de mods de ejemplo: filtros, detalle y galería propia

#### Que cambio

- El panel suma un navegador de contenido de ejemplo (10 mods ficticios
  `EXAMPLE_MODS` en `Mods/Types.ts`): barra de búsqueda, orden, contador de
  resultados, vistas Grilla/Filas y paginador numérico `‹ 1 2 3 ›`.
- Filtros expandibles en la barra lateral (Categoría y Loader).
- Cada mod abre una subpantalla de detalle (`Mods/Components/ModDetail/`)
  con pestañas "Descripción - Galería - Historial de Cambios - Versiones".
- Historial de Cambios y Versiones paginan con paginador numérico propio
  (4 entradas por página, la página se reinicia al cambiar de pestaña).
- La pestaña Galería reutiliza la galería compartida del dominio
  Screenshots (`ShotGallery`): misma barra de filtros, paginador y visor.
  El visor acepta una prop opcional `staticImages` (id → URL) para ítems
  sin archivo en disco; "Aplicar como fondo" avisa de que no está
  disponible en demo.
- La galería va SIN imágenes de ejemplo: cada miniatura es un bloque plano
  neutro (data-URI mínima, sin asset), y se eliminó la carpeta
  `assets/mods-demo/` con las 10 escenas SVG que se habían creado.
- En modo incrustado la rejilla de la galería NO usa `UiMotion`: las
  celdas son divs planos, así que la entrada no tiene cascada ni solapes.
  La galería incrustada es una grilla compacta y centrada: ancho máximo
  de 54rem y 4 columnas fijas (8 por página = dos filas de 4; 2 columnas
  en ventana estrecha), con lo que nunca queda una fila estirada, ni
  desborda, ni queda pegada a un lado del panel.

#### Por que

- El detalle de un mod necesita ficha completa (descripción, imágenes,
  historial y versiones) antes de conectar el servicio real; la galería
  compartida evita duplicar paginación y visor.
- Las escenas SVG demo desfiguraban la galería y el motion escalonado
  hacía que las tarjetas entraran en cascada, solapándose entre sí y
  desbordando la fila: la decisión final es una rejilla plana, sin
  imágenes de ningún tipo, hasta que lleguen las capturas reales del mod.

#### API afectada

- `Mods/Types.ts`: `ModItem`, `ModDetailTab`, `ModDetailExampleVersion`,
  `EXAMPLE_MODS` y etiquetas de categorías.
- `Mods/ModsPanel.vue` + `ModsPanel.ts`: estado del navegador, filtros,
  orden, vistas, paginador y `selectedMod` (abre/cierra el detalle).
- `Mods/Components/ModCard/`: tarjeta de resultado para grilla y filas.
- `Mods/Components/ModDetail/`: detalle con pestañas e historia del
  indicador deslizante.
- `Screenshots/Components/ShotGallery/`: props nuevas `staticImages`,
  celda plana en modo `embedded` y reglas incrustadas en su SCSS.
- `Screenshots/Components/ScreenshotViewer/`: prop `staticImages` y aviso
  de demo en "Aplicar como fondo".

#### Comportamiento anterior/nuevo

- **Antes**: el botón Mods solo listaba contenido instalado; no había
  buscador, ni ficha de detalle, ni galería.
- **Ahora**: quedó un navegador de ejemplo con filtros y paginación (el
  punto 6 lo conecta a Modrinth); el detalle muestra las cuatro pestañas, la
  galería comparte la de Screenshots (grilla plana, sin imágenes demo) y el
  visor abre las entradas con navegación y zoom.

### 6. Navegador conectado a Modrinth y selector de resultados por página

#### Que cambio

- El navegador deja de usar la lista `EXAMPLE_MODS` y consulta la búsqueda
  pública de Modrinth (`GET https://api.modrinth.com/v2/search`).
- La búsqueda, el filtro de categoría y loader, el orden y la paginación se
  resuelven en el servidor con facets (`project_type` y `categories`).
- Cada tarjeta usa datos reales: título, autor u organización, descripción,
  descargas, seguidores (mostrados como likes), última versión de Minecraft
  compatible e icono remoto del proyecto.
- Nuevo selector "Por página" con 12, 24, 48 y 100 resultados; 24 por
  defecto. El 100 es el máximo que acepta la API de Modrinth.
- El listado muestra estados de carga, error con botón "Reintentar" y vacío;
  las peticiones anteriores se cancelan y las respuestas viejas se descartan.
- El buscador espera 350 ms entre pulsaciones para no lanzar una petición por
  tecla.

#### Por que

- El navegador mostraba diez tarjetas ficticias; el usuario necesita el
  catálogo real de Modrinth y más resultados sin recargar la aplicación.
- El selector permite ajustar la densidad del listado y aprovechar el máximo
  de 100 elementos por página que admite el servicio.

#### API afectada

- `Mods/Modrinth.ts`: cliente nuevo de búsqueda, construcción de facets,
  normalización de resultados y `searchModrinth`.
- `Mods/ModsPanel.ts` y `Mods/ModsPanel.vue`: estado asíncrono, paginación de
  servidor, selector de tamaño de página y estados de carga/error.
- `Mods/Types.ts`: `ModItem` con `slug`, `iconUrl` y los campos reales que
  devuelve la búsqueda.
- `Mods/Components/ModCard/`: icono remoto del proyecto y loader múltiple.
- `Mods/Components/ModDetail/`: la descripción usa el resumen real.
- `Mods/Index.ts`: exports del cliente y de las opciones nuevas.

#### Comportamiento anterior/nuevo

- **Antes**: diez tarjetas de ejemplo, paginación local de seis elementos y
  contador estático.
- **Ahora**: catálogo real de Modrinth, filtros y orden del servidor, total
  real de resultados y 12, 24, 48 o 100 mods por página.

#### Como verificar

- Abrir Mods desde el menú y esperar el listado: deben verse proyectos reales,
  con su icono y el contador total de resultados.
- Buscar "sodium", alternar entre Mods, Shaders, Texturas y ModPacks, filtrar
  por Fabric o Forge y cambiar el orden.
- Elegir "100 por página": la petición usa `limit=100` y el paginador recorre
  el total real que reporta Modrinth.
- Desconectar la red y usar "Reintentar": debe mostrarse el aviso de error.

### 7. Barra lateral, tarjetas y ficha real de Modrinth

#### Que cambio

- La barra lateral del navegador pasa a un panel único: cabecera con "Limpiar"
  (deshabilitado mientras no haya filtros), mosaico 2×2 de tipos (Mods,
  Shaders, ModPacks y Texturas) con icono y marca de selección, chips de loader
  (Todos, Vainilla, Forge, Fabric, NeoForge, Quilt y LegacyFabric) y una nota
  que recuerda que la búsqueda se aplica en vivo.
- Se elimina el acordeón `expanded`: todos los filtros quedan visibles sin
  desplegar secciones.
- La barra de herramientas agrupa el buscador, los selectores de orden y "Por
  página" y el conmutador Grilla/Filas; debajo se muestra el rango visible
  ("Mostrando 1–24 de …") y el contador de filtros activos. Al cambiar de
  página el listado vuelve arriba.
- Las tarjetas se rediseñan en grilla y filas: icono remoto mayor, título y
  autor, chip de categoría, resumen a tres líneas (una en filas), meta con
  loader y última versión de Minecraft, pie con descargas y seguidores, y las
  acciones "Ver más" e "Instalar".
- La ficha del mod abre con el contenido real de Modrinth:
  `GET /v2/project/{id|slug}` para descripción, galería, licencia, fechas,
  entornos, categorías y enlaces; `GET /v2/project/{id|slug}/version` (con
  `include_changelog=true`) para el historial y las versiones.
- La descripción y los changelogs se convierten de Markdown a HTML saneado
  (`marked` + `DOMPurify`) antes de pintarse; los enlaces relativos se
  resuelven contra modrinth.com y se abren en el navegador del sistema.
- La pestaña Galería usa las imágenes reales del proyecto (miniatura y tamaño
  completo) con la galería compartida de Screenshots, sin filtros, sin
  fecha/tamaño y sin "Aplicar como fondo".
- El historial de cambios real pagina de cuatro en cuatro y las versiones de
  seis en seis, con canal (estable/beta/alfa), loaders, versiones de Minecraft,
  archivo principal, fecha, "Ver" y "Descargar" (abre el archivo de Modrinth
  en el navegador).
- La ficha lateral muestra descargas, seguidores, fecha de publicación y
  actualización, licencia, compatibilidad (loaders, categorías, versiones de
  Minecraft, entorno cliente/servidor) y enlaces externos.
- La ficha y las versiones se cachean en memoria durante la sesión; al cambiar
  de mod se cancela la petición anterior.

#### Por que

- La barra lateral con secciones plegadas escondía filtros y el listado se veía
  plano: el usuario necesita ver de un vistazo qué puede filtrar y cuántos
  filtros tiene puestos.
- El detalle mostraba solo el resumen de la búsqueda y una galería vacía; el
  contenido real (descripción, capturas, historial y versiones) ya está
  disponible en la API pública de Modrinth.

#### API afectada

- `Mods/Modrinth.ts`: `fetchModrinthProject`, `fetchModrinthVersions`,
  `modrinthLoaderLabel`, `modrinthProjectUrl` y cachés de sesión.
- `Mods/Markdown.ts`: render saneado y resolución de URLs de Modrinth.
- `Mods/Types.ts`: `ModProject`, `ModVersion`, `ModVersionFile`,
  `ModGalleryImage` y `ModVersionType`.
- `Mods/ModsPanel.ts` + `ModsPanel.vue`: panel único de filtros, contador y
  rango de resultados, limpieza y scroll al paginar.
- `Mods/Components/ModCard/`: estructura `main`/`footer` para grilla y filas.
- `Mods/Components/ModDetail/`: carga real, pestañas con recuentos, markdown,
  galería, historial y versiones.
- `Screenshots/Components/ShotGallery/` y `ScreenshotViewer/`: props
  `staticFullImages`, `showMeta` y `allowBackground`.
- `AnimatedIcons.d.ts`: declaraciones de `ExternalLink.vue`, `Filter.vue` y
  `Rows3.vue`.
- `frontend/package.json` + `bun.lock`: `marked` y `dompurify`.

#### Comportamiento anterior/nuevo

- **Antes**: filtros plegados en secciones, tarjetas con el resumen y el
  detalle con texto de ejemplo, galería sin imágenes y versiones ficticias.
- **Ahora**: todos los filtros visibles, tarjetas con identidad y métricas
  reales, y detalle con la ficha, la galería, el historial y las versiones
  reales de Modrinth.

#### Como verificar

- Abrir Mods, probar el mosaico de tipos y los chips de loader, comprobar que
  "Limpiar" se habilita con cualquier filtro y que el rango y el contador
  cambian.
- Cambiar entre Grilla y Filas y ver que las tarjetas se adaptan sin
  desbordar.
- Abrir "Sodium" (o cualquier proyecto con galería y changelog): la descripción
  debe ser la de Modrinth, la galería debe abrir el visor con la imagen
  completa, el historial debe paginar y las versiones deben mostrar sus
  archivos.
- Pulsar "Abrir en Modrinth", "Ver" y "Descargar": deben abrir el navegador
  del sistema.

### 8. Filtros en versiones, color predominante y mejoras visuales

#### Que cambio

- Las pestañas del detalle se ocultan automáticamente cuando un proyecto no
  tiene galería, historial o versiones (salvo mientras cargan los datos).
- El apartado de Versiones suma una barra de filtros (búsqueda, versión de
  Minecraft, loader y canal) y un selector del número a cargar (6, 12, 24 o
  50), con contador de resultados filtrados.
- Las tarjetas extraen un color predominante de su icono y lo aplican como
  tinte muy suave de fondo y borde (componente reutilizable
  `Common/Components/DominantColor`).
- La barra lateral rehace el apartado de loaders como una cuadrícula uniforme de
  pastillas y centra las tarjetas de tipo de contenido.
- La ficha se adapta en pantallas estrechas y la barra de versiones colapsa en
  una sola columna.

#### Por que

- El detalle mostraba pestañas vacías para proyectos incompletos y las versiones
  no se podían acotar; el usuario pide seleccionar la versión exacta del juego.
- El tintado suave del icono refuerza la identidad visual de cada tarjeta sin
  molestar al texto.

#### API afectada

- `Mods/Components/ModDetail/ModDetail.ts`: filtros del apartado de versiones y
  pestañas condicionales.
- `Mods/Components/ModDetail/ModDetail.vue`: barra de filtros y estados vacíos.
- `Mods/Components/ModCard/ModCard.ts` y `.vue`: tinte por color predominante.
- `Common/Components/DominantColor/`: composable y componente renderless nuevos.
- `Mods/Styles/ModsPanel.scss` y `Mods/Components/ModDetail/Styles/ModDetail.scss`:
  cuadrícula de loaders y diseño responsive.

#### Como verificar

- Abrir un proyecto y cambiar a Versiones: filtrar por versión de Minecraft,
  loader y canal, y cambiar el número por página.
- Abrir un proyecto sin galería: la pestaña "Galería" no debe aparecer.
- Ver que las tarjetas adoptan un tinte suave derivado de su icono.

### 9. Instalación real desde el navegador de mods

#### Que cambio

- El botón `Instalar` de la tarjeta abre el detalle; el botón `Instalar` de
  cada versión descarga en el backend (global) usando `ModsService.InstallModContent`.
- Se añadió el puente `installModContent` en `Common/NativeWails/Mods.ts`
  (respetando el patrón, sin importar `@wailsjs` fuera de ese dominio) y se
  expuso en el barrel.
- Los hashes SHA1/SHA512 de los archivos de Modrinth se guardan en los tipos de
  versión para verificarse al descargar.
- Un suscriptor en `ModsPanel` informa con aviso cuando la instalación termina
  o falla.

#### Por que

- El navegador ya resolvía el catálogo real de Modrinth, pero no instalaba
  nada; falta convertirlo en flujo completo.

#### API afectada

- `Mods/Modrinth.ts`, `Mods/Types.ts`: hashes por archivo.
- `Mods/Components/ModDetail/ModDetail.ts`: instalación real por versión.
- `Mods/Components/ModCard/ModCard.ts`/`.vue`: instalar abre el detalle.
- `Common/NativeWails/Mods.ts` y `Index.ts`: puente de instalación.

#### Como verificar

- Abrir un mod con versiones y pulsar `Instalar` en una versión: debe aparecer
  "Instalación iniciada" y el archivo debe llegar a la carpeta `mods` global.

### 10. Gestión de mods instalados: ficha de detalle a estilo Modrinth

#### Que cambió

- La vista de detalle de un mod instalado deja de ser una cuadrícula de
  tarjetas de metadatos sueltos y pasa a un diseño de dos columnas como la del
  navegador de Mods: bloque «Acerca de…» a la izquierda y barra lateral con las
  tarjetas «Ficha», «Compatibilidad», «Acciones» y «Enlaces».
- Cada campo o sección solo se pinta si tiene datos guardados localmente
  (Tamaño, Versión, Loader, Estado, categorías, descripción, enlaces). Sin
  metadatos de Modrinth, la ficha queda en Tamaño y Estado y no aparece ninguna
  tarjeta vacía.
- En la cabecera se añade icono ampliado, subtítulo con archivo y tamaño,
  indicador de Activo/Apagado y botón «Ver en Modrinth (más actualizado)» (solo
  si hay slug o ID de proyecto).
- Las acciones de Activar/Desactivar, «Abrir carpeta», «Borrar» y «Abrir
  navegador de Mods» se concentran en la barra lateral; la acción de Modrinth
  conserva la redirección a la ficha pública.

#### Por qué

- El detalle anterior mostraba campos vacíos o poco útiles (Project ID, Slug,
  Título guardado) en una rejilla uniforme, que contrastaba con el diseño de la
  ficha de Mods.
- Solo se dispone de los metadatos guardados en el instalador (`title`,
  `modrinthTitle`, `description`, `categories`, `modrinthLoader`,
  `modrinthVersion`, `slug`, `projectId`, `size`, `enabled`, `name`), así que
  pintar huesos vacíos no aporta.

#### API afectada

- `ModManager/ModManagerPanel.ts`: `detailTitle`, `detailSubtitle`,
  `detailDescription`, `detailFacts`, `canOpenModrinth`, `openModrinth`.
- `ModManager/ModManagerPanel.vue`: cabecera condicionada, grilla de detalle y
  tarjetas laterales.
- `ModManager/Styles/ModManagerPanel.scss`: estilos del detalle reescritos para
  la grilla dos columnas, panel lateral y responsive.

#### Comportamiento anterior/nuevo

- **Antes**: detalle con casillas de metadatos en forma de rejilla (Estado,
  Tamaño, Título guardado, Descripción, Categorías, Loader, Versión, Slug,
  Project ID) y botones revueltos.
- **Ahora**: cabecera tipo ModDetail + columna de descripción + sidebar con
  solo los datos y acciones existentes.

#### Cómo verificar

- Abrir Gestión de mods, entrar al detalle de un mod con metadatos y ver que la
  descripción y las tarjetas de la sidebar coinciden con los datos guardados;
  probar un mod sin metadatos y comprobar que no aparecen campos vacíos.

### 11. Progreso real al instalar un modpack

#### Qué cambió

- `Mods/Components/InstallModal`: el modal deja de cerrarse al confirmar el
  destino. Para los modpacks pasa a una segunda vista con el mensaje de la fase
  actual, una barra de progreso (determinada o de barrido si aún no hay total),
  la etiqueta de la fase y el porcentaje.
- `Mods/Components/InstallModal/InstallModal.ts`: nuevos tipos
  `InstallProgress`/`InstallProgressState`, prop `progress` y cálculos
  `progressPercent`, `progressIndeterminate` y `progressPhaseLabel`. El modal no
  se puede cerrar mientras la instalación está en marcha.
- `Mods/Components/ModDetail/ModDetail.ts`: se suscribe a `onBackendEvent`,
  filtra los eventos `modpack_*` por la sesión que abrió el modal y vuelca
  `phase`, `message`, `progress`, `total`, `instance` y `error`. Al recibir
  `modpack_installed` muestra la instancia creada; con `modpack_error` muestra
  el motivo real del fallo.
- `Common/NativeWails/Download.ts`: los eventos `modpack_resolving`,
  `modpack_downloading`, `modpack_installing`, `modpack_installed` y
  `modpack_error` se suman a `onBackendEvent` para que la UI no tenga que
  importar `@wailsio/runtime` fuera del puente.
- La salida del detalle (`requestBack`) queda bloqueada mientras el modpack se
  está instalando, igual que el cierre del modal.

#### Por qué

- Al instalar un modpack no había ninguna pantalla que enseñara qué se estaba
  descargando, cuánto faltaba o si el proceso avanzaba: el modal se cerraba y
  solo quedaba un aviso genérico de "instalación iniciada".

#### API afectada

- `InstallModal` recibe `progress` (nulo mientras se elige destino).
- El backend sigue emitiendo los mismos eventos `modpack_*`; no cambia su
  contrato, solo se consumen en el detalle.

#### Comportamiento anterior/nuevo

- **Antes**: confirmar el destino cerraba el modal y el progreso del modpack no
  se veía en ningún sitio.
- **Ahora**: el mismo modal muestra la descarga del `.mrpack`, la versión de
  Minecraft, el modloader, los archivos del manifiesto y los overrides, con su
  porcentaje y el mensaje real de cada fase. Al terminar indica la instancia
  creada y permite cerrar; si falla, muestra el error del backend.

#### Cómo verificar

- Instalar un modpack con destino "Crear instancia" y comprobar que el modal
  cambia a progreso, que los mensajes y el porcentaje avanzan, que no se puede
  cerrar durante la instalación y que al final aparece la instancia creada.

### 12. Selector de destino ajustado a su texto

#### Qué cambió

- `ModManager/Styles/ModManagerPanel.scss`: la barra de filtros de "Mods
  instalados" pasa de `1fr 2fr 160px` a `max-content minmax(0, 1fr) max-content`
  y el bloque del destino limita su ancho a `20rem`.

#### Por qué

- El selector de destino ocupaba media barra aunque su texto fuera corto,
  dejando el buscador comprimido sin necesidad.

#### API afectada

- Ninguna: cambio visual del panel de gestión.

#### Comportamiento anterior/nuevo

- **Antes**: el selector "Destino" se estiraba con una columna fija enorme.
- **Ahora**: ocupa solo lo que mide su texto (con un máximo razonable) y el
  buscador se queda con el espacio libre.

#### Cómo verificar

- Abrir "Mods instalados" con destinos de distinto largo (global, una instancia
  con nombre corto y otra con nombre largo) y comprobar que el selector se
  ajusta sin comerse el buscador.

### 13. Selector de proveedor (Modrinth / CurseForge) y filtro por versión de Minecraft

> Retirado en esta misma versión: CurseForge queda anunciado como "Próximamente"
> y su integración se elimina (ver **15**).

#### Qué cambió

- Nuevo selector de proveedor en la barra lateral de Mods, con el logo de cada
  catálogo: **Modrinth** (se sigue consultando su API pública desde el WebView)
  y **CurseForge** (su API exige clave y no permite CORS: la sirve el backend).
- Nuevo filtro "Versión de Minecraft" con todas las versiones estables del
  manifiesto oficial de Mojang, un interruptor "Mostrar snapshots" y la versión
  elegida como filtro real de la búsqueda (`versions:` en Modrinth,
  `gameVersion` en CurseForge).
- `internal/Game/Mods/CurseForge.go`: cliente de la API de CurseForge
  (búsqueda, ficha, descripción, archivos y URL de descarga) que traduce la
  clase de contenido, el loader y el orden del panel a los enums de la API.
- `internal/App/Services/curseforge.go` y su registro en `main.go`: servicio
  Wails que expone el catálogo al frontend. La cabecera `x-api-key` se queda en
  el backend (nunca viaja al WebView) y las peticiones usan el cliente HTTP del
  motor, así que respetan el proxy y el límite de red de Ajustes > Red.
- `frontend/src/Mods/CurseForge.ts`, `MinecraftVersions.ts` y
  `Common/NativeWails/CurseForge.ts`: forwarder nativo y normalizadores al mismo
  modelo que Modrinth (`ModItem`, `ModProject`, `ModVersion`), más el catálogo
  de versiones del juego.
- `ModDetail` elige proveedor para cargar proyecto y versiones, renderizar la
  descripción (CurseForge la entrega en HTML y se sanea), pintar la galería,
  los enlaces y el botón de abrir la ficha en el navegador.

#### Por qué

- CurseForge es el otro catálogo mayoritario de Minecraft y muchos autores solo
  publican allí.
- Elegir la versión de Minecraft antes de buscar evita abrir fichas de mods que
  no sirven para la versión que se está jugando.

#### API afectada

- Nueva: `CurseForgeService` (`Search`, `Project`, `Files`, `DownloadURL`) y su
  binding `@wailsjs/internal/App/Services/curseforgeservice`.
- `internal/Game/Mods/CurseForgeKey.go`: la clave de aplicación de CurseForge va
  embebida en el binario (decisión del owner; no hay backend propio que la
  custodie) y `STEPLAUNCHER_CURSEFORGE_KEY` la sustituye para probar sin
  recompilar. Sigue sin llegar nunca al WebView.
- `searchModrinth` acepta ahora `gameVersion` y añade el facet `versions:`.
- `ModItem` y `ModProject` incorporan el campo `provider`.

#### Comportamiento anterior/nuevo

- **Antes**: solo Modrinth, sin filtro por versión de Minecraft.
- **Ahora**: dos catálogos intercambiables y filtro por versión. Al cambiar de
  proveedor el panel ajusta los filtros que no existen en el otro (CurseForge
  no ofrece LegacyFabric) y el tope de página (CurseForge corta en 50).
- Los modpacks de CurseForge (`.zip` con `manifest.json`) todavía no se
  expanden: la ficha mantiene la descarga manual en la pestaña Versiones en vez
  de fallar a medio instalar.
- Si CurseForge responde `403`, el cliente reintenta una vez con un parámetro
  extra: su CDN cachea los 403 por cadena de consulta y una petición con la
  clave equivocada puede dejar la copia envenenada para todos.

#### Cómo verificar

- Abrir Mods, cambiar a CurseForge y buscar (por ejemplo "jei"): salen tarjetas
  con autor, descargas y última versión compatible; al abrir una ficha se
  cargan descripción, galería y versiones reales.
- Elegir `1.20.1` en "Versión de Minecraft" y comprobar que ambos proveedores
  devuelven solo contenido compatible; activar "Mostrar snapshots" para que
  aparezcan versiones como `24w14a`.
- Instalar un mod de CurseForge en una instancia: el archivo se descarga
  verificado por SHA-1 y la metadata queda guardada junto al mod.
- `go test ./internal/Game/Mods/ -run CurseForge` y, con red,
  `STEPLAUNCHER_CURSEFORGE_LIVE=1 go test ./internal/Game/Mods/ -run CurseForgeLive`.

### 14. Relaciones, historial real y estrellas en CurseForge

> Retirado en esta misma versión: la integración de CurseForge se desactivó y el
> proveedor queda anunciado como "Próximamente" (ver **15**). Lo que sigue es el
> historial de cómo se construyó.

#### Qué cambió

- `internal/Game/Mods/CurseForge.go`: dos endpoints nuevos del catálogo.
  `Relations` resuelve el archivo principal del proyecto (`mainFileId`) y sus
  dependencias con una sola petición en lote (`POST /v1/mods`), devolviéndolas
  ordenadas por importancia con su etiqueta (`Requiere`, `Opcional`,
  `Herramienta`, `Incompatible`…). `FileChangelog` trae el changelog HTML de un
  archivo concreto.
- El cliente pasa a tener un `call` común para GET y POST, así el reintento
  anti-caché de los `403` vale también para la petición en lote.
- Ficha de CurseForge: pestaña **Relaciones** (solo aparece cuando el proyecto
  declara dependencias), agrupada por etiqueta, con icono, autor, resumen y un
  botón "Ver ficha" que abre ese proyecto dentro del mismo panel.
- Ficha de CurseForge: el **Historial de Cambios** deja de estar vacío. Al
  cargar las versiones se piden en paralelo los changelogs de las 8 más nuevas,
  se sanean como HTML y se cachean por archivo.
- El contador de "me gusta" de CurseForge se pinta con estrella y se rotula
  "estrellas" (tarjeta, subtítulo y ficha lateral). Modrinth mantiene corazón y
  "seguidores".
- El filtro de loaders de la barra lateral pasa de grilla 2×2 a filas con el
  icono de cada loader (los mismos assets que Descargas) y "Todos" con su icono.
- El encabezado de la ficha y el botón externo ya no dicen siempre "Modrinth":
  usan el nombre del proveedor abierto.
- El buscador espera 500 ms desde la última tecla y descarta la petición si el
  texto normalizado no cambió (espacios o acentos incluidos).

#### Por qué

- CurseForge publica las dependencias de cada archivo y su web las muestra en
  una pestaña propia: sin ellas, instalar un mod que necesita otro termina en
  un juego que no arranca.
- Los changelogs de CurseForge llegan por archivo y antes se ignoraban, así que
  el historial desaparecía en la ficha.
- Los loaders se leen mejor en columna y con su logo: la grilla de dos columnas
  cortaba nombres largos como "LegacyFabric".

#### API afectada

- Nuevas: `CurseForgeService.Relations(modID)` y
  `CurseForgeService.FileChangelog(modID, fileID)`, con sus bindings.
- `ModDetailTab` incorpora `relations` y el dominio añade el tipo `ModRelation`.
- `ModDetail` emite `view-related` para navegar entre proyectos relacionados.

#### Comportamiento anterior/nuevo

- **Antes**: la ficha de CurseForge no tenía relaciones, el historial estaba
  siempre vacío, los likes usaban corazón y los loaders iban en grilla.
- **Ahora**: pestaña de relaciones navegable, historial real, estrellas y
  loaders en filas. Si un proyecto no declara dependencias, la pestaña no
  aparece; si el changelog de un archivo falla, el historial se queda oculto sin
  romper la ficha.

#### Cómo verificar

- Abrir Iris Shaders en CurseForge: la pestaña Relaciones lista **Sodium** como
  "Requiere"; pulsar "Ver ficha" abre Sodium en el mismo panel.
- Abrir un proyecto con changelog y comprobar que "Historial de Cambios" muestra
  sus notas y que los enlaces se abren fuera del WebView.
- Ver la tarjeta de CurseForge: el contador lleva estrella y el tooltip dice
  "estrellas".
- Escribir rápido en el buscador: no sale ninguna petición hasta 500 ms después
  de la última tecla.
- `go test ./internal/Game/Mods/ -run CurseForge` (incluye relaciones y
  changelog con servidor de prueba) y, con red,
  `STEPLAUNCHER_CURSEFORGE_LIVE=1 go test ./internal/Game/Mods/ -run CurseForgeLive`.

### 15. CurseForge pasa a "Próximamente" y se retira la integración

#### Qué cambió

- El selector de proveedor del panel de mods sigue mostrando CurseForge con su
  logo, pero el botón queda deshabilitado, con la etiqueta **Pronto** y el
  aviso "CurseForge: próximamente" al pasar el ratón. Solo Modrinth es
  elegible.
- Se retira la integración completa, no solo la parte visible:
  `internal/Game/Mods/CurseForge.go`, `CurseForgeKey.go`,
  `internal/Game/Mods/CurseForge_test.go`,
  `internal/App/Services/curseforge.go`,
  `frontend/src/Mods/CurseForge.ts` y el puente
  `frontend/src/Common/NativeWails/CurseForge.ts`.
- **La clave de API de CurseForge deja de estar incrustada en el código**: era
  el único motivo por el que el backend tenía un secreto propio, y desaparece
  con el servicio.
- El servicio ya no se registra en `main.go` y los bindings se regeneran sin
  `CurseForgeService` ni sus modelos (`CurseForgeMod`, `CurseForgeRelation`…).
- Con la integración se van la pestaña **Relaciones**, el historial cargado
  archivo a archivo, las estrellas y el reintento anti-caché de los `403`. La
  ficha vuelve a tener una sola familia de pestañas (Descripción, Galería,
  Historial de Cambios y Versiones) y un único proveedor real.
- Siguen intactos el buscador con espera de 500 ms, los loaders en filas con su
  icono y el resto del navegador.

#### Por qué

- El objetivo era dejar la puerta abierta a CurseForge sin mantener un secreto
  en el binario ni una integración a medias: un proveedor que no se puede
  elegir no debe gastar peticiones, código ni superficie de error.
- La clave incrustada obligaba a rotarla si el binario se filtraba; sin
  integración no hay nada que rotar y la opción anunciada no miente al usuario.

#### API afectada

- Eliminados: `CurseForgeService` (Search, Project, Files, DownloadURL,
  FileChangelog, Relations) y los modelos `CurseForge*` de los bindings.
- Eliminados del dominio `Mods`: `fetchCurseForge*`, `loadCurseForgeChangelogs`,
  `relationToModItem`, `renderCurseForgeHtml`, `MOD_LOADER_FILTERS_CURSEFORGE`,
  `MOD_PAGE_SIZE_OPTIONS_CURSEFORGE`, el tipo `ModRelation` y el valor
  `relations` de `ModDetailTab`.
- `ModDetail` ya no emite `view-related`; `MOD_PROVIDERS` añade el campo
  `available` para marcar la opción no disponible.

#### Comportamiento anterior/nuevo

- **Antes**: se podía cambiar a CurseForge y el panel pedía a su API con la
  clave del backend, con una ficha distinta (relaciones, estrellas, changelogs
  por archivo).
- **Ahora**: CurseForge es un botón visible pero inactivo ("Pronto"); el panel
  solo consulta Modrinth y no existe ninguna petición ni secreto de CurseForge
  en la app.

#### Cómo verificar

- Abrir el panel de mods: CurseForge aparece con la etiqueta "Pronto", no se
  puede pulsar y Modrinth sigue seleccionado.
- Buscar y filtrar por loader o versión: todo funciona como antes.
- `grep -ri curseforge launcher --exclude-dir=node_modules` ya no encuentra
  ninguna clave de API; `go build ./...` y `bun run build` siguen en verde.

## Descargas

### 1. Reinstalar vuelve a la configuración de la versión

#### Qué cambió

- `Downloads/Downloads.ts`: abrir una versión entra en su configuración salvo
  que esa misma versión tenga una descarga viva (en curso o en pausa). Antes
  cualquier descarga registrada abría la pantalla de progreso.
- Nueva acción `goSetup()` que vuelve a la pantalla de configuración desde una
  descarga terminada y refresca versiones del modloader, detalle, inspección y
  disponibilidad antes de mostrar los requisitos.
- `Downloads/Components/DownloadDetail/DownloadDetail.vue`: el botón del estado
  completado emite `reinstall` y se rotula "Reinstalar".
- `Downloads/Downloads.vue`: conecta `@reinstall` con `goSetup`.

#### Por qué

- Al terminar una instalación, "volver a instalar" obligaba a recargar la
  interfaz para poder elegir otro modloader. Instalar una versión vanilla y
  después querer añadirle Forge no debía exigir reiniciar la vista.

#### API afectada

- Acción interna `reinstall` de `DownloadDetail` (consumida por `Downloads`).
- `openVersion` mantiene su firma; cambia a qué pantalla navega.

#### Comportamiento anterior/nuevo

- **Antes**: desde una descarga terminada solo se podía reintentar esa misma
  descarga; para cambiar de modloader había que salir y volver a entrar.
- **Ahora**: "Reinstalar" lleva a la configuración de la versión, con el
  selector de modloader y los requisitos ya cargados; desde ahí se reinstala
  con el loader elegido sin recargar la aplicación.

#### Cómo verificar

- Instalar una versión vanilla, pulsar "Reinstalar" en la pantalla de descarga
  terminada, elegir Forge en la configuración y lanzar la descarga: debe
  instalarse el loader sin reiniciar la interfaz.

## Cuentas

### 1. Panel de cuentas rediseñado (lista, alta y panel de la cuenta oficial)

#### Que cambio

- La lista de cuentas pasa a tarjetas: avatar con punto de "en uso", nombre con
  la pastilla **En uso**, insignia del servidor (StepLauncher, anfitrión de
  terceros u Offline) y estado de sesión con punto y texto ("Sesión activa",
  "Sesión por renovar" o "Sin conexión").
- La barra superior suma el recuento de cuentas ("3 cuentas") junto al título y
  mantiene volver y cerrar como botones de icono.
- Cada vista (lista y alta) tiene cabecera propia con título y una pista corta;
  los estados de carga, error, sin resultados y sin cuentas pasan a una tarjeta
  centrada con icono, texto y su acción.
- El alta reorganiza las tres clases de cuenta en tarjetas con icono y marca de
  selección, y el formulario vive en su propia tarjeta con el título
  "Datos de la cuenta". Las pestañas Iniciar sesión / Registrarse ganan estados
  de hover, activo y foco.
- El panel de la cuenta oficial (antes "dashboard") se rehace con menú lateral
  de secciones (**General**, **Configuración**, **Cosméticos**) y un pie para
  volver a la lista; la cabecera muestra avatar, nombre, servidor y una pastilla
  de estado con punto.
- Los datos se leen como ficha: filas con etiqueta y valor separadas por líneas
  sutiles, fechas en español ("1 nov 2026, 21:23") en vez del ISO crudo, y una
  zona de peligro diferenciada para borrar la cuenta.
- Los cosméticos van en dos tarjetas lado a lado: visor 3D de la skin y vista
  previa de la capa, con su botón de subida. El visor y los selectores de
  archivo se cablean con referencias de función (`setSkinCanvas`,
  `setSkinFile`, `setCapeFile`) desde el `.ts`, como el resto de la app.
- Todos los estilos usan los tokens del sistema (`--sl-border-*`,
  `--ui-radius-*`, `--ui-duration-*`, `--color-*`), con superficies planas y
  puntos de corte en 860 px y 720 px. Los cambios de sección y las tarjetas
  entran ahora con las animaciones compartidas del sistema (\`sl-rise-in\`),
  el punto de estado pulsa cuando la cuenta está en línea y el botón de
  renombrar aparece al pasar el ratón sobre la tarjeta.
- El nombre del jugador se renombra in situ: el lápiz al lado del nombre abre
  el campo de texto (confirmar con ✓ o Enter, cancelar con ✗ o Escape), sin
  una tarjeta aparte de "Nombre de jugador".
- Subir una skin acepta el modelo de brazos (**Steve/clásico** o
  **Alex/delgado**) mediante el campo \`model\` documentado por el API y refleja
  en el selector el modelo actual de la skin.
- Tras subir una skin, el avatar del jugador se refresca automáticamente:
  se limpia la caché de disco y se vuelven a pedir los assets, para que el
  avatar del panel y de la lista dejen de mostrar la skin antigua.
- La capa ya no ocupa una tarjeta vacía de 20 rem: pasa a una fila compacta
  con la vista previa (5 rem) y su botón de subida.
- La visibilidad del perfil (\`publicProfile\`, endpoint \`/profile/settings\`)
  vive ahora dentro de **Configuración** como un interruptor "Aparecer en
  línea", en lugar de una sección aparte.
- El estado de la cuenta lee "En línea" correctamente: primero se marca la
  salud (\`health\`) y después se cargan los ajustes (\`/profile/settings\`).

#### Por que

- El panel funcionaba, pero la lista era una fila plana sin jerarquía y el panel
  de la cuenta oficial mezclaba datos, acciones y cosméticos sin un orden claro.
- Mostrar el ISO del servicio obligaba al usuario a interpretar una fecha
  técnica; el estado de sesión y la cuenta en uso tampoco se distinguían a
  simple vista.
- El botón de volver de la barra superior cerraba el panel entero aunque el
  usuario estuviera dentro del alta o del panel de la cuenta: se espera que baje
  un nivel.

#### API afectada

- `Accounts/AccountsPanel.vue` + `AccountsPanel.ts`: cabeceras de vista, tarjetas
  de cuenta, `requestBack` (baja un nivel antes de cerrar) y
  `accountSessionLabel`.
- `Accounts/Styles/AccountsPanel.scss`: estilos nuevos de barra, tarjetas,
  editor en línea, clases de alta y estados.
- `Accounts/Types.ts` + `Accounts/Index.ts`: `formatAccountDate` y
  `accountSessionLabel`.
- `Accounts/Components/AccountForm/`: tarjeta del formulario y estilos de las
  pestañas de modo.
- `Accounts/Components/AccountDashboard/`: trío reescrito con el menú lateral,
  la ficha de datos y los cosméticos; el visor de skin y los selectores de
  archivo se mueven al `.ts`.
- `AnimatedIcons.d.ts`: declaraciones de `Users.vue` y `Settings2.vue`.

#### Comportamiento anterior/nuevo

- **Antes**: lista de filas planas sin recuento ni estado de sesión visible,
  fechas ISO, "Dashboard" como nombre visible y el botón de volver cerrando todo
  el panel.
- **Ahora**: lista de tarjetas con cuenta en uso y sesión a la vista, fechas
  legibles, panel de la cuenta oficial con secciones y cosméticos ordenados, y
  el botón de volver baja un nivel (panel o alta → lista) antes de cerrar.

#### Como verificar

- Abrir Cuentas desde el menú: la barra muestra el recuento y cada tarjeta su
  avatar, servidor y estado de sesión; la cuenta elegida lleva la marca "En uso".
- Pulsar "Añadir cuenta": las tres clases se eligen como tarjetas y el formulario
  aparece en su tarjeta; el botón de volver de la barra superior regresa a la
  lista sin cerrar el panel.
- Entrar al panel de una cuenta StepLauncher: cambiar entre General,
  Configuración y Cosméticos, comprobar las fechas en español, el estado con
  punto y la vista previa de skin y capa.
- Cerrar con la X o con Escape desde la lista: el panel se cierra.

### 2. Vista previa 3D de la skin al pasar el ratón por una cuenta en línea

#### Que cambió

- Al pasar el ratón por una tarjeta de cuenta **en línea** (Yggdrasil,
  StepLauncher o de terceros) se despliega al lado derecho una vista previa
  3D de la skin con la capa equipada, usando `skinview3d`.
- Las cuentas **offline** no muestran ninguna vista previa.
- La skin y la capa se cargan de forma perezosa desde el perfil firmado del
  servidor (endpoint `sessionserver/session/minecraft/profile/{uuid}`), con
  caché por cuenta para que la segunda vez sea instantánea.
- La vista muestra "Cargando…" mientras se resuelve y "Sin skin" si la cuenta
  no tiene skin equipada.

#### Por qué

- El panel de cuentas solo enseñaba el avatar 2D de la cabeza; ver la skin
  completa con la capa ayudaba a distinguir las cuentas sin entrar al panel.

#### API afectada

- `Accounts/AccountsPanel.vue` + `AccountsPanel.ts`: estado de hover
  (`hoveredAccountId`, `onRowEnter`, `onRowLeave`) y visor reutilizable
  (`skinCanvas`, `setSkinCanvas`, `syncSkinViewer`, `loadPreviewCosmetics`).
- `Accounts/Styles/AccountsPanel.scss`: `.accounts-skin-preview` y
  `.accounts-skin-canvas`.

#### Comportamiento anterior/nuevo

- **Antes**: solo el avatar 2D se veía en la tarjeta; la skin 3D sólo existía
  dentro del panel de la cuenta oficial.
- **Ahora**: la skin 3D con capa aparece al lado de la tarjeta al pasar el
  ratón (solo cuentas en línea).

#### Cómo verificar

- Abrir Cuentas y pasar el ratón por una cuenta en línea: debe aparecer la skin
  3D con la capa al lado de la tarjeta.
- Pasar el ratón por una cuenta offline: no debe aparecer ninguna vista previa.
- Repetir la operación: la segunda vez la skin aparece al instante (caché).

### 3. Cuentas contra el Yggdrasil nuevo: registro, actividad y presencia

#### Que cambió

- El servidor oficial de cuentas pasa a ser el worker nuevo
  (`steplauncher-yggdrasil...`); antes el launcher apuntaba al worker
  anterior (`accounts-steplauncher...`).
- El registro de cuenta oficial ya no pega a `/register`: usa
  `POST /step/register` del Yggdrasil, que proxya el alta a la API. Los
  servidores de terceros conservan su `/register` clásico.
- Al autenticar y refrescar sesión contra un Yggdrasil compatible, el
  cliente reporta la versión del launcher (siempre) y la de Minecraft
  cuando quien lanza la fijó (`SetMCVersion`): el servidor las guarda como
  actividad de la cuenta y alimenta la presencia de la sesión.
- El dashboard de la cuenta oficial recupera su backend en el Yggdrasil
  nuevo: ajustes del perfil, aviso de actividad (`health`), renombrar,
  subir skin/capa y borrar la cuenta, todo con el token de la sesión.

#### Por qué

- El Yggdrasil y la API se rehízo con una base mínima (solo cuentas); el
  launcher seguía apuntando al servicio anterior y varias rutas del panel
  daban 404 contra el servicio nuevo.

#### API afectada

- `internal/Game/Accounts/Auth/Authlib.go`: `launcherVersion` en
  authenticate/refresh, `mcVersion` opcional con `SetMCVersion`.
- `frontend/src/Accounts/Types.ts`: URL oficial nueva.
- `frontend/src/Accounts/Components/AccountForm/AccountForm.ts`: el
  registro oficial va a `step/register`.
- Backend Yggdrasil (fuera del launcher): rutas de cuenta del dashboard y
  puente de servicio a la API para actividad/presencia.

#### Comportamiento anterior/nuevo

- **Antes**: la cuenta oficial apuntaba al worker anterior; el registro
  pegaba a `/register` y el panel dependía de rutas que el Yggdrasil nuevo
  no tenía.
- **Ahora**: login, registro, renovación y panel de cuenta funcionan
  contra el servicio nuevo, que además sabe cuándo la sesión del launcher
  está viva y qué versiones corren.

#### Cómo verificar

- Pendiente de compilación en esta sesión por pedido expreso:
  `go build ./...` en la raíz del launcher y `bun run type-check` en
  `launcher/frontend/`.
- Manual: registrar una cuenta oficial desde el panel, iniciar sesión,
  jugar una partida y ver en la web (panel de la cuenta) el último inicio
  en el launcher con las versiones reportadas.

### 4. Acceso a cuentas Yggdrasil directo en el formulario

#### Que cambió

- El alta de cuenta del panel (`AccountForm`) ya no trae pestañas: pide el
  email o usuario y la contraseña para entrar al servidor elegido, el
  oficial de StepLauncher o uno externo escrito a mano.
- Sale del formulario el envío de registro que hacía el propio panel
  (`step/register` en el oficial, `register` en externos) junto con sus
  campos de correo, usuario nuevo y confirmación de contraseña.

#### Por qué

- Cada servidor Yggdrasil se entra con la cuenta que ese servidor tenga, y
  el alta de la cuenta oficial vive fuera del launcher: pegarle un registro
  propio a cada proveedor mezclaba flujos distintos en una sola pantalla.

#### API afectada

- `frontend/src/Accounts/Components/AccountForm/AccountForm.vue`,
  `AccountForm.ts` y `Styles/AccountForm.scss`: sin modo, sin campos de
  alta y sin la llamada de registro; el botón principal inicia sesión.

#### Comportamiento anterior/nuevo

- **Antes**: pestañas «Iniciar sesión / Registrarse» con dos formularios.
- **Ahora**: un solo formulario de acceso por servidor, igual para el
  oficial y para los externos.

#### Cómo verificar

- `bun run build` en `launcher/frontend/` y recompilar el launcher.
- Manual: añadir una cuenta StepLauncher con el email o usuario de la web
  y ver que entra; en la web, el panel de la cuenta muestra ya el último
  inicio en el launcher tras el acceso.

## Instancias

### 1. Tarjetas con altura fija y detalle mas claro (Ajustes y Mas)

#### Que cambio

- Las tarjetas de la vista en tarjetas ahora tienen una altura fija (22 rem) y
  sus acciones se anclan al pie, para que la rejilla se vea uniforme aunque una
  instancia tenga mas texto, etiquetas o una descarga en curso.
- Las pestañas de detalle pasan a llamarse **Lanzamiento** y **Mantenimiento** en
  lugar de "Ajustes" y "Más", para que su contenido sea obvio antes de abrirlas.
- Los bloques de Lanzamiento y Mantenimiento se centran en la pagina del
  detalle (antes quedaban pegados a un lado) y sus botones se centran, para
  mejorar la lectura en pantallas anchas.

#### Por que

- Con tarjetas de distinto alto la rejilla se desencuadraba y las filas
  visibles no cuadraban entre sí.
- "Ajustes" y "Más" no describían lo que contenían (lanzamiento y
  mantenimiento respectivamente), y sus bloques quedaban alineados a la
  izquierda del detalle ancho, lo que resultaba poco claro.

#### API afectada

- `Instances/Components/InstanceCard/Styles/InstanceCard.scss`
- `Instances/Components/InstanceDetail/InstanceDetail.ts` (pestañas)
- `Instances/Components/InstanceLaunch/Styles/InstanceLaunch.scss`
- `Instances/Components/InstanceMore/Styles/InstanceMore.scss`

#### Comportamiento anterior/nuevo

- **Antes**: tarjetas de alto variable; pestañas "Ajustes" y "Más"; bloques
  pegados a la izquierda.
- **Ahora**: tarjetas uniformes de 22 rem; pestañas "Lanzamiento" y
  "Mantenimiento"; bloques centrados.

#### Como verificar

- Abrir Instancias en vista Tarjetas: todas las tarjetas miden lo mismo y se
  alinean en la rejilla.
- Abrir una instancia y revisar las pestañas: Lanzamiento aparece centrada y
  Mantenimiento queda centrado.

### 2. Banner como fondo en la vista en filas

#### Que cambio

- En la vista en filas (modo lista) de Instancias, el banner de cada instancia
  ahora se muestra como fondo de la fila, en lugar de ocultarse.
- Se añade una capa con la imagen del banner (atenuada) y una capa oscura
  plana sobre ella para mantener la legibilidad del texto.
- La superficie solida del panel se vuelve transparente solo cuando la fila
  tiene banner, para que se vea el fondo.

#### Por que

- Antes el modo lista perdia la identidad visual de cada instancia al no
  mostrar su banner.
- Asi la vista compacta sigue ofreciendo la identidad de la instancia sin
  renunciar a la lectura.

#### API afectada

- `Instances/Components/InstanceCard/InstanceCard.vue`
- `Instances/Components/InstanceCard/Styles/InstanceCard.scss`

#### Comportamiento anterior/nuevo

- **Antes**: el banner solo se mostraba en la vista de tarjetas; en filas
  desaparecia.
- **Ahora**: el banner se muestra como fondo atenuado en la fila.

#### Como verificar

- Abrir Instancias y cambiar la densidad a Filas: las filas cuyo banner existe
  muestran la imagen de fondo atenuada; las que no tienen banner conservan la
  superficie solida.
- Confirmar que el texto y las pastillas siguen leyéndose por la capa oscura.

### 3. Detalle de instancias coherente y adaptable

#### Qué cambió

- El formulario de alta se centra dentro de la vista, y sus campos y botones
  se acomodan en pantallas estrechas.
- Todas las pestañas del detalle comparten un marco común: antes cada una
  tenía su propio tope y centrado y el contenido "saltaba" al cambiar.
- Versiones muestra el modloader y el tipo de cada versión (Release,
  Snapshot…) con etiquetas discretas, y sus filas y controles ya se adaptan.
- Se corrige la clase del banner en vista de filas, una regla CSS inválida y
  los mínimos fijos que desbordaban rejillas, galerías y acciones; las zonas
  de peligro se distinguen visualmente del mantenimiento.

#### Por qué

- Las secciones estaban desatendidas: el alta empezaba pegada al borde, los
  paneles cambiaban de ancho al navegar y varias listas se rompían al reducir
  la ventana.

#### API afectada

- Solo CSS y cableado del detalle: `InstanceForm.scss`, `InstanceDetail.scss`,
  `_blocks.scss`, `InstanceVersions.vue/.ts` y los SCSS de Versiones, Mods,
  Configuración, Mantenimiento, Héroe, Tarjeta y Panel. Sin bindings nuevos.

#### Comportamiento anterior/nuevo

- **Antes**: contenido descentrado, pestañas con anchos distintos y filas que
  se apelotonaban en pantallas pequeñas.
- **Ahora**: mismo marco en todas, información útil visible de un vistazo y
  adaptación real desde 700 px hacia abajo.

#### Cómo verificar

- Crear una instancia y comprobar que el formulario sale centrado. Abrirla,
  recorrer las cinco pestañas con la ventana reducida y ver que nada se
  desborda ni salta; en Versiones debe verse "Vainilla" o el modloader y el
  tipo junto a cada versión.

## Gráficos

### 1. Selección real de GPU y controles de render

#### Qué cambió

- `internal/System/Platform/GPU.go`: nueva detección de GPU del equipo. En
  Linux lee `/sys/class/drm/card*` y completa los nombres con `lspci -mm`;
  en Windows consulta `Win32_VideoController` por PowerShell; en macOS usa
  `system_profiler SPDisplaysDataType`. Devuelve `GPUInfo` (id, nombre,
  fabricante, driver, tipo, VRAM y si es la predeterminada).
- `internal/App/Services/config.go`: `DetectGPUs()` expone la detección al
  frontend.
- `internal/Game/Launch/Graphics.go`: traduce los ajustes gráficos a variables
  de entorno del juego (`DRI_PRIME` para la GPU elegida, PRIME de NVIDIA,
  backend Zink/software, caché de shaders, `mesa_glthread` y V-Sync). El
  identificador PCI se normaliza al formato de Mesa (`pci-0000_01_00_0`) y
  las variables PRIME de NVIDIA solo se aplican si la GPU detectada es NVIDIA
  (en AMD/Intel se retiran, incluida la preferencia antigua «dedicada»).
- Configuración nueva en `Config/v1`, `Config/Engine`, `App/Engine/Java.go`,
  `App/App.go` y `Game/Advconfig.go`: `gpuDevice`, `gpuBackend`,
  `gpuShaderCacheDisabled`, `gpuThreading` y `gpuVsyncOff`.
- Ajustes > Juego > Gráficos: fuera el interruptor previo y la aceleración por
  hardware. Ahora hay un selector de GPU detectada, backend gráfico, perfil
  gráfico y tres controles de estabilidad. Los valores se guardan y se aplican
  al arrancar sin confirmar nada más.

#### Por qué

- El interruptor «Ajustes de GPU personalizados» bloqueaba todos los valores:
  sin encenderlo, la GPU y el perfil se ignoraban.
- La selección anterior solo distinguía «dedicada» e «integrada» y el perfil
  `gpuPreset` se guardaba pero nunca llegaba al proceso del juego.
- En equipos de bajos recursos (por ejemplo portátiles y Chromebooks con
  gráficos AMD integrados) interesa poder fijar la GPU, probar Zink o
  llvmpipe y ajustar caché de shaders, hilos y V-Sync sin editar archivos.

#### API afectada

- `ConfigService.DetectGPUs() []platform.GPUInfo` (binding nuevo).
- Campos nuevos en `MinecraftConfig`: `gpuDevice`, `gpuBackend`,
  `gpuShaderCacheDisabled`, `gpuThreading`, `gpuVsyncOff`.
- Se conservan `hardwareEnabled`, `hardwareAcceleration` y `gpuType` para leer
  configuraciones antiguas, pero la interfaz ya no los muestra. El
  comportamiento gráfico no depende de `hardwareEnabled`; `gpuType` solo se
  usa como preferencia heredada cuando no hay una GPU concreta elegida.

#### Comportamiento anterior/nuevo

- **Antes**: sin el interruptor, el juego arrancaba siempre con la GPU del
  sistema; el perfil de GPU no tenía efecto y no se podía elegir una GPU
  concreta.
- **Ahora**: la GPU detectada se aplica al arrancar (en Linux con
  `DRI_PRIME`), el backend y la caché de shaders funcionan, y el usuario puede
  desactivar V-Sync o el hilo de render por separado.

#### Cómo verificar

- Abrir Ajustes > Juego > Gráficos y comprobar que el selector de GPU lista el
  hardware real del equipo y que la opción automática viene marcada.
- Elegir otra GPU o backend, cerrar y reabrir los ajustes: la elección sigue
  guardada en `launcher_config.json` (`minecraftConfig.gpu*`).
- Lanzar el juego y revisar el log del launcher: la línea
  `Gráficos aplicados:` muestra cada variable con su valor (por ejemplo
  `DRI_PRIME=pci-0000_00_01_0`) y la siguiente lista las variables de entorno
  del proceso. En un equipo AMD no deben aparecer `__NV_PRIME_*` ni
  `__GLX_VENDOR_LIBRARY_NAME`.
- El backend Zink/software solo cambia el render OpenGL; las versiones de
  Minecraft con backend Vulkan usan su dispositivo Vulkan nativo (el log del
  juego lo indica con `Using graphics device`).

### 2. GPU se puede desactivar del todo

#### Qué cambió

- El selector de GPU añade **Desactivada (no fijar GPU)**, con valor `off`.
- `internal/Game/Launcher.go`: con `off` no se detecta hardware ni se aplica
  la preferencia heredada de `gpuType`; `Graphics.go` ignora el valor y
  `App/Engine/Launch.go` no traduce `gpuType` a PRIME en ese caso.
- Backend, preset, hilo de render y V-Sync siguen siendo independientes.

#### Por qué

- "Automática" evitaba fijar un dispositivo PCI, pero un `gpuType` antiguo
  podía seguir metiendo `DRI_PRIME` y variables de NVIDIA sin que el usuario
  pudiera apagar ese comportamiento desde la interfaz.

#### API afectada

- `SettingsBackend.ts:gpuDeviceOptions` añade la opción `off`.
- `minecraftConfig.gpuDevice` acepta `auto`, `off` o el id de una GPU.
- Tres ramas de Go sin cambios en bindings (el campo ya era `string`).

#### Comportamiento anterior/nuevo

- **Antes**: solo Automática y GPUs detectadas; no había forma de garantizar
  cero variables de fijación de GPU.
- **Ahora**: Desactivada deja el proceso sin PRIME de dispositivo ni
  preferencia, aunque el resto de gráficos siga configurado.

#### Cómo verificar

- Elegir Desactivada, cerrar ajustes y lanzar: el log `Gráficos aplicados:`
  no muestra `DRI_PRIME` ni `__NV_PRIME_*`; reiniciar y comprobar que la
  opción sigue marcada.

### 3. Gráficos separados por plataforma y perfil automático moderno

#### Qué cambió

- Ajustes > Juego > Gráficos ya no mezcla opciones de escritorio y de Android.
  El grupo «Gráficos» de Mesa (GPU, backend, perfil de caché, `glthread`,
  V-Sync y caché de shaders) solo se muestra en escritorio; en Android se
  muestra otro grupo «Gráficos» con renderer, pila LWJGL y una nota de
  compatibilidad. La ventana (Ancho/Alto/pantalla completa) sigue siendo de
  escritorio y el margen horizontal sigue siendo de Android.
- El perfil `auto` de Android elige GL4ES sobre ES 2.0 para las versiones
  antiguas y lo eleva a ES 3.0 desde 1.21.5 (y en 26.x), donde GL4ES/GLES2
  se queda corto.
- El registro del motor anota la decisión (`Perfil automático elevado a GL4ES
  · ES 3.0 …`) para que el motivo quede claro sin leer el código.

#### Por qué

- 1.21.11 añadió filtrado de texturas/RGSS y caía con `OpenGL error 1280` en
  `createBuffer` sobre un wrapper GL 2.1 en Mali-G57 MC2. Obligar al usuario a
  descubrir el desplegable «Renderer de Android» era pedirle que diagnosticara
  el launcher.
- Los seis campos de Mesa no hacen nada dentro de la APK y los dos de
  StepRuntime no hacen nada en escritorio: separarlos evita ajustes muertos.

#### API afectada

- `Settings/Sections/GameSection.ts` (grupos `gpu` y `androidGraphics`),
  `Settings/SettingsModal.ts` (`DESKTOP_HIDDEN_GROUPS`/`ANDROID_HIDDEN_GROUPS`).
- `Game/Process/StepRuntime.go` (`needsModernGraphics`, perfil `auto`).

#### Comportamiento anterior/nuevo

- **Antes**: ocho campos mezclados en un mismo grupo; en Android seis no
  hacían nada y el renderer por defecto era ES 2.0 incluso en 1.21.11.
- **Ahora**: cada plataforma ve solo sus opciones y las versiones modernas
  arrancan con ES 3.0 sin intervención; se puede forzar ES 2.0 desde Ajustes.

#### Cómo verificar

- Abrir Ajustes > Juego en escritorio y en Android: cada uno ve un solo grupo
  «Gráficos» con sus campos.
- Lanzar 1.21.11 con renderer Automático: el registro StepRuntime indica
  `GL4ES sobre OpenGL ES 3.0` y `LIBGL_ES=3`.

## Fondos

### 1. Fondos animados: sin tope de peso ni de resolución

#### Qué cambió

- `internal/App/Background.go`: se eliminan `checkResolution` y los helpers
  `gifDimensions`, `mp4Dimensions`, `webmDimensions` y `ebmlVint`, junto con
  las constantes `maxBackgroundWidth` (1920) y `maxBackgroundHeight` (1080).
- `internal/App/App.go`: se elimina `maxBackgroundVideoBytes` (85 MB) y la
  comprobación de peso del fondo animado antes de copiarlo.
- Sigue validándose lo mismo que antes: la extensión (imagen: png/jpg/jpeg/
  webp/gif/bmp; animado: MP4/GIF/WEBM) y que el archivo exista y sea legible.

#### Por qué

- Los topes arbitrarios impedían usar animaciones 4K u originales de más
  de 85 MB incluso en equipos sobrados: el que elige su fondo es el usuario.

#### API afectada

- Ninguna: los bindings y la config no cambian.

#### Comportamiento anterior/nuevo

- **Antes**: un fondo de más de 1920×1080 o más de 85 MB se rechazaba con
  «la resolución debe ser menor a 1920x1080» o «no debe pesar más de 85MB».
- **Ahora**: se acepta cualquier fondo MP4/GIF/WEBM que el sistema pueda
  decodificar.

#### Cómo verificar

- Elegir como fondo animado un MP4 de 2560×1440 o de más de 85 MB: se
  importa y aparece en el menú.

### 2. Fondo animado: el vídeo nunca se pintaba en Linux ni autoarrancaba (reparación definitiva)

#### Qué cambió

- `main.go` (`backgroundFileHandler`): `/bgfile/` fija Content-Type explícito
  (mp4→video/mp4, webm→video/webm, gif→image/gif…) y sirve con
  `http.ServeContent` (Range, `206`). Redundante para el fondo de vídeo, pero
  opcionable para imágenes con funciones de rango.
- `Common/NativeWails/Appearance.ts`: nueva `readVideoAsDataUri` — lee el
  archivo elegido **por el binding `ReadLocalFile`** (la misma vía con la que
  la app lee capturas, música y tipografías) y devuelve un data URI completo
  (`data:video/mp4;base64,…`). Funciona igual en producción (esquema de la
  app) y en modo desarrollador (vite), sin depender del servidor de
  archivos, sin CORS y sin rangos HTTP que el esquema custom del launcher no
  soporta — que es lo que rompió la primera vía.
- `Common/Composables/Background.ts` + `MainMenu/MainMenu.vue`:
  - El `<video>` ya no usa `/bgfile/` ni blobs. Lee el archivo por el binding
    al elegirlo y pinta desde el primer fotograma sin esperar fase alguna;
    el loader solo aparece durante la lectura.
  - GIF animado (`.gif`) se pinta con `<img>` (data URI), que reproduce GIF
    en cualquier webview sin motor de media.
  - `<video>` con `<source type>` derivado del data URI y `:key="bgVideoSrc"`;
    `@loadedmetadata` fuerza `play()` silenciado por si el webview ignora el
    atributo `autoplay` (política del webview, no del archivo).
  - Se retiran del todo los hacks acumulados: respaldo blob, seguro de 10 s
    que creaba ruido y parpadeos, y el re-seek forzado cada 1.5 s que causaba
    «carga y se quita».
- Behaviour en caso de error real: el `<video>` (data URI legible) o la
  pelea del codec: se avisa «No se pudo reproducir el vídeo; usa un GIF
  animado, o una imagen» y el menú queda con el fondo de fábrica.

#### Por qué

- En Linux (WebKitGTK 6.0) el esquema custom del launcher no soporta las
  peticiones por Range que el motor de media exige para iniciar un vídeo
  H.264/vp9: el `<video>` quedaba muerto con `MEDIA_ERR_SRC_NOT_SUPPORTED`.
  Solución: no usar red para el vídeo; leerlo entero una vez por binding.
- En modo desarrollador el origen de la página es vite
  (`localhost:5173`), mientras `wails://localhost:9245` está en otro origen
  bloqueado por la propia conexión entre ambos — por eso `fetch()` era una
  vía muerta y `play()` no arrancaba.

#### API afectada

- Sin bindings nuevos: reutiliza `ReadLocalFile` (SystemService, ya exposto).
- Solo frontend: `readVideoAsDataUri` (+ `videoMime`) en NativeWails,
  simplificación del `useBackground`.

#### Comportamiento anterior/nuevo

- **Antes**: elegir un MP4/WEBM → loader, un frame fugaz y se quitaba (nunca
  reproducía); con GIF funcionaba pero sin GIF detectado por engine.
- **Ahora**: GIF = `<img>` animado; MP4/WEBM = data URI que se lee y reproduce
  sin fases ni colas; autoplay silenciado garantizado por el handler.

#### Cómo verificar

- Elegir un MP4/WEBM de unos 20 MB: tras la lectura (<1 s) el fondo anima
  en bucle, sin loader y sin quedarse negro.
- Elegir un GIF: se anima desde el primer instante.

## Java

### 1. Descarga y gestión de Java desde varios proveedores

#### Qué cambió

- Nuevo paquete backend `internal/Game/Java/` con los tres proveedores de
  Java compatibles con Minecraft y con API de descarga abierta: el runtime
  oficial de **Mojang**, **Eclipse Temurin** (API v3 de Adoptium) y **Azul
  Zulu** (metadatos de OpenJDK).
- Cada compilación se guarda como una instalación más del launcher en
  `<WorkDir>/runtime/<proveedor>/<id>/` (antes `<WorkDir>/java/...`), con su
  metadata `launcher-java.json` y el binario localizado dentro de la carpeta
  extraída. Las instalaciones antiguas se trasladan solas al arrancar.
- Los Javas descargados se suman a `DetectJavaInstallations()`, así que
  también aparecen en el selector del Java del sistema.
- Nuevo modo de Java `managed` y campo `javaManagedPath` en la configuración
  (`Config/v1`, `Config/Engine`, `Engine.MinecraftConfig` y
  `App.applyMinecraft`). Al lanzar, el juego usa el binario elegido, también
  desde instancias y desde el resolvedor de Java de los modloaders.
- Ajustes > Juego > Java suma el botón **Descargar o gestionar Javas…**, que
  abre un gestor con dos pestañas: **Instalados** (usar, abrir carpeta o
  eliminar) y **Descargar** (proveedor, versión mayor, búsqueda de
  compilaciones y elección).
- Antes de instalar se muestran las especificaciones de la compilación
  (proveedor, versión, sistema, arquitectura, tipo de imagen, fecha de
  publicación, tamaño y archivo) y el usuario confirma la descarga.
- La descarga pinta el progreso real, permite cancelarla y avisa al terminar
  o si falla. Los archivos se verifican por SHA-256/SHA-1 (y archivo a archivo
  por SHA-1 en los runtimes de Mojang); solo se aceptan hosts HTTPS
  permitidos por proveedor.

#### Por qué

- Antes solo se podía usar el Java oficial que Mojang elige para cada versión
  de Minecraft, el Java del sistema o una ruta manual: no había forma de
  descargar una compilación concreta ni de gestionarla desde el launcher.
- Tener los Java descargados dentro del launcher evita depender de una
  instalación externa y permite elegir la versión exacta que necesita cada
  modloader o versión del juego.

#### API afectada

- `Game/Java/` (`Types`, `Providers`, `Manager`, `Mojang`, `Adoptium`, `Zulu`,
  `Archive`, `Download` y `Events`).
- `App/Services/java.go` con `ListJavaProviders`, `JavaPlatform`,
  `ListJavaReleases`, `ListInstalledJava`, `InstallJava`,
  `CancelJavaInstall`, `RemoveJavaInstall` y `OpenJavaFolder`.
- `App/Engine/Java.go`, `App/Engine/Engine.go`, `App/Engine/Launch.go`,
  `Game/Instance/Launch.go` y `App/App.go`.
- `Config/v1` y `Config/Engine`: `javaManagedPath`; saneado en
  `Config/Sanitize.go`.
- `frontend/Common/NativeWails/Java.ts` (+ barrel y tipos),
  `Settings/SettingsBackend.ts`, `Settings/Sections/GameSection.ts`,
  `Settings/SettingsModal.*` y `Settings/Components/JavaManager/`.
- Bindings regenerados: `internal/App/Services/javaservice.ts` y
  `internal/Game/Java/models.ts`.
- Eventos nuevos: `java_download_progress` y `java_download_state`.

#### Comportamiento anterior/nuevo

- **Antes**: el modo de Java solo ofrecía automático, del sistema, oficial de
  Mojang o una ruta manual; no existía un gestor de Javas descargados.
- **Ahora**: se puede descargar una compilación concreta desde Mojang,
  Adoptium o Zulu, revisar sus especificaciones antes de bajarla, seguir el
  progreso y elegirla como Java del juego en el modo **Descargado por el
  launcher**.

#### Cómo verificar

- Abrir Ajustes > Juego > Java, pulsar **Descargar o gestionar Javas…**,
  elegir proveedor y versión, buscar compilaciones y elegir una: deben verse
  sus especificaciones antes de confirmar.
- Confirmar la descarga y comprobar la barra de progreso, el aviso de **Java
  instalado** y que la compilación aparece en **Instalados** y en el selector
  **Java descargado**.
- Pulsar **Usar este Java**, cerrar los ajustes y lanzar el juego: debe
  arrancar con ese binario.
- Probar **Abrir carpeta** y **Eliminar**: si se borra el Java en uso, el modo
  vuelve a automático.

### 2. Gestor de Java con recarga automática, paginación y descarga visible fuera del panel

#### Qué cambió

- Al elegir un proveedor o una versión de Java, las compilaciones se
  consultan solas: ya no hay que pulsar **Buscar** para refrescar la lista.
  Las respuestas que llegan tarde se descartan para que un cambio rápido de
  proveedor no pinte resultados viejos.
- El desplegable de versión mayor marca las que no tienen compilaciones
  (`Java 25 · sin builds`, por ejemplo) después de consultarlas, y el estado
  vacío explica qué proveedor, versión y plataforma se probaron y qué hacer.
- El gestor pagina las compilaciones y los Javas instalados con un máximo de
  **10, 15, 20 o 25** por página, con paginador numérico y elipsis. El
  backend recorta la lista a **500** compilaciones para no enviar cientos de
  fichas de golpe.
- La pestaña **Instalados** añade filtro por proveedor, búsqueda por versión,
  sistema o ruta, y un resumen del rango visible con el tamaño total ocupado.
- La descarga de Java vive ahora en un estado compartido
  (`Common/Composables/JavaDownloads.ts`): si se cierra Ajustes o el gestor,
  el widget flotante del menú principal sigue mostrando el progreso, permite
  cancelar y lleva de vuelta al gestor con el botón **Ver**.
- El panel se rediseñó por bloques: una tarjeta propia para la descarga activa
  (progreso, fase, mensaje y acciones), una cabecera con plataforma y número
  de instalados, pestañas, barra de filtros, rejilla de tarjetas para los
  instalados y un layout de origen (proveedor y versión) junto a la lista de
  compilaciones. La confirmación de descarga muestra las especificaciones en
  una ficha aparte con su propio **Volver a la lista**.
- **Azul Zulu** consulta todas las builds GA publicadas (antes pedía solo la
  última), resuelve el detalle de cada una con un máximo de ocho peticiones
  simultáneas y ordena por fecha de publicación. **Eclipse Temurin** sube su
  consulta a 100 resultados por página.
- El identificador de cada instalación usa el id único del Release cuando
  existe, así que dos builds Zulu del mismo número de versión ya no comparten
  carpeta.
- La pestaña **Descargar** lleva el aviso de sin conexión cuando no hay
  internet: los proveedores no responden sin red y el gestor lo indica antes
  de intentar la consulta.

#### Por qué

- Sin recarga automática, cambiar de proveedor o de versión dejaba la lista
  anterior en pantalla y parecía que el proveedor no tenía compilaciones.
- Cargar todas las compilaciones de una versión de golpe amontonaba fichas y
  hacía lento el panel; los Java instalados tampoco tenían forma de filtrarse.
- Cuando el panel se cerraba, la descarga de Java desaparecía de la vista y no
  había manera de seguirla ni cancelarla sin volver a abrirlo.
- El bloque de descarga mezclaba proveedor, versión, búsqueda, confirmación y
  progreso en un solo punto, y costaba leer qué se estaba descargando.
- Zulu solo pedía la build marcada como última, así que el historial de
  versiones que la UI podía paginar era prácticamente inexistente.

#### API afectada

- `internal/Game/Java/Zulu.go`: listado de builds GA, detalles concurrentes,
  `zuluReleaseID` con sufijo del paquete y orden por fecha.
- `internal/Game/Java/Adoptium.go`: `page_size` de 100.
- `internal/Game/Java/Manager.go`: `maxReleases`/`capReleases` y
  `buildInstallID` basado en el id del Release.
- `frontend/Common/Composables/JavaDownloads.ts` (estado compartido, eventos,
  notificaciones y petición de apertura del gestor).
- `frontend/Settings/SettingsBackend.ts`: reexporta la lista reactiva
  `managedJavaInstalls` y `loadManagedJava`.
- `frontend/Settings/Components/JavaManager/` (`.ts`, `.vue` y `.scss`).
- `frontend/Widgets/Components/DownloadWidget/` y
  `frontend/MainMenu/MainMenu.*`: el evento `view` del widget distingue
  `game` y `java`, y Ajustes consume la petición del gestor al montarse.

#### Comportamiento anterior/nuevo

- **Antes**: cambiar de proveedor o versión no recargaba nada hasta pulsar el
  botón de búsqueda; Java 25 en Zulu aparecía vacío sin explicar por qué; las
  listas no se paginaban; cerrar el gestor ocultaba el progreso de la
  descarga; todo el flujo de descarga estaba apilado en un solo bloque.
- **Ahora**: el cambio de proveedor o versión refresca al instante, las
  versiones sin builds se marcan, ambas listas se paginan y filtran, el widget
  del menú mantiene visible la descarga de Java con opción de cancelar, y el
  panel separa origen, compilaciones, confirmación y progreso en bloques con
  jerarquía propia.

#### Cómo verificar

- Abrir Ajustes > Juego > Java > **Descargar**, cambiar de proveedor y de
  versión varias veces seguidas: la lista debe refrescarse sola y quedarse con
  la última elección.
- Elegir **Azul Zulu** y **Java 25**: debe haber compilaciones paginadas (no un
  panel vacío) y, si alguna versión no existe, el desplegable debe marcarla
  como `· sin builds`.
- Cambiar el tamaño de página a 10, 15, 20 y 25 y recorrer el paginador tanto
  en **Compilaciones** como en **Instalados**.
- En **Instalados**, filtrar por proveedor y buscar por versión o ruta, y
  comprobar que el contador del rango y el tamaño total se ajustan.
- Empezar una descarga, cerrar el gestor y Ajustes: el widget del menú debe
  seguir mostrando el progreso de Java; **Ver** debe abrir el gestor de nuevo
  y **Cancelar** debe detener la descarga.
- Cortar la red y abrir el gestor: la pestaña **Descargar** debe mostrar el
  icono de sin conexión junto a su etiqueta.

### 3. Los proveedores de Java viven ya en su propia carpeta, como los modloaders

#### Qué cambió

- El soporte de descarga de Java de terceros se separó del gestor: ahora cada
  proveedor es un archivo propio dentro de `internal/Game/Java/Provider/`
  (`Adoptium.go`, `Zulu.go`, `Mojang.go`), igual que los proveedores de
  modloaders. Cada archivo trae los datos de su proveedor (qué versiones
  ofrece, qué devuelve al consultar y cómo se descarga e instala).
- Nuevo contrato `java.Provider` (`ID`, `Info`, `SetHTTPClient`,
  `ListReleases`, `Validate` e `Install`) y un `java.Registry` que guarda los
  proveedores: el motor los registra uno a uno (`provider.DefaultRegistry`) y
  el gestor solo consulta el registro.
- Cada proveedor valida sus propias descargas (hosts HTTPS permitidos,
  checksum obligatorio y formato del archivo), así que las reglas de un
  proveedor no se mezclan con las de otro.
- `java.BaseProvider` concentra lo que se repite: cliente HTTP, lectura de
  metadatos JSON y descarga de archivos con verificación de checksum.
- El gestor (`internal/Game/Java/`) conserva lo común: tipos, eventos,
  extracción de archivos, búsqueda del binario de Java y la metadata de cada
  instalación.

#### Por qué

- Con los proveedores dentro del gestor, añadir uno nuevo obligaba a tocar el
  gestor, el mapa de hosts y el `switch` de proveedores: fácil de romper
  algo que ya funcionaba y difícil de mantener.
- Con un archivo por proveedor, añadir un Java nuevo (Liberica, Corretto,
  Microsoft…) es escribir su archivo y registrarlo, sin tocar el resto.

#### API afectada

- Nuevos: `internal/Game/Java/Provider.go` (interfaz `Provider`,
  `BaseProvider`, `InstallResult`), `internal/Game/Java/Registry.go`,
  `internal/Game/Java/Platform.go` y `internal/Game/Java/Provider/`
  (`Adoptium.go`, `Zulu.go`, `Mojang.go`, `Registry.go`, `Support.go`).
- `internal/Game/Java/Manager.go`: `NewManager(root, registry)`, consulta por
  registro e instalación delegada en el proveedor.
- `internal/Game/Java/Http.go` y `Archive.go`: descargas y extracción como
  métodos compartidos (`BaseProvider.FetchJSON`, `BaseProvider.Download`,
  `ExtractArchive`, `FindJavaHome`, `EnsureExecutables`, `SafeJoin`).
- `internal/App/Engine/Engine.go` registra los proveedores;
  `internal/App/Engine/Java.go` y `internal/App/Services/java.go` usan el
  registro por defecto como respaldo.

#### Comportamiento anterior/nuevo

- **Antes**: los tres proveedores vivían dentro de `internal/Game/Java/`, con
  su lista, sus hosts y su lógica de descarga repartidos entre el gestor y
  varios archivos.
- **Ahora**: cada proveedor es una unidad autonomous (consulta, validación,
  descarga e instalación) y el gestor solo orquesta; la lista de proveedores
  y sus datos siguen llegando igual a la interfaz.

#### Cómo verificar

- `go build ./...` en `launcher/` y abrir Ajustes > Juego > Java > Descargar:
  los tres proveedores deben seguir apareciendo con sus versiones mayores.
- Añadir un proveedor de prueba en `internal/Game/Java/Provider/` y
  registrarlo en `provider.DefaultRegistry`: debe aparecer en el panel sin
  tocar el gestor.

### 4. Azul Zulu (OpenJDK) vuelve a funcionar: la API rompía la lectura del detalle

#### Qué cambió

- Se arregló la consulta de **Azul Zulu**, que devolvía un error y cero
  compilaciones en todas las versiones. El detalle de cada paquete declares
  `hw_bitness` como número y el backend lo leía como texto: el JSON entero
  fallaba al descodificar y el proveedor quedaba vacío (mensaje
  `JSON inválido de https://api.azul.com/...`).
- El campo se lee ahora de forma tolerante (número o texto) y el resto del
  detalle se sigue leyendo igual.
- La API de Azul devuelve también las compilaciones de 32 bits cuando se pide
  `x86`: ahora se descartan las que no son de 64 bits, así que el launcher
  nunca ofrece un Java de 32 bits en un equipo de 64.
- **Eclipse Temurin** trae ahora el historial completo: la API admite como
  máximo 20 compilaciones por página, así que se recorren varias páginas (la
  consulta anterior se quedaba en las 20 primeras yJava 8, 11 y 17).

#### Por qué

- El proveedor que en la interfaz aparece como **Azul Zulu (OpenJDK)** no
  funcionaba: cualquier versión elegida devolvía un error y una lista vacía,
  sin compilaciones que descargar.
- Con el historial recortado, las versiones con más builds (Java 8, 11 y 17)
  solo mostraban la última parte de su historial en el paginador.

#### API afectada

- `internal/Game/Java/Provider/Zulu.go`: tipo tolerante `flexInt` para
  `hw_bitness` y descarte de las builds de 32 bits.
- `internal/Game/Java/Provider/Adoptium.go`: paginación de la API de Adoptium
  (20 resultados por página, hasta cinco páginas).

#### Comportamiento anterior/nuevo

- **Antes**: elegir Azul Zulu terminaba en error (`JSON inválido de
  https://api.azul.com/metadata/v1/zulu/packages/...`) y la lista de
  compilaciones quedaba vacía; Temurin solo devolvía 20 builds por versión.
- **Ahora**: Azul Zulu lista sus builds (con checksum, tamaño y fecha) y
  Temurin devuelve el historial completo de cada versión mayor.

#### Cómo verificar

- Abrir Ajustes > Juego > Java > **Descargar**, elegir **Azul Zulu** y cada
  versión (8, 11, 16, 17, 21 y 25): deben listarse compilaciones con tamaño y
  fecha, sin errores.
- Elegir **Eclipse Temurin** y **Java 8**: deben aparecer más de 20
  compilaciones, ordenadas de la más nueva a la más antigua.
- Descargar una compilación de Azul Zulu: debe verificarse el SHA-256 y dejar
  el Java listo en **Instalados**.

### 5. El panel de descarga de Java muestra el logo de cada proveedor y abre su web

#### Qué cambiado

- El bloque **Origen** del panel ya no es un desplegable: cada proveedor se
  muestra como una tarjeta con su **logo**, su nombre, su descripción y un
  botón **Sitio** que abre la página web del proveedor en el navegador del
  sistema.
- El backend envía la clave del logo de cada proveedor en el campo `logo` de
  `ProviderInfo`; la interfaz la resuelve con sus recursos y, si un proveedor
  no tiene logo, dibuja su monograma.
- Las tarjetas de **Instalados** muestran también el logo de su proveedor.
- La zona de origen avisa cuando no hay conexión (los proveedores no
  responden sin red) y recuerda la plataforma de descarga.

#### Por qué

- Elegir proveedor era un desplegable sin ninguna identidad: no se veía de
  quién era cada Java ni se llegaba a su web sin salir del launcher.
- Con el logo, el panel reconoce de un vistazo Temurin, Zulu o el runtime
  oficial de Mojang.

#### API afectada

- `internal/Game/Java/Types.go`: `ProviderInfo.logo`.
- `internal/Game/Java/Provider/*.go`: cada proveedor declara su logo.
- `frontend/src/Settings/Components/JavaManager/Logos.ts` (logos por clave).
- `frontend/src/Settings/Components/JavaManager/Components/JavaProviderCard/`
  (`.vue`, `.ts` y `Styles/JavaProviderCard.scss`).
- `frontend/src/Settings/Components/JavaManager/JavaManager.*` y
  `frontend/assets/logos/` (logos de Temurin y Zulu).
- Bindings regenerados: `internal/Game/Java/models.ts` (campo `logo`).

#### Comportamiento anterior/nuevo

- **Antes**: el proveedor se elegía en un desplegable con su nombre, el botón
  **Sitio del proveedor** estaba debajo y los instalados no mostraban marca.
- **Ahora**: los proveedores son tarjetas con logo y acceso directo a su web,
  y los Javas instalados muestran el logo de su proveedor.

#### Cómo verificar

- Abrir Ajustes > Juego > Java > **Descargar**: deben verse las tarjetas de
  Temurin, Zulu y Mojang con su logo; la elegida queda marcada.
- Pulsar **Sitio** en una tarjeta: debe abrirse la web del proveedor en el
  navegador del sistema, no dentro de la app.
- En **Instalados**, comprobar que cada Java muestra el logo de su proveedor.

### 6. Panel de descarga de Java rediseñado: espacios amplios y logos reales

#### Qué cambió

- La pestaña **Descargar** deja de tener una columna lateral apretada: el
  proveedor se elige en tres tarjetas horizontales a todo el ancho, con su
  logo oficial, su nombre completo y una descripción de dos líneas. Ya no se
  corta «Eclipse Te…» en la tarjeta.
- Los logos son los de cada marca: el molinete oficial de **Eclipse Temurin**,
  el icono de **Mojang Studios** (en lugar del bloque de Minecraft) y el
  logotipo oficial de **Azul**.
- Se retiró el botón **Sitio** de cada tarjeta (comía el ancho del nombre) y
  queda un único enlace **Sitio de <proveedor>** al lado del título de la
  sección.
- El subpanel de Java es más ancho (920 px) y la cabecera propia del gestor
  desaparece: el título «Java» y su explicación ya están en el modal de
  Ajustes, así que el panel empieza por las pestañas y el estado de la
  plataforma.
- La barra de compilaciones agrupa **Versión de Java**, **Por página** y
  **Actualizar**; cada fila muestra la versión mayor en una ficha (con marca
  **LTS** cuando corresponde), la fecha y el tamaño en columnas separadas y
  una etiqueta **Más reciente** en la primera compilación de la consulta.
- La confirmación de descarga pasa a una tarjeta con el logo del proveedor,
  chips de versión/tipo/sistema y las especificaciones en una cuadrícula; la
  tarjeta de progreso también muestra el logo del proveedor.
- En **Instalados**, las tarjetas marcan con **En uso** el Java que el juego
  está usando y deshabilitan su botón de aplicar. Las fechas se muestran en
  formato corto español (`22 oct 2026`).

#### Por qué

- El panel anterior se sentía apretado: tarjetas de proveedor estrechas con el
  nombre truncado, filas de compilación con tipos diminutos y un botón de
  sitio que robaba el sitio del nombre.
- Los logos no representaban al proveedor (Mojang aparecía con el icono de
  Minecraft y Azul con una «Z» genérica), lo que confundía al elegir el
  origen de la descarga.

#### API afectada

- `frontend/src/Settings/Components/JavaManager/JavaManager.vue`,
  `JavaManager.ts` y `Styles/JavaManager.scss` (estructura y estilos del
  panel).
- `frontend/src/Settings/Components/JavaManager/Logos.ts`,
  `frontend/assets/logos/adoptium.svg`, `zulu.svg` y el nuevo `mojang.svg`.
- `frontend/src/Settings/Components/JavaManager/Components/JavaProviderCard/`
  (tarjeta de proveedor sin botón de sitio).
- `frontend/src/Settings/SettingsModal.vue` y `Styles/SettingsModal.scss`
  (subpanel ancho de Java y ruta del Java en uso).
- `frontend/src/Common/Composables/JavaDownloads.ts` (el estado de descarga
  guarda el proveedor para poder pintar su logo).
- Sin cambios en el backend Go ni en los bindings.

#### Comportamiento anterior/nuevo

- **Antes**: origen en una columna estrecha con tarjetas truncadas, botón
  **Sitio** por tarjeta, compilaciones en filas pequeñas y logo de Minecraft
  para Mojang.
- **Ahora**: proveedores en fila con logos oficiales, compilaciones legibles
  con LTS y fecha/tamaño separados, confirmación y progreso con la marca del
  proveedor, y el Java en uso marcado en la lista de instalados.

#### Cómo verificar

- Abrir Ajustes > Juego > Java > **Descargar**: las tres tarjetas deben ocupar
  el ancho, mostrar el logo correcto y no truncar el nombre del proveedor.
- Cambiar de proveedor y de versión desde la barra de compilaciones; las filas
  deben mostrar la ficha de versión, la marca **LTS** cuando corresponda y la
  etiqueta **Más reciente** solo en la primera.
- Elegir una compilación: la confirmación debe mostrar el logo, los chips y las
  especificaciones, y **Descargar e instalar** debe seguir arrancando la
  descarga con su progreso en la tarjeta superior.
- En **Instalados**, aplicar un Java y volver a abrir el gestor: la tarjeta
  debe quedar marcada como **En uso** y su botón deshabilitado.

### 7. Un solo hogar para el Java y cero descarga oficial en Android

#### Qué cambió

- Los Javas de los proveedores se guardan ahora en
  `<WorkDir>/runtime/<proveedor>/<id>/`, junto al runtime oficial de Mojang
  (`runtime/<componente>/`) y al StepRuntime (`runtime/stepruntime/`). En
  Android la raíz `runtime/` vive siempre en la carpeta privada de la app
  (ver Corrección 36). Ya no existe la carpeta raíz `java/` con contenido
  duplicado.
- Al arrancar, las instalaciones descargadas antes se mueven a `runtime/` y se
  reescriben las rutas `javaManagedPath`, `javaCustomPath` y `javaSystemPath`
  guardadas en `launcher_config.json`, para no perder el Java en uso.
- En Android se eliminan «Descargar Java oficial de Mojang» (Ajustes >
  Descargas) y «Oficial de Mojang» del modo de Java, y el backend nunca
  descarga el runtime oficial: ni al descargar Minecraft, ni al reparar la
  integridad, ni al lanzar una versión antigua. La gestión de Javas y el
  cambio de Java (sistema, gestionado o manual) siguen disponibles.
- Los fondos de imagen y los fondos rotativos se entregan en Android como
  data URI (antes apuntaban a `/bgfile/`, que no existe en la APK y daba 404).
  El selector SAF avisa ahora cuando no puede leer el archivo elegido, en vez
  de interpretarlo como una cancelación.

#### Por qué

- Tener `java/` y `runtime/` separados duplicaba binarios y hacía más fácil
  perder la referencia al Java elegido tras una mudanza de carpeta.
- En Android el juego usa StepRuntime con un Java del sistema/gestionado, así
  que bajar el runtime oficial de Mojang era un desperdicio de datos.
- La WebView de Android tiene `allowFileAccess=false` y el wrapper de fondos
  de escritorio no se instala en la APK: la imagen debía viajar por el binding
  `ReadLocalFile`, igual que ya hacían vídeos, música, capturas y fuentes.

#### API afectada

- `Engine.migrateLegacyJavaDirs`, `javadl.MigrateLegacyRoot`,
  `App.rewriteLegacyJavaPath`.
- `Manager.downloadJavaEnabled`, `Config.DownloadJavaEnabled`,
  `Launcher.ensureOfficialJava` y el evento SAF `common:file-picker-error`.
- `NativeWails/Appearance.ts` (`readBackgroundFile`) y `NativeWails/Dialogs.ts`.

#### Comportamiento anterior/nuevo

- **Antes**: dos carpetas con Java; en Android se podía seguir descargando el
  runtime oficial aunque no se ofreciera; los fondos de imagen no aparecían y
  un fallo del selector se confundía con cancelación.
- **Ahora**: todo bajo `runtime/` con migración automática, Java oficial
  desactivado en Android en todas las rutas, y fondos/música visibles con
  avisos reales de error.

#### Cómo verificar

- Descargar un Java de cada proveedor y comprobar que acaba en
  `runtime/<proveedor>/<id>/`; marcarlo como en uso, reiniciar y seguir
  marcado.
- En Android: descargar una versión y comprobar que no aparece la sección
  «Java» ni peticiones al runtime oficial; poner un fondo de imagen y una
  pista de música y ver que cargan tras reiniciar la app.

### 8. OpenJDK multiarch para Android: un solo proveedor válido en la APK

#### Qué cambió

- Nuevo proveedor `openjdk-android` que instala los binpacks JRE de Zalith
  (`universal.tar.xz` + `bin-arm64.tar.xz`) con OpenJDK 8, 17, 21 y 25
  aarch64. Java 25 (Internal-25, 25.0.3) es el que necesita Minecraft 26.1+.
- En Android solo se registra ese proveedor: Mojang, Temurin y Azul Zulu
  desaparecen del gestor porque sus compilaciones no son utilizables por
  StepRuntime. En escritorio siguen los tres de siempre.
- Ambos archivos se descargan con verificación SHA-256 y se extraen juntos en
  `runtime/openjdk-android/<versión>/`. `CurrentPlatform()` acepta ahora
  Android y `ExtractArchive` soporta `tar.xz`.
- La descarga informa de fases (descargando, verificando, extrayendo,
  instalando) con porcentaje reservado y barra indeterminada cuando no hay
  avance medible.

#### Por qué

- `StepRuntime/runtime/JAVA.md` identifica el binpack OpenJDK multiarch como
  el único Java válido para Android ARM64; los otros proveedores solo ofrecen
  JRE de escritorio.
- La barra se quedaba en 100 % mientras se extraía y registraba el Java, y la
  etiqueta seguía diciendo «Descargando».

#### API afectada

- `Provider/OpenJDKAndroid.go`, `Provider/Registry.go`, `Provider.go`
  (`PhaseReporter`), `Manager.go`, `Events.go`, `Archive.go`, `Platform.go`.
- Frontend: `JavaDownloads.ts`, `JavaManager.ts/.vue` y `DownloadWidget.ts`.

#### Comportamiento anterior/nuevo

- **Antes**: en Android se ofrecían proveedores sin Java ARM64 y el 100 % se
  congelaba durante la extracción.
- **Ahora**: una sola tarjeta válida con cuatro versiones y fases visibles de
  principio a fin; el 100 % solo aparece al terminar de verdad.

#### Cómo verificar

- En la APK, Ajustes > Juego > Descargar muestra solo «OpenJDK para Android»;
  descargar Java 25 y comprobar que se instala en
  `runtime/openjdk-android/jre-25/`.
- En escritorio siguen las tres tarjetas habituales; descargar un JDK grande
  y ver «Verificando → Extrayendo → Instalando → Completado» sin 100 % falso.

## Registros

### 1. Logs detallados con la configuración oficial de log4j

#### Qué cambió

- `internal/Game/Launcher.go`: `buildGameArgs` ya no añade `--log-level` ni
  `--log-config` (no son argumentos válidos de Minecraft y el juego los
  ignoraba).
- Se descarga la configuración oficial declarada en `version.json`
  (`logging.client.file`) a `assets/log_configs/` y se pasa a la JVM con
  `-Dlog4j.configurationFile=<ruta>`.
- Con «Registro detallado» activo se genera una copia del XML con nivel
  `debug`; un nivel explícito (`LogLevel`) o un archivo propio
  (`MinecraftLogConfig`) siguen mandando.

#### Por qué

- `--log-level debug` y `--log-config` no existen en el lanzador de Minecraft:
  el juego los descartaba, así que el interruptor de registros detallados no
  cambiaba nada.
- La configuración de log4j del `version.json` ya se leía y se fusionaba, pero
  nunca se descargaba ni se pasaba a la JVM.

#### API afectada

- Sin bindings nuevos. `AdvancedConfig.MinecraftLogConfig` pasa a ser la ruta
  de un archivo de configuración de log4j; `DetailedLogs` y `LogLevel`
  controlan el nivel.
- `GameLog` sigue recibiendo stdout/stderr y el archivo de log como antes.

#### Comportamiento anterior/nuevo

- **Antes**: el juego arrancaba con su configuración interna y los «logs
  detallados» no aportaban nada.
- **Ahora**: el launcher usa la configuración oficial de la versión y, con
  registros detallados, el log incluye las líneas de nivel debug.

#### Cómo verificar

- Activar «Registro detallado», lanzar el juego y comprobar que el log del
  launcher menciona `Configuración de registros: ...-debug.xml`.
- Confirmar que el archivo de log del juego contiene líneas `[DEBUG]` que antes
  no aparecían. Desactivar el interruptor y ver que vuelve la configuración
  normal.

### 2. Ajustes de registros en Almacenamiento: retención y limpieza

#### Qué cambió

- `internal/Config/v1/Config.go`: `GameLogsConfig` suma `keepDays` (días que
  se conservan los registros, 0 = sin límite) y `maxSizeMB` (tope total de la
  carpeta de registros del launcher y de las partidas, 0 = sin límite). Los
  sanadores devuelven 0 si llega algo negativo y `Config/Defaults.go` arranca
  en 0/0: de fábrica no se borra nada solo.
- `internal/App/Engine/Logs.go`: `PruneLogs(keepDays, maxSizeMB int)` borra
  los registros más viejos que los días configurados y, si el conjunto supera
  el tope de tamaño, sigue borrando del más antiguo al más nuevo hasta bajar
  del límite. Los ficheros en uso (el registro del launcher que se escribe
  ahora y los de las partidas en marcha) nunca se tocan.
- `internal/App/App.go`: al guardar `SetGameLogsConfig` se re-aplica la
  retención al instante; al arrancar, `NewApp` aplica lo guardado en la config
  (`applyLogRetention`), y `ConfigService` regenera los bindings con los dos
  campos nuevos.
- `internal/System/Logger`: el registro del launcher respeta `SetRetention`
  con los días elegidos en los ajustes (antes solo miraba el valor de la
  config heredada).
- Frontend: nuevo grupo «Registros» en `Ajustes > Almacenamiento` con:
  «Abrir registros al caerse el juego» (switch `openOnCrash`), «Conservar
  registros» (7/14/30/60/90 días o sin límite), «Tamaño máximo» (100 MB/250/
  500/1 GB/2 GB o sin límite), «Líneas del visor» (500–10 000, cuántas líneas
  del log en vivo se guardan en memoria), «Abrir carpeta» (abre el explorador
  en la carpeta de registros del launcher) y «Limpiar registros» (borra los
  guardados, conservando los que estén en uso).
- Los ajustes de registros pasan así de persistidos sólo en el antiguo menú
  del panel de Registros a ser ajustes del launcher como el resto.

#### Por qué

- No había forma de limitar cuánto ocupan las carpetas de registros
  (launcher + partidas) ni de borrarlas solas al cabo de un tiempo: la
  carpeta crecía para siempre.
- El antiguo subpanel del panel mezclaba preferencias de vista con ajustes
  reales: se mueven estos últimos a `Ajustes > Almacenamiento`, donde el resto
  de la configuración del launcher ya vive.

#### API afectada

- `ConfigService.SetGameLogsConfig` acepta `keepDays` y `maxSizeMB` (bindings
  regenerados con `wails3 generate bindings -clean=true -ts -i`).
- `launcher_config.json` ⇒ `gameLogs`: `{ maxLines, openOnCrash, keepDays,
  maxSizeMB }`. Las configs antiguas (sin los dos campos nuevos) abren con 0.
- `Engine.PruneLogs(keepDays, maxSizeMB int) LogCleanupResult`.

#### Comportamiento anterior/nuevo

- **Antes**: los registros se acumulaban sin límite; «Borrar» existía solo
  desde el panel de Registros.
- **Ahora**: se configure días y/o tamaño en Almacenamiento, la retención se
  aplica sola al arrancar y al guardar el ajuste; el botón «Limpiar
  registros» hace lo mismo que «Borrar todos» sin abrir el panel.

#### Cómo verificar

- Abrir `Ajustes > Almacenamiento`: «Registros» muestra «Conservar
  registros», «Tamaño máximo», «Líneas del visor» y los botones «Abrir
  carpeta» y «Limpiar registros». Colocar «7 días» sin registros previos,
  cerrar y reabrir la config: el valor sigue guardado.
- Crear registros de más de N días y reiniciar: desaparecen al arrancar.
- Pulsar «Abrir carpeta» ⇒ se abre el explorador en la carpeta de registros;
  «Limpiar registros» pide confirmación y conserva los registros en uso.

### 3. Panel de registros: fuera el menú de configuración

#### Qué cambió

- `Logs/LogsPanel.vue`: se elimina el botón de configuración y su subpanel
  completo (el modal con «Autoscroll», «Líneas del launcher», «Abrir al
  caerse» y «Líneas máximas del visor»). Las preferencias de vista pasan a la
  nueva barra `.logs-toolbar` dentro del propio panel: «Autoscroll» y
  «Líneas del launcher» como interruptores inline de sesión.
- Las preferencias de vista ya no persisten (autoscroll y líneas del launcher
  son de sesión); «Abrir al caerse» y «Líneas máximas» pasan a
  `Ajustes > Almacenamiento > Registros` como ajustes del launcher.
- La cabecera muestra la pestaña activa y un resumen: «N registros guardados ·
  tamaño total» calculado de los registros del juego y del launcher. Si aún
  no cargó, se omite; sin registros, dice «Sin registros guardados».
- La barra de vista tiene una nota que remite los ajustes de retención a
  `Ajustes > Almacenamiento > Registros`.
- `Logs/Styles/LogsPanel.scss`: se borran los estilos `.logs-config-*`; nuevos
  `.logs-meta` y `.logs-toolbar-hint`.
- `Logs/Components/LogsViewer`: el visor deja de pintarse dentro de una
  «burbuja» (fondo, radio y sombra) que enmarcaba incluso el mensaje de
  «No hay ninguna partida en marcha»; ahora es el propio contenido a sangre
  con el panel, como el resto de los registros en pantalla.

#### Por qué

- El panel de Registros mezclaba preferencias de sesión (autoscroll, líneas
  del launcher) con ajustes reales del launcher en un subpanel propio que no
  respetaba el sistema de ajustes ni se adaptaba al zoom global.
- La burbuja del visor resaltaba el vacío: el texto se veía dentro de un
  marco con fondo diferenciado cuando no hay nada elegido.

#### API afectada

- Sin bindings afectados. El panel deja de importar `setOpenOnCrash` y
  `setMaxLines` de `LogsPanel.ts`; ambos viven en `SettingsBackend`
  (`openOnCrash`, `maxLines`).

#### Comportamiento anterior/nuevo

- **Antes**: el engranaje abría un modal con cuatro controles; cerrarlo
  era con la X o fuera del panel.
- **Ahora**: la vista se controla con dos interruptores inline y los ajustes
  reales viven en Almacenamiento; la cabecera enseña pestaña y resumen.

#### Cómo verificar

- Abrir Registros: no hay engranaje; la barra bajo la cabecera tiene
  «Autoscroll» y (salvo en la pestaña del launcher) «Líneas del launcher».
- La cabecera muestra «Partidas en marcha» / «Registros del juego» /
  «Registros del launcher» con el resumen debajo.
- `Ajustes > Almacenamiento > Registros` guarda «Abrir registros al caerse
  el juego» y «Líneas máximas del visor».

### 4. Registros por versión en Android

#### Qué cambió

- En Android el registro del juego se guarda en
  `<WorkDir>/logs/<versión>/StepLauncher-<versión>.log` (sin fecha en el
  nombre) y los del motor, en la misma carpeta, como
  `StepRuntime.running.log` y `StepRuntime.jvm.log`.
- En una instancia, la carpeta es `<carpeta de la instancia>/logs/<versión>/`.
- El panel de registros agrupa esas subcarpetas: el nombre mostrado lleva la
  versión delante (`26.3/StepLauncher-26.3.log`) y las pestañas se reparten los
  archivos de la misma carpeta (el juego enseña todo lo que no es
  `StepRuntime*`; el motor, solo los `StepRuntime*.log`).
- La retención (`Ajustes > Almacenamiento > Registros`) y la limpieza de
  archivos temporales recorren las subcarpetas de versión.
- En escritorio **no cambia nada**: siguen un archivo por día en
  `<WorkDir>/logs/game` y `<WorkDir>/logs/stepruntime`.

#### Por qué

- En Android la carpeta de registros se llenaba con un archivo por partida y
  por día, con nombres largos difíciles de leer en pantalla pequeña.
- Al diagnosticar un fallo de una versión concreta había que abrir varios
  archivos con fecha para reconstruir qué había pasado.

#### API afectada

- `gamelog.GameLogConfig` gana `AndroidLayout`; `GameLogManager` recuerda la
  ruta real abierta para `GetLogPath`.
- `game.ListVersionLogFilesIn` y `game.ReadVersionLogFileIn` listan y leen los
  registros por versión; `game.LaunchManager.LogDir` devuelve la base en
  Android.
- `process.StepRuntimeLogDir` decide la carpeta del motor y
  `StartStepRuntimeSession` usa nombres fijos en Android.
- Los bindings del panel (`ListGameLogs`, `ReadGameLog`, `ListStepRuntimeLogs`,
  `ReadStepRuntimeLog`, `OpenLogFile`, `OpenLogFolder`) aceptan nombres con
  `versión/` y no cambian de firma.

#### Comportamiento anterior/nuevo

- **Antes**: `logs/game/StepLauncher-26.3-2026-12-05.log` y
  `logs/stepruntime/StepRuntime-2026-12-05_15-04-05.running.log`.
- **Ahora**: `logs/26.3/StepLauncher-26.3.log`,
  `logs/26.3/StepRuntime.running.log` y `logs/26.3/StepRuntime.jvm.log`.

#### Cómo verificar

- Lanzar una versión en Android y abrir Registros: aparece una entrada por
  versión con el nombre `versión/StepLauncher-versión.log`; la pestaña del
  motor enseña `versión/StepRuntime.running.log` y `...jvm.log`.
- En escritorio, lanzar y comprobar que siguen los archivos con fecha.

## La aplicacion en si

### 4. Version real de la aplicacion a 2.7.0

#### Que cambio

- `build/config.yml` informa la version `2.7.0`.
- `internal/Config/Version/version.go`: `AppVersion = "2.7.0"`.
- `frontend/package.json`: 2.7.0.
- El centro de noticias suma la entrada 2.7.0 (nueva carpeta
  `News/StepLauncher-2.7.0/` con su `news.json` y su Markdown) y actualiza
  `News/index.json` (latest = 2.7.0), manteniendo la 2.6.0 en lista.

#### Por que

- El boton y panel de mods ya no son una probeta: era el motivo real para
  subir el número de la version.

#### API afectada

- Ninguna externa: build Wails incluye la version del propio config.

#### Comportamiento anterior/nuevo

- **Antes**: la app se presentaba como 2.6.0, con el botón Mods en "Pronto".
- **Ahora**: la app se presenta como 2.7.0 con el panel de Mods operativo.

### 5. Nuevo apartado "Acerca de" en la configuracion

#### Que cambio

- El panel de configuracion suma una seccion "Acerca de" con el banner del launcher, informacion sobre NovaStepStudio, enlaces a GitHub (contribuir), terminos y condiciones y politica de privacidad, detalles tecnicos del launcher y creditos a terceros.

#### Por que

- Dar visibilidad al estudio, al proyecto y a la licencia desde la propia app.

#### API afectada

- `NativeWails.System.getLauncherVersionInfo` (version, nombre y autor del launcher).

#### Comportamiento anterior/nuevo

- **Antes**: la configuracion no tenia un apartado dedicado a la informacion del launcher.
- **Ahora**: la barra lateral incluye "Acerca de" con todos esos datos y enlaces que se abren en el navegador del sistema.

#### Como verificar

- Abrir Configuracion, seleccionar "Acerca de", comprobar el banner y los enlaces.

### 6. Texto de las tarjetas del paso de Configuracion sin salirse de la caja

#### Que cambio

- `Welcome/Components/StepConfigure/StepConfigure.vue`: las cuatro tarjetas del
  paso dejan de ser `fieldset` + `legend` y pasan a `div` + titulo, igual que
  las tarjetas del paso "Casi listos".
- `Welcome/Components/StepConfigure/Styles/StepConfigure.scss`: la tarjeta
  mantiene `min-width: 0`, su titulo ya no se dibuja sobre el borde y los textos
  de ayuda envuelven palabras largas para no rebasar la caja.

#### Por que

- El `fieldset` tiene un ancho minimo intrinseco y su `legend` se pinta encima
  del borde: con el espaciado de letras de la interfaz el titulo parecia salirse
  de la tarjeta y daba la impresion de una interfaz rota.

#### API afectada

- Ninguna: cambio visual acotado al cuarto paso de la pantalla de bienvenida.

#### Comportamiento anterior/nuevo

- **Antes**: el titulo de una tarjeta podia dibujarse fuera de la caja o sobre
  su borde.
- **Ahora**: el titulo queda dentro de la tarjeta, como una linea mas, y parte
  en varias lineas si el espacio es estrecho.

#### Como verificar

- Abrir la bienvenida en el paso "Configuracion del launcher" y comprobar que
  "Comportamiento", "Minecraft", "Almacenamiento" y "Cosas basicas" quedan
  dentro de sus cajas en cualquier ancho de ventana.

### 7. Botones del tray conectados con la interfaz

#### Que cambio

- `MainMenu/MainMenu.ts` escucha los eventos del tray
  (`tray_open_settings`, `tray_open_instances`, `tray_open_downloads`,
  `tray_launch_version`, `tray_launch_instance` y `tray_account_selected`) y
  ejecuta las mismas acciones que los botones del menu principal.
- El menu del tray abre la web correcta (`steplauncher.pages.dev`) y
  "Recargar Interfaz" recrea la ventana si estaba destruida.

#### Por que

- El backend ya emitia los eventos, pero ningun componente del frontend los
  escuchaba: al pulsar "Configuracion", "Abrir Instancias" o "Abrir Descargas"
  la ventana aparecia sin abrir el panel correspondiente.

#### API afectada

- `internal/App/Tray/Tray.go`: URL de "Pagina Principal" y recreacion de la
  ventana al recargar.
- `MainMenu/MainMenu.ts`: suscripcion a los eventos del tray sin duplicar la
  logica de apertura de paneles ni el lanzamiento de versiones/instancias.

#### Comportamiento anterior/nuevo

- **Antes**: varios botones del tray no producian ningun cambio visible.
- **Ahora**: abren su panel, lanzan la version o instancia elegida y
  sincronizan la cuenta seleccionada.

#### Como verificar

- Con el launcher en la bandeja, pulsar "Configuracion", "Abrir Instancias" y
  "Abrir Descargas": cada uno debe traer la ventana y abrir su panel. Probar
  tambien "Jugar" desde "Ultimas Sesiones" y cambiar de cuenta desde el tray.

### 8. Java descargado ejecutable en Linux y macOS

#### Que cambio

- `Game/Launch/Java.go`: al resolver el Java oficial descargado por el
  launcher se marcan como ejecutables (`0755`) todos los binarios de su
  carpeta `bin`, incluido `java` y `jspawnhelper`.

#### Por que

- El sistema de descargas escribe los archivos con modo `0644`. En Linux y
  macOS eso deja el binario descargado sin permiso de ejecucion y el sistema
  bloquea el arranque de Minecraft con "permission denied".

#### API afectada

- `launch.resolveOfficialJava`: nueva funcion `ensureJavaExecutable`, que solo
  actua en Unix y es idempotente.

#### Comportamiento anterior/nuevo

- **Antes**: el Java descargado no se podia ejecutar en Linux/macOS hasta
  corregir los permisos a mano.
- **Ahora**: el launcher corrige el permiso al resolver el Java y el juego
  arranca sin intervencion del usuario, incluso con runtimes ya descargados.

#### Como verificar

- En Linux, borrar o conservar un runtime descargado sin `+x`, lanzar una
  version que use el Java oficial y comprobar que `java -version` se ejecuta y
  Minecraft abre sin errores de permisos.

### 9. Paso de cuenta con confirmacion visible y avance automatico

#### Que cambio

- `Welcome/Components/StepAccount/StepAccount.vue` separa el evento de exito
  del formulario (`@done`) del de cancelacion (`@cancel`) y deja de mostrar el
  formulario cuando la cuenta ya esta lista.
- `StepAccount.ts` refresca la cuenta compartida, muestra un aviso de exito con
  el nombre del jugador y emite `completed`.
- `Welcome.vue` escucha `completed` y avanza al paso siguiente con `next()`.

#### Por que

- Al iniciar sesion correctamente, la bienvenida se quedaba en el formulario:
  no habia avance ni confirmacion de que la sesion hubiera funcionado.

#### API afectada

- Evento `completed` de `StepAccount` (interno de la pantalla de bienvenida).
- La tienda de cuentas se refresca despues del alta, como en el panel normal.

#### Comportamiento anterior/nuevo

- **Antes**: tras un login exitoso seguia visible el formulario y el usuario
  no sabia si habia entrado ni como continuar.
- **Ahora**: aparece el aviso "Cuenta lista", se muestra la cuenta elegida y la
  bienvenida pasa sola al paso "Casi listos". Si se vuelve atras, el paso
  ensena la cuenta ya vinculada en lugar de pedir otra vez los datos.

#### Como verificar

- Recorrer la bienvenida hasta "Crear una cuenta", iniciar sesion con una
  cuenta valida y comprobar que el aviso de exito aparece y que la pantalla
  avanza al paso siguiente. Volver atras y ver que ya no se muestra el
  formulario, sino la cuenta elegida.

### 10. Aviso de "sin internet" solo cuando el corte es real

#### Que cambio

- `Common/Composables/Connectivity.ts`: un solo sondeo fallido ya no marca la
  app como offline. Se exigen dos fallos seguidos y, si el backend aun no
  responde, no se da la red por perdida (en algunos webviews
  `navigator.onLine` informa `false` aunque haya conexion).
- `internal/App/Services/online.go`: el sondeo prueba varios destinos en
  paralelo (IPs publicas y los servicios que usa el launcher) con un
  presupuesto comun de 3 s; antes bastaba con que fallara una IP bloqueada por
  el router o el ISP para declarar que no habia internet.

#### Por que

- El aviso "Sin conexion y con cuenta online" saltaba con internet funcionando:
  un unico dial fallido, una IP de prueba bloqueada o un `navigator.onLine`
  incorrecto encendian el estado offline sin confirmacion.

#### API afectada

- `IsOnline` sigue devolviendo `bool`; cambia como se calcula por dentro.
- `Connectivity.ts` mantiene `isOnline` e `isOffline` para el resto de la app.

#### Comportamiento anterior/nuevo

- **Antes**: un fallo aislado del sondeo mostraba badges de "sin conexion" y el
  aviso de cambiar a una cuenta Offline aunque hubiera internet.
- **Ahora**: el estado offline solo aparece tras dos fallos consecutivos del
  backend y se recupera en cuanto un destino responde.

#### Como verificar

- Con internet, abrir el launcher y comprobar que no aparece el aviso de cuenta
  online sin conexion. Despues, cortar la red de verdad y ver que el aviso
  aparece en el siguiente par de sondeos.

### 11. Buscador de ajustes plegado en la cabecera

#### Que cambio

- El buscador deja de ocupar una fila completa debajo del titulo: ahora vive
  en la cabecera, junto al boton de cerrar, como un boton de lupa.
- Al tocarlo se despliega hasta un ancho limitado (no el 100 %) y el campo
  recibe el foco automaticamente, asi que se puede escribir sin otro clic.
- Al salir del campo sin texto se vuelve a plegar; con texto sigue abierto
  para poder borrar la busqueda. El icono queda centrado dentro del boton.

#### Por que

- La fila completa de busqueda robaba altura al cuerpo de los ajustes y solo
  se usaba mientras se buscaba algo.

#### API afectada

- `Settings/SettingsModal.vue`, `Settings/SettingsModal.ts` y
  `Settings/Styles/SettingsModal.scss`: estado `searchExpanded`, enfoque con
  `nextTick` y estilos del buscador compacto.

#### Comportamiento anterior/nuevo

- **Antes**: buscador siempre visible a lo ancho, debajo de la cabecera.
- **Ahora**: boton de lupa junto al cierre; al tocarlo se abre un campo corto
  y enfocado, y el cuerpo de los ajustes gana esa fila.

#### Como verificar

- Abrir Configuracion, tocar la lupa junto a la X, escribir "java" y ver los
  resultados sin hacer clic en el campo. Salir del campo con el texto borrado
  y comprobar que vuelve a quedar solo la lupa.

### 12. Posicionamiento de los elementos de la interfaz

#### Que cambio

- Nuevo grupo **Posicionamiento** en Apariencia con un unico mapa 3x3 que
  muestra a la vez la barra lateral, la hotbar, el widget de usuario, el
  widget de descarga y las notificaciones en su sitio.
- Se elige el elemento con un chip y se pulsa una casilla; las posiciones no
  admitidas por ese elemento salen atenuadas. Si la casilla ya esta ocupada,
  los dos elementos se intercambian (o el desplazado recala en su primera
  casilla libre si no admite la que se deja).
- Catalogos: barra lateral centro-izquierda/centro-derecha, hotbar
  arriba/abajo en el centro, widgets las cuatro esquinas y notificaciones
  esquinas mas centros arriba/abajo (nunca centros laterales).
- El backend guarda las cinco posiciones y el saneado garantiza que dos
  elementos nunca compartan casilla, tambien en archivos editados a mano.

#### Por que

- La barra, la hotbar, los widgets y los avisos estaban fijos en SCSS o, en
  el caso de los avisos, tenian una preferencia guardada que no pintaba nada.
- Un mapa unico permite ver toda la distribucion de un vistazo y evita
  solapes sin recurrir a desplegables.

#### API afectada

- Nuevo componente `Settings/Components/PositionPicker/` (trio Vue + SCSS) y
  grupo `positioning` en `Settings/Sections/AppearanceSection.ts`.
- `Common/Composables/Appearance.ts`: tipos `UiPosition`, catalogos, cuatro
  refs nuevas y atributos `data-*-position` publicados en `:root`.
- SCSS de `MainMenu`, `MainSidebar`, `MainDock`, `DownloadWidget` y
  `UiNotifications`: reglas segun el atributo elegido.
- `internal/Config/v1/Config.go`, `Defaults.go`, `Config.go` y
  `internal/Config/Sanitize.go`: claves, defectos, catalogos y exclusividad.
- Los tipos generados por Wails se leen con molde local hasta la siguiente
  regeneracion de bindings (`wails3 build`).

#### Comportamiento anterior/nuevo

- **Antes**: todo estaba en su sitio por defecto y `notificationPosition` se
  guardaba pero siempre se pintaba arriba en el centro.
- **Ahora**: cada elemento se mueve al instante, la eleccion persiste y los
  avisos respetan la posicion guardada.

#### Como verificar

- Abrir Apariencia → Posicionamiento: las cinco piezas salen en casillas
  distintas. Mover el widget de usuario a la casilla del de descarga y ver
  que este recala en otra esquina; mover los avisos a una esquina y provocar
  un aviso para verlo aparecer ahi. Reiniciar y comprobar que se conserva.

### 13. Zoom cargado antes que el resto de la configuracion

#### Que cambio

- La escala de la interfaz se lee y aplica en cuanto se crea el bootstrap, en
  paralelo con la intro y sin esperar a la carga de apariencia, fondo ni
  ajustes.
- `loadAppearanceFromBackend` ya no espera la escala ni la aplica: la aplica
  `loadUiScaleFromBackend`, que ademas evita repetir la lectura.

#### Por que

- El zoom venia dentro de la carga de apariencia, por detras de la llamada
  mas lenta, y solo se veia aplicado al llegar al mensaje final.

#### API afectada

- `Common/Composables/Appearance.ts`: nueva `loadUiScaleFromBackend` y carga
  de apariencia sin `getUiScale`.
- `Bootstrap/Bootstrap.ts`: arranca el zoom al crear el estado y lo espera
  como primer paso de la secuencia.

#### Comportamiento anterior/nuevo

- **Antes**: el zoom esperaba a que terminara de cargar toda la apariencia.
- **Ahora**: se aplica al toque en cuanto responde el binding, antes que
  cualquier otra preferencia y sin esperar al cartel de "Aplicando
  configuracion".

#### Como verificar

- Poner el zoom al 150 %, cerrar y abrir el launcher: la interfaz ya arranca
  escalada desde el primer fotograma del menu.

### 14. Banco de pruebas de intros en Pantalla de carga

#### Que cambio

- Seis intros registradas con nombre propio: **Ruleta** (la de siempre,
  intacta), **Bastidor** (un visor con escuadras), **Marea** (ondas de líneas
  finas), **Umbral** (un marco con compuertas), **Sintonía** (un dial con
  aguja y graduaciones) y **Cénit** (una línea con remates). El bootstrap
  pinta la elegida.
- Todas muestran el nombre completo **STEPLAUNCHER** en mayúsculas (Ruleta ya
  lo hacía y no se toca), con el tamaño ajustado a doce letras.
- Los estilos de carga alternativos también se pulen: puntos que suben
  desfasados, órbita con anillo discontinuo y barrido sobre pista. La barra
  sigue siendo la opción por defecto y no se toca. Los tres van debajo del
  texto de estado, en flujo, para no colisionar con él.
- Nuevo grupo **Pantalla de carga** en Apariencia con las seis tarjetas, un
  botón **Reproducir intro** que abre una vista previa a pantalla completa y
  controles de colores, tipografia y estilo de avance (barra, puntos, orbita
  o pulso).
- La tipografia puede ser **La del launcher** (destacada o secundaria, en vivo)
  o una pila propia; ademas se ajustan peso (regular, negrita, extra),
  espaciado (compacto, normal, abierto) y tamaño (pequeño, mediano, grande).
- Las tarjetas del catálogo van sin miniaturas: nombre, numero y descripcion.
  Los tres colores se apilan en filas en vez de ir uno al lado del otro.
- La vista previa se remonta en cada reproduccion para que los temporizadores
  arranquen de cero; los avisos de carga usan el mismo estilo que el
  arranque real.
- La eleccion se guarda al toque en `launcher_config.json` y se aplica al
  abrir el launcher: la apariencia se carga antes de montar ninguna intro y
  la animacion elegida arranca 1 segundo despues de aplicada. Asi nunca se
  ve Ruleta antes de la intro configurada.

#### Por que

- Solo existia una intro fija y no habia forma de probar el arranque sin
  reiniciar el launcher ni de comparar estilos de carga.

#### API afectada

- `Common/Composables/Appearance.ts` guarda los refs de la pantalla de carga
  y los publica como variables `--sl-intro-*`; `LoadingScreen.ts` expone los
  setters que confirman al toque sin una segunda escritura.
- `Bootstrap/Registry.ts`: registro unico con id, nombre y componente de cada
  intro; `Bootstrap.vue` pinta la elegida tras 1 s y el estilo de avance.
- Intros nuevas `IntroBastidor/`, `IntroMarea/`, `IntroUmbral/`,
  `IntroSintonia/` e `IntroCenit/` bajo `Bootstrap/Components/`, con el mismo
  contrato `finished` que la intro actual. Nuevos keyframes `sl-loader-dot`
  y `sl-loader-scan` en `_motion.scss`.
- `Settings/Components/LoadingScreenEditor/` y grupo `loadingScreen` en
  `AppearanceSection.ts`.
- `internal/Config/v1/Config.go`, `Defaults.go`, `Config.go` y
  `internal/Config/Sanitize.go`: nueve claves en `appearance`, defectos,
  catalogos y saneado de enums y colores. Los tipos generados se leen con
  molde local hasta la siguiente regeneracion de bindings.

#### Comportamiento anterior/nuevo

- **Antes**: una sola intro y una barra de progreso fija.
- **Ahora**: seis intros reproducibles, personalizables y persistentes; la
  eleccion se aplica al instante al arrancar y su animacion espera 1 s.

#### Como verificar

- Abrir Apariencia → Pantalla de carga, elegir Bastidor y pulsar Reproducir:
  sale el visor con escuadras y STEPLAUNCHER. Cambiar el acento y la
  tipografia, elegir Órbita y volver a reproducir. Cerrar y abrir el launcher:
  la pantalla elegida aparece sola, un segundo despues, con los mismos colores.

### 15. Botones del menú que solo aparecen cuando tienen contenido

#### Que cambio

- Capturas, Versión y Mods instalados ya no se pintan en la barra lateral ni
  en el dock mientras no tengan con qué trabajar: capturas de juego, alguna
  versión de Minecraft instalada o algún mod instalado (global o en una
  instancia).
- La disponibilidad se consulta al abrir el menú y se recalcula al cargar o
  borrar capturas, versiones y mods. Es un filtro de pintado: el editor de
  menú y `menuHidden` siguen funcionando igual.

#### Por que

- Un botón que abre un panel vacíoInvitaba a huscar contenido que no existía.

#### API afectada

- Nuevo `Common/Composables/MenuAvailability.ts` con estado compartido y una
  sola consulta de `listScreenshots`, `listDownloadedVersions`,
  `listGameInstances` y `listInstalledContent`.
- Filtro en `MainSidebar.ts` y `MainDock.ts`; arranque en `MainMenu.ts` y
  recálculo desde `Downloads.ts`, `ModManagerPanel.ts` y
  `ScreenshotsPanel.ts`. Sin cambios en `MENU_REGISTRY` ni en la persistencia.

#### Comportamiento anterior/nuevo

- **Antes**: los tres botones estaban siempre visibles y abrían paneles vacíos.
- **Ahora**: solo aparecen cuando hay datos, y vuelven a aparecer en cuanto
  se instala o se guarda contenido.

#### Como verificar

- Con una instalación sin capturas ni versiones ni mods, esos tres botones
  no salen. Instalar una versión hace aparecer Versión; añadir un mod hace
  aparecer Mods instalados.

### 16. La app se identifica como StepLauncher en Android

#### Que cambio

- `build/android/app/build.gradle`: `applicationId` pasa a
  `dev.github.novastepstudio.steplauncher`, `versionName` a `2.7.0` y
  `versionCode` a `20700`. `Taskfile.yml` usa el mismo id para instalar y
  abrir la app en el telefono.
- `strings.xml` nombra la app «StepLauncher» y `themes.xml`/`colors.xml`
  adoptan la paleta del launcher; el tema pasa a llamarse
  `Theme.StepLauncher`.
- Los mipmaps del proyecto (la «W» generica de Wails) se sustituyen por el
  logotipo de StepLauncher tomado de `build/appicon.png` en todos los tamaños,
  con su icono redondo y su icono adaptativo (primer plano del logotipo,
  fondo oscuro).
- `AndroidManifest.xml` anade la consulta de `ACTION_SEND` para que el
  sistema encuentre aplicaciones con las que compartir archivos.

#### Por que

- Una APK con id, nombre, tema e icono genericos no se reconoce como
  StepLauncher en el telefono ni se distingue de cualquier ejemplo de Wails.

#### API afectada

- Ninguna del frontend. Cambian recursos y configuracion del modulo
  `build/android/`: `AndroidManifest.xml`, `app/build.gradle`, `Taskfile.yml`
  y `app/src/main/res/` (strings, colores, tema, XML de FileProvider y
  mipmaps).

#### Comportamiento anterior/nuevo

- **Antes**: el telefono mostraba «Wails App», el icono «W», paquete
  `com.wails.app` y version `1.0`.
- **Ahora**: muestra «StepLauncher», el icono del launcher, el paquete
  `dev.github.novastepstudio.steplauncher` y la version `2.7.0`.

#### Como verificar

- Compilar la APK con `task android:assemble:apk`, instalarla y comprobar
  nombre, icono y version en el cajon de aplicaciones y en Ajustes > Apps.

### 17. Funciones de escritorio fuera de Android y almacenamiento compartido

#### Que cambio

- Nuevo `Common/Composables/Platform.ts`: detecta Android por el puente
  `wails.platform()` (y por el userAgent en desarrollo). El backend expone
  `platform.IsAndroid()`.
- El panel de ajustes descarta en Android: estado en Discord, pantalla
  completa del launcher, iniciar con el sistema, minimizar al cerrar,
  ocultar el launcher al jugar, el grupo Juego > Ventana y la seccion Atajos.
  La bienvenida oculta igualmente minimizar y ocultar el launcher.
- El backend no crea bandeja, no registra el hook de cierre, no aplica
  pantalla completa, no toca el autostart y desactiva la presencia de
  Discord cuando corre en Android. Las aperturas por `xdg-open`/`explorer`
  devuelven un aviso en vez de ejecutar un comando sin permiso.
- La actividad se fuerza a horizontal (`sensorLandscape`) y oculta barra de
  estado y botones de navegacion con `WindowInsetsController` una sola vez al
  tomar foco. El WebView y el layout pintan sobre fondo opaco del color del
  launcher para evitar destellos; `configChanges` ampliado para no recrear
  la actividad.
- `main.go` usa un arranque minimo en Android: sirve los assets embebidos con
  `AssetFileServerFS` directo (sin el wrapper de fondos), sin instancia unica,
  sin opciones de WebView2/Linux y sin servicio de notificaciones de escritorio.
  Estas piezas no existen en la APK y hacian que el WebView recargase en bucle.
- El boton Atrás ya no cierra la app: primero pasa por la pila de Escape del
  frontend y, como ultimo recurso, por el menu principal, que cierra el panel
  abierto. Si no hay nada abierto no hace nada.
- En Android el zoom de la interfaz arranca al 60 % y el maximo es 125 %
  (escritorio: 100 % y 200 %). Se limita en el deslizador, en los atajos y en
  el backend (`UIScale`).
- Se ocultan en Android todas las acciones de abrir carpetas o archivos del
  sistema: registros (panel y dialogo de crash), instancias, mods instalados y
  Javas. No se tocan los selectores de personalizacion (fondos, iconos,
  JavaAgent, rutas de perfil).
- La carpeta de trabajo en Android pasa al almacenamiento externo de la app
  (`Android/data/<id>/files/.StepLauncher`), no al privado `getFilesDir()`.
  `file_paths.xml` expone esa carpeta y la interna a traves de FileProvider
  para poder compartir registros.

#### Por que

- Bandeja, autostart, maximizar ventanas, atajos de teclado y Discord son
  funciones de escritorio que no existen (o no tienen permiso) en una APK.
- El almacenamiento privado ocultaba los logs justo cuando se necesitan para
  diagnosticar la version de prueba y compartirlos.

#### API afectada

- `Common/Composables/Platform.ts`, `SettingsModal.ts`,
  `Welcome/Components/StepConfigure/StepConfigure.vue`,
  `Common/Composables/Window.ts` y `Common/Composables/RichPresence.ts`.
- Go: `internal/System/Platform/Platform.go` (`IsAndroid`),
  `internal/App/Services/system.go`, `internal/App/App.go`,
  `internal/Config/Engine/Directory.go`, `internal/Game/Process/Open.go` y
  `internal/Game/Mods/Manage.go`.

#### Comportamiento anterior/nuevo

- **Antes**: la interfaz mostraba opciones que en Android no funcionaban, los
  datos quedaban en el almacenamiento privado, la pantalla podia girar, se
  veian los controles del sistema, parpadeaba y Atras salia de la app.
- **Ahora**: esas opciones no se muestran, la carpeta es visible y compartible,
  la app abre en horizontal y a pantalla completa sin parpadeo, y Atras
  cierra primero lo abierto sin salir nunca de la app.

#### Como verificar

- Abrir Ajustes en la APK: General ya no trae Discord, pantalla completa,
  autostart, bandeja ni ocultar al jugar; Juego no trae Ventana; Atajos no
  aparece; Almacenamiento > Ubicacion senala la carpeta compartida.

### 18. Buscar actualizaciones eliminado por completo

#### Que cambio

- Se retira el interruptor «Buscar actualizaciones al abrir» de Ajustes y
  del paso de Configuracion de la bienvenida.
- El arranque ya no consulta la preferencia ni lanza ninguna comprobacion;
  se desactiva el actualizador de Wails y se eliminan los bindings y el
  codigo del actualizador (`CheckForUpdates`, `ApplyUpdate`, `Wails*`,
  `Update.go`, los `updater_*.go` y el proveedor de GitHub).
- La clave `checkForUpdatesOnStart` desaparece de la configuracion.

#### Por que

- No se quiere que el usuario tenga que actualizar el programa cada cierto
  tiempo, ni en Android ni en escritorio.

#### API afectada

- Frontend: `GeneralSection.ts`, `SettingsBackend.ts`,
  `Common/NativeWails/Config.ts` y `StepConfigure.vue`.
- Backend: `main.go`, `internal/App/App.go`, `internal/App/Services/system.go`,
  `internal/App/Services/config.go`, `internal/Config/` y
  `internal/App/Engine/Engine.go`. Se conservan los bindings generados
  antiguos sin uso (no se editan a mano).

#### Comportamiento anterior/nuevo

- **Antes**: al abrir se consultaba GitHub si el ajuste estaba activo y el
  panel ofrecia el interruptor.
- **Ahora**: no hay consulta, aviso ni ajuste de actualizaciones.

#### Como verificar

- Abrir el launcher en escritorio y en Android: no aparece el interruptor y
  no se emite ninguna peticion a la API de releases al arrancar.

### 19. Repositorio más limpio: generados de Android fuera de Git

#### Que cambio

- `.gitignore` del launcher ignora los generados de la APK (`.gradle/`, `build/`,
  `app/build/`, `gen/`, `libwails.so`, APK/AAB y `local.properties`) y deja
  visibles solo las fuentes: Java, recursos, Gradle, `gradlew`, `Taskfile.yml`
  y `overlay.json`.
- `.gitignore` raíz ignora los clones de investigación de StepRuntime
  (`02-pojav-launcher/` y `03-zalith-launcher/`, casi 900 MB entre ambos),
  conservando las notas propias de `01/`, `04/` y `analisis/`.

#### Por que

- El estado de Git mostraba cientos de miles de archivos de repositorios
  clonados solo como referencia y de artefactos que Wails/Gradle regeneran.

#### API afectada

- `.gitignore` (raíz) y `launcher/.gitignore`. Ninguna API de la app.

#### Comportamiento anterior/nuevo

- **Antes**: `git status` mostraba los clones completos y todo el árbol de
  compilación de Android.
- **Ahora**: solo aparecen las fuentes que realmente hay que versionar.

#### Como verificar

- `git status -uall -- StepRuntime/research launcher/build/android`: solo
  archivos de código, recursos y notas; ningún `.gradle/`, `build/` ni `.so`.

### 20. Animación y fondo personalizados en la pantalla de carga

#### Qué cambió

- La sección **Apariencia → Pantalla de carga** suma dos opciones nuevas:
  **Animación personalizada** e **Imagen de fondo**. Se eligen con el
  explorador nativo y se guardan al toque, igual que el resto de la apariencia.
- La animación acepta **WEBM, MP4 y GIF** (los formatos que ya importa el
  backend). Si hay animación, ocupa el **100 % × 100 % del bootstrap**, se
  reproduce en bucle silenciado y sustituye por completo la intro elegida, el
  texto de estado y la barra de progreso. Los 15 s son solo una recomendación
  de duración del archivo: el bucle no se corta a los 15 s.
- El fondo personalizado pone una imagen a `cover` en vez del color sólido de
  la intro. Solo se ve cuando **no** hay animación: si la hay, la animación
  manda y tapa el fondo. Se aplica tanto al arrancar como en la vista previa
  de «Reproducir intro».
- Un deslizador de **opacidad (0–100 %)** atenúa a la vez la imagen de fondo y
  el vídeo/GIF, para que el contenido se lea por encima.
- Nuevo interruptor **Ocultar contenido central**: quita la intro de
  STEPLAUNCHER y deja solo el fondo con el avance. Con una animación a pantalla
  completa el contenido central ya queda tapado por el vídeo.
- La barra de carga del bootstrap se unifica con la de la vista previa:
  misma altura (0,5 rem), mismo redondeado y misma pista (`--sl-intro-surface`).
- Un GIF se pinta con `<img>` (animado en cualquier webview); MP4 y WEBM van
  por `<video>` con `autoplay muted loop playsinline`.
- Quitar cualquiera de las dos opciones devuelve la pantalla a su estado
  anterior (intro + color de la intro) sin reiniciar el launcher.

#### Por qué

- Hasta ahora la pantalla de carga solo permitía elegir entre seis intros
  propias y un color sólido: no había forma de poner una animación propia ni
  una imagen de fondo.
- La animación se reproduce en bucle porque el arranque no tiene una duración
  fija: cortarla a 15 s dejaría la pantalla congelada en arranques largos.

#### API afectada

- `internal/Config/v1/Config.go`: nuevos campos `introVideoPath`,
  `introBgImagePath`, `introMediaOpacity` e `introCentralHidden` en
  `appearance` (defectos vacío/vacío/100/false, saneados en
  `internal/Config/Sanitize.go`).
- `Common/Composables/Appearance.ts`: refs nuevas, foto del backend,
  restablecido y publicación de `--sl-intro-bg-image`.
- `Common/Composables/LoadingScreen.ts`: `setIntroVideo`, `setIntroBgImage` y
  `resolveIntroMedia`, que resuelve las rutas con `readVideoAsDataUri` y
  `readBackgroundFile` (reutiliza `ReadLocalFile`, sin bindings nuevos).
- `Bootstrap/Bootstrap.vue` + `Styles/Bootstrap.scss`: capa de animación a
  pantalla completa y fondo de imagen; arranca la secuencia de carga sin
  esperar a que una intro emita `finished`.
- `Settings/Components/LoadingScreenEditor/` (trío y SCSS): dos selectores
  nativos, botón de quitar y vista previa con la animación y el fondo.
- Los tipos generados por Wails se leen con molde local hasta la siguiente
  regeneración de bindings.

#### Comportamiento anterior/nuevo

- **Antes**: solo seis intros propias, color sólido de fondo y estilo de avance
  (barra, puntos, órbita o pulso).
- **Ahora**: se puede poner un vídeo/GIF propio a pantalla completa y una
  imagen de fondo; la animación sustituye la intro y el fondo solo se ve sin
  animación. Todo persiste en `launcher_config.json`.

#### Cómo verificar

- Abrir Apariencia → Pantalla de carga y elegir un MP4/WEBM/GIF en «Elegir
  animación»: debe aparecer el nombre del archivo y, al reproducir, la vista
  previa debe mostrarlo a pantalla completa sin intro ni texto de estado.
- Cerrar y abrir el launcher: la animación debe arrancar en el primer
  fotograma y seguir en bucle hasta que el menú entre, sin congelarse a los 15 s.
- Quitar la animación, elegir una imagen en «Elegir fondo» y reproducir: el
  fondo debe verse a `cover` detrás de la intro; si se vuelve a poner la
  animación, el fondo queda tapado.
- Quitar ambas opciones y reiniciar: debe volver la intro elegida con su color
  sólido, sin rastros de los archivos anteriores.
- Bajar «Opacidad del fondo y la animación» al 50 % y reproducir: el fondo y el
  vídeo deben verse atenuados a la vez, sin perder el texto de carga.
- Activar «Ocultar contenido central» sin vídeo: debe desaparecer la intro de
  STEPLAUNCHER y quedar solo el fondo con el avance; al desactivarla vuelve.
- Comparar la barra de carga de la vista previa y la del arranque: ambas deben
  ser la misma barra redondeada de 0,5 rem con la pista del color de la intro.

### 21. Build del frontend compatible con Bun puro (sin Node)

#### Qué cambió

- Se añade `frontend/src/env.d.ts` con el shim de módulos `*.vue` y la
  referencia a `vite/client`. Sin él, `vue-tsc` ejecutado por Bun no activa el
  plugin de Volar y todos los imports de componentes fallan con
  `TS2307: Cannot find module '...vue'`.
- `frontend/vite.config.ts` incorpora el plugin `exitAfterBuild`, que cierra el
  proceso cuando el bundle ya está escrito. Bun dejaba vivos los workers de
  Rolldown y `bun run build` no terminaba nunca, así que
  `wails3 task android:package` se quedaba colgado después del build.

#### Por qué

- El proyecto exige Bun como gestor del frontend y el equipo puede no tener
  Node instalado. Con Bun puro, el type-check y el cierre de Vite necesitan
  estos dos ajustes para que la tarea oficial de Wails llegue hasta Gradle.

#### API afectada

- `frontend/src/env.d.ts` (nuevo).
- `frontend/vite.config.ts` (`exitAfterBuild`).

#### Comportamiento anterior/nuevo

- **Antes**: `bun run build` fallaba en el type-check por los `.vue` y, si se
  saltaba el type-check, Vite no cerraba el proceso.
- **Ahora**: `bun run type-check` pasa y `vite build` termina por sí solo; la
  tarea `android:package` completa y genera `bin/steplauncher.apk`.

#### Cómo verificar

- `bun run type-check` dentro de `launcher/frontend/` termina con código 0.
- `wails3 task android:package` termina con `BUILD SUCCESSFUL` y deja el APK en
  `launcher/bin/steplauncher.apk`.

### 22. Metadatos del build rellenados con los datos de NovaStepStudio

#### Qué cambió

- Se ejecuta `wails3 task common:update:build-assets`, que llama a
  `wails3 update build-assets -config build/config.yml` y rellena los metadatos
  que seguían con los valores de plantilla: `build/darwin/Info.plist`,
  `build/darwin/Info.dev.plist`, `build/linux/nfpm/nfpm.yaml`,
  `build/windows/info.json`, `build/windows/wails.exe.manifest` y
  `build/windows/nsis/wails_tools.nsh` pasan a llevar `StepLauncher`,
  `NovaStepStudio`, `dev.github.novastepstudio.steplauncher`, versión `2.7.0`
  y el copyright real.
- `build/android/Taskfile.yml` deja de usar el paquete de plantilla: el
  `APP_ID` por defecto pasa de `com.wails.app` a
  `dev.github.novastepstudio.steplauncher`, de modo que `run:device`,
  `deploy-device`, `run` y `deploy-emulator` desinstalan y abren el paquete
  correcto.

#### Por qué

- Los assets de `build/` se habían generado sin `-config`, así que arrastraban
  placeholders (`My Product`, `0.1.0`, `My Company`, cadenas vacías). La tarea
  oficial de Wails los regenera desde `build/config.yml` sin tocar el código.
- La tarea de Android es el «formulario» de Wails para el paquete: si el
  `APP_ID` se queda en `com.wails.app`, los comandos de despliegue apuntan a una
  app que no existe.

#### API afectada

- `build/android/Taskfile.yml` (`APP_ID`).
- Metadatos de `build/darwin/`, `build/linux/nfpm/` y `build/windows/`.

#### Comportamiento anterior/nuevo

- **Antes**: `build/` conservaba los placeholders de la plantilla y el
  `APP_ID` de Android era `com.wails.app`.
- **Ahora**: los metadatos llevan los datos de NovaStepStudio y las tareas de
  dispositivo usan el identificador real.

#### Cómo verificar

- `wails3 task common:update:build-assets` termina con
  «Successfully updated build assets».
- `wails3 task android:device:list` parsea el Taskfile sin errores y
  `build/android/Taskfile.yml` muestra el `APP_ID` real.

## Almacenamiento y rutas

### 1. Carpeta personalizada (microSD en Android) con mudanza en caliente

#### Qué cambió

- Ajustes > Almacenamiento ya permite elegir una carpeta con un explorador
  nativo en escritorio y con el selector SAF (`ACTION_OPEN_DOCUMENT_TREE`) en
  Android, además de escribir la ruta a mano.
- El botón «Mover y aplicar» traslada **todo** el contenido del launcher
  (carpetas `cache`, `instances`, `java`, `logs`, ajustes, cuentas, historia y
  el resto) a la carpeta elegida y borra la anterior. El movimiento funciona
  también entre sistemas de archivos distintos: intenta `os.Rename` y, si no
  se puede (caso típico de una microSD), copia y borra el original.
- La pantalla de bootstrap se reutiliza como pausa: mientras el backend mueve
  los archivos se muestra el mismo panel con el avance real, sin intro. El menú
  queda montado detrás y no se cierra la aplicación en ningún momento.
- Al terminar se reconstruye el motor (`Engine`) y se redirigen todos los
  servicios y el servidor de fondos al nuevo workdir. Los bindings siguen
  apuntando a las mismas instancias; solo cambian sus punteros internos.

#### Por qué

- Antes el modo «Personalizada» solo copiaba `launcher_config.json` y obligaba
  a reiniciar: el resto de los datos se quedaba en la carpeta vieja.
- Android forzaba la carpeta interna en tres capas (`ResolveWorkDir`,
  `PickDirectory` y `SetDirectoryMode`), así que una microSD era imposible.
- El backend hace el trabajo en una goroutine y avisa por eventos para no
  bloquear los bindings de Wails durante una copia larga.

#### API afectada

- Backend: `Engine.MigrateDirectory`, `SystemService.MigrateDirectory` y los
  eventos `directory:migration-progress` / `directory:migration-done`.
- Android: `wails.pickDirectory()` en el puente Java y los eventos
  `directory:picked` / `directory:pick-error`.
- Frontend: `Common/NativeWails/Directory.ts`, el store
  `Common/Composables/DirectoryMigration.ts` y el modo `migration` del
  bootstrap.

#### Comportamiento anterior/nuevo

- **Antes**: elegir otra carpeta no movía nada y requería reiniciar; en Android
  la opción ni siquiera aparecía.
- **Ahora**: se mueve todo, se conserva la carpeta anterior si hay cualquier
  error (juegos o descargas activas, ruta no escribible o carpetas anidadas) y
  el launcher sigue abierto con el nuevo workdir aplicado.

#### Cómo verificar

- En escritorio: Ajustes > Almacenamiento > Personalizada > Elegir carpeta,
  luego «Mover y aplicar»: aparece la pausa del bootstrap con el porcentaje y,
  al terminar, los fondos, instancias y ajustes siguen disponibles en la nueva
  ruta y la antigua desaparece.
- En Android: pulsar «Elegir carpeta», seleccionar una carpeta escribible de la
  microSD y aplicar; la app sigue abierta y `directory.json` apunta a la nueva
  ruta.

## Correcciones

### Corrección 1. Textos corruptos (mojibake y U+FFFD) en varias pantallas

#### El bug en cuestión

- Varios archivos tenían caracteres desplazados a cp1252 («Ã³», «Ã©»…) o
  caracteres de sustitución U+FFFD (�) en comentarios y textos visibles:
  `MainMenu/MainMenu.vue`, `MainMenu/MainMenu.ts`, `MainMenu/Layout.ts`,
  `Common/NativeWails/Mods.ts`, `Instances/Components/InstanceCard` (los tres
  archivos) e `Instances/InstanceLaunch.ts`.
- Incluía textos visibles al usuario: «Cargando fondo…», «Clonando…»,
  «una versión», y comentarios/tema de compilación con símbolos rotos.

#### Qué afectaba y qué hacía

- Los textos de la interfaz mostraban signos raros en lugar de tildes y
  ñ; los comentarios en codificación doble no eran legibles para el equipo.

#### Solución final

- Los archivos con mojibake cp1252→UTF-8 se convirtieron devolviendo el
  byte original (manteniendo BOM y CRLF donde los tenían). Los U+FFFD
  (irrecuperables) se reescribieron a mano con el texto correcto.

### Corrección 2. El selector de color se salía de la ventana en 1366×768

#### El bug en cuestión

- En pantallas pequeñas con la interfaz aumentada (zoom > 1 en `#app`, p. ej.
  1366×768), el popup del selector de color (`UiColorInput`) se renderizaba
  fuera del área visible por la derecha: `placePopover` alineaba con la fila
  pero ignoraba el zoom global de la app al calcular la posición fija.

#### Qué afectaba y qué hacía

- Los ajustes de Apariencia (colores) en portátiles de 1366×768: el popup
  (área saturación + HEX + paleta) quedaba recortado y era inutilizable.

#### Solución final

- `placePopover` (`Common/Components/Ui/UiColorInput/UiColorInput.ts`) divide
  los rects y el viewport por el zoom real de `#app` (leído con
  `getComputedStyle(...).zoom`, con respaldo en el cociente
  rect/offsetWidth) y posiciona el popup dentro del área visible con 8 px
  de margen, como ya hacía.

### Corrección 3. La caja del visor de registros tapaba el mensaje vacío

#### El bug en cuestión

- `Logs/Components/LogsViewer/Styles/LogsViewer.scss` pintaba `.logs-viewer`
  con fondo, radio y sombra, y el mensaje de vacío (`.logs-viewer-empty`)
  quedaba dentro de una caja más oscura centrada en el panel.

#### Qué afectaba y qué hacía

- En la pestaña «Partidas en marcha» sin ninguna, la frase «No hay ninguna
  partida en marcha» se veía dentro de un recuadro flotante en lugar de
  a sangre con el panel.

#### Solución final

- Se eliminan el fondo, el radio, el padding exterior y la sombra de
  `.logs-viewer` (fondo transparente) y el fondo de `.logs-viewer-text`:
  el visor queda a sangre con `.logs-content` como el resto del panel.

### Corrección 4. Panel de Mods roto en ventanas pequeñas

#### El bug en cuestión

- `Mods/Styles/ModsPanel.scss` apilaba la barra lateral encima del contenido
  por debajo de 900 px (`grid-template-columns: 1fr`) y forzaba cuatro
  columnas en el mosaico de categorías dentro de una barra de 15 rem.
- La rejilla de resultados pedía un mínimo fijo de 15,5 rem por tarjeta,
  así que en huecos estrechos las tarjetas se salían y se pisaban.

#### Qué afectaba y qué hacía

- En ventanas pequeñas los filtros aparecían arriba, sobre la rejilla, y las
  baldosas de categorías y las tarjetas se comprimían o se rompían entre sí.

#### Solución final

- La barra lateral se mantiene siempre a la izquierda: se estrecha por pasos
  (16,5 → 14,5 → 12 → 9,5 rem) en vez de apilarse, con su propio scroll.
- El mosaico vuelve a dos columnas (una por debajo de 700 px) y la rejilla
  usa `auto-fit` con `minmax(min(…, 100%), 1fr)` para no desbordar nunca.

### Corrección 5. Herramientas de Instancias apretadas en ventanas pequeñas

#### El bug en cuestión

- `Instances/Styles/InstancesPanel.scss` mantenía cinco herramientas en una
  rejilla rígida y el subtítulo en la misma fila, sin dejar que se acomodaran
  cuando faltaba sitio.

#### Qué afectaba y qué hacía

- Buscador, filtros, orden, densidad y botón Crear se quedaban comprimidos o
  desbordaban al reducir la ventana.

#### Solución final

- La rejilla pasa a `auto-fit` con mínimos seguros, el subtítulo baja a su
  propia fila y Crear ocupa la fila completa por debajo de 900 px; por debajo
  de 640 px cada herramienta va a una fila y los desplegables pierden su
  mínimo de 10 rem.

### Corrección 6. Diálogos del navegador al borrar registros

#### El bug en cuestión

- `Settings/SettingsModal.ts` y `Logs/LogsPanel.ts` usaban `window.confirm`
  para pedir confirmación antes de borrar los registros.

#### Qué afectaba y qué hacía

- Salía el diálogo nativo del navegador, con otro aspecto y comportamiento
  que el resto de la interfaz, incluso dentro de un panel modal.

#### Solución final

- Nuevo `UiConfirm` en la librería Ui: modal propio con título, mensaje,
  botones y pila de Escape, montado una sola vez en `App.vue`. Ambas acciones
  esperan su Promise; Escape y Cancelar devuelven `false`.

### Corrección 7. Intros mal colocadas al cargar el launcher

#### El bug en cuestión

- La vista previa de Ajustes y el arranque real no usaban el mismo escenario:
  la preview montaba la intro dentro de una capa `position:absolute; inset:0`
  a pantalla completa, mientras que `Bootstrap.scss` usaba
  `position:fixed; inset:50% 50%` sin alto. Como las seis intros son
  `position:absolute; inset:0`, su bloque contenedor quedaba con altura 0.
- Unas intros (las que centran con flex) seguían viéndose bien y otras (las
  que colocan hijos con porcentajes) salían cortadas o desplazadas.

#### Qué afectaba y qué hacía

- La misma intro se veía bien en «Reproducir intro» y mal al abrir la app:
  colores y tipografía sí se aplicaban, pero la composición no.

#### Solución final

- `.bootstrap-stage` usa ahora el mismo rectángulo que `.intro-preview-stage`
  (`position:fixed; inset:0`, ancho y alto completos) y centra la intro con
  flex, sin `transform`. Las seis intros se montan sobre el mismo espacio en
  la preview y en el arranque real.

### Corrección 8. La descarga de Java se quedaba en 100 % antes de terminar

#### El bug en cuestión

- El porcentaje medía solo los bytes HTTP: el último callback llegaba al
  100 % mientras el proveedor todavía extraía el JDK, buscaba `bin/java`,
  marcaba permisos, escribía la metadata y calculaba el tamaño. Durante ese
  tiempo no se emitía ningún evento y la etiqueta seguía diciendo
  «Descargando».
- La tarjeta del gestor y el widget mostraban 100 % con la barra llena, sin
  indicación de actividad; cancelar en esa fase tampoco surtía efecto.

#### Qué afectaba y qué hacía

- Afectaba a las descargas de Java de cualquier proveedor, sobre todo a los
  JDK grandes. El usuario creía que se había colgado o que ya había terminado.

#### Solución final

- La transferencia ocupa ahora el 0–85 %; las fases posteriores tienen su
  propio porcentaje (88/92/97) y texto, y emiten eventos con
  `indeterminate=true` para pintar la barra ocupada. El 100 % solo se envía
  con el evento `installed`.
- Los proveedores informan de las fases mediante la interfaz opcional
  `PhaseReporter` (sin cambiar la firma congelada de `Provider.Install`).
- El frontend limita el porcentaje a 99 mientras no esté instalado, muestra
  «Verificando / Extrayendo / Instalando» y respeta la cancelación en los
  cambios de fase.

### Corrección 9. «Java not found» aunque el JRE sí estaba instalado

#### El bug en cuestión

- En Android, un JRE aarch64 sincronizado desde el PC llegaba con permisos
  0644 (sin bit de ejecución).
- `resolveCustomJava` usaba `exec.LookPath` incluso para rutas absolutas: sin
  el permiso devolvía un error genérico y la app mostraba
  «resolveJava: Java not found: …» aunque el archivo existiera.
- El mensaje no distinguía entre ruta equivocada, archivo sin permiso de
  ejecución y sistema de archivos que no permite ejecutar binarios.

#### Qué afectaba y qué hacía

- Afectaba al modo Java gestionado o manual en Android cuando el JRE se había
  traído con Syncthing, SAF o un ZIP.
- El lanzamiento se detenía antes de crear el proceso y StepRuntime nunca
  llegaba a entrar en juego.

#### Solución final

- Las rutas absolutas se comprueban ahora con `os.Stat`: si el archivo existe
  se corrige el permiso con `ensureJavaExecutable` y se devuelve la ruta; si no
  existe, el error incluye la causa real del sistema operativo.
- La resolución de Java deja en el log la ruta configurada, el resultado y el
  error exacto, para distinguir desde el primer intento dónde está la falla.

### Corrección 10. `fork/exec: permission denied` al lanzar desde almacenamiento compartido

#### El bug en cuestión

- Con el permiso ya corregido, `fork/exec` seguía fallando con
  `permission denied` cuando el JRE estaba en
  `/storage/emulated/0/Download/...`.
- Android monta ese almacenamiento compartido sin la opción `exec`: chmod no
  habilita la ejecución y el proceso de Java nunca llegaba a crearse.
- El log de juego mostraba la orden completa de lanzamiento y el error justo
  después del paso de StepRuntime, así que la causa era inequívoca.

#### Qué afectaba y qué hacía

- Afectaba a cualquier binario lanzado desde la carpeta de datos personalizada
  en almacenamiento compartido (microSD o `Download/`), tanto Java como el
  futuro ejecutable de StepRuntime.
- El juego no arrancaba aunque todos los JAR y librerías estuvieran presentes.

#### Solución final

- `Game/Launch/Stage.go` copia el árbol de binarios a un directorio privado y
  ejecutable de la app (fuera de `/storage/`) antes de lanzarlo.
- El staging se hace una sola vez por ruta y se marca con `.staged`; en los
  siguientes lanzamientos se reutiliza la copia.
- `resolveCustomJava` usa esa copia para el modo gestionado/manual, dejando en
  el log la ruta original y la ruta ejecutable preparada.

### Corrección 11. El staging fallaba al marcar la copia como lista

#### El bug en cuestión

- El archivo `.staged` se escribía en la ruta de destino definitiva, que aún no
  existía: la copia vivía en una carpeta `.tmp` y el cambio de nombre llegaba
  después. El resultado era
  `marcar staging: open .../staged/<hash>/.staged: no such file or directory`.
- Además, la raíz privada incluía una ruta fija del paquete como último recurso,
  lo que ignoraba la carpeta de trabajo que el usuario elige en los ajustes.

#### Qué afectaba y qué hacía

- Afectaba al primer lanzamiento de un JRE desde almacenamiento compartido: la
  copia se hacía pero no se marcaba, así que cada intento volvía a empezar y
  nunca se resolvía Java.
- La ruta fija podía no coincidir con la instalación real de la app.

#### Solución final

- El marcador se escribe dentro de la copia temporal, antes de renombrarla.
- La raíz privada se deriva solo de `TMPDIR`, `os.TempDir()` y `HOME/cache`;
  no hay rutas fijas ni se forcejea el directorio de trabajo elegido por el
  usuario. El WorkDir configurado sigue siendo la fuente de los datos del juego.

### Corrección 12. «No hay directorio privado ejecutable disponible para staging»

#### El bug en cuestión

- En algunos dispositivos `TMPDIR` y `HOME` no apuntaban a una carpeta privada
  de la app, así que la búsqueda de un directorio ejecutable terminaba vacía y
  Java no podía resolverse.
- La primera solución usaba una ruta fija del paquete, que tampoco respetaba
  instalaciones con otro identificador.

#### Qué afectaba y qué hacía

- El lanzamiento se detenía antes de crear el proceso de Java, con un error que
  no daba salida: no había dónde copiar los binarios para poder ejecutarlos.

#### Solución final

- El nombre del paquete se lee de `/proc/self/cmdline` (quitando el sufijo `:servicio`) y con él se construyen las rutas privadas reales del dispositivo: `/data/user/0/<paquete>/cache` y `/data/data/<paquete>/files`, entre otras.
- Se mantiene `/data/local/tmp` como último recurso.
- No hay rutas fijas de paquete ni del WorkDir: la ubicación de datos que elige el usuario sigue intacta.

### Corrección 13. El ejecutable de StepRuntime se desplegaba sin permiso de ejecución

#### El bug en cuestión

- El motor se extraía correctamente a la carpeta privada, pero un despliegue
  anterior podía dejar `bin/arm64/stepruntime` con modo 0644. Como el marcador
  `.deployed` evita repetir la extracción, el permiso nunca se corregía.
- Además, la raíz privada elegía `cache/` antes que `files/`, y algunos
  dispositivos montan `cache/` sin ejecución.

#### Qué afectaba y qué hacía

- `fork/exec .../stepruntime: permission denied`: el juego no llegaba ni a
  crear la JVM, aunque Java ya estuviera preparado en la zona ejecutable.

#### Solución final

- `files/` de la app va ahora antes que `cache/` en la lista de candidatos.
- Al reutilizar un despliegue se vuelve a fijar `0755` en `bin/` y `natives/`.
- Justo antes de `Start()` se comprueba y corrige el modo del ejecutable, y se
  escribe en el log el modo real con el que se lanza.

### Corrección 14. Los logs del motor no quedaban en el WorkDir del usuario

#### El bug en cuestión

- StepRuntime escribía su registro detallado solo en la carpeta privada de
  ejecución y en stderr. Si el proceso no llegaba a arrancar, no había ningún
  archivo de diagnóstico dentro del WorkDir elegido en Ajustes.

#### Qué afectaba y qué hacía

- Dificultaba saber qué había pasado justo antes de un `fork/exec` fallido,
  sobre todo al cambiar la app de ubicación de almacenamiento.

#### Solución final

- El log del motor se escribe ahora en `<WorkDir>/logs/stepruntime/stepruntime.log`.
  La ruta se deriva del archivo de log del juego, así que sigue automáticamente
  la carpeta que elija el usuario, sin rutas fijas.
- El launcher añade una línea de cabecera con la orden de lanzamiento antes de
  crear el proceso, incluso si StepRuntime no llega a ejecutarse.

### Corrección 15. El motor seguía sin permiso de ejecución tras actualizar

#### El bug en cuestión

- Un despliegue anterior dejaba el marcador `.deployed` con una versión antigua:
  al instalar una APK nueva se reutilizaban los binarios viejos, sin el permiso
  de ejecución corregido.
- El nombre del paquete no siempre estaba en el primer argumento de
  `/proc/self/cmdline`, por lo que a veces no se encontraba la carpeta `files/`
  y se caía en `cache/`.
- Los diagnósticos del motor iban a logcat, no al log del launcher que se
  sincroniza al PC.

#### Qué afectaba y qué hacía

- `fork/exec .../stepruntime: permission denied` seguía apareciendo aunque el
  código ya estuviera corregido, y el log no permitía ver la causa.

#### Solución final

- El marcador de despliegue lleva versión (`3`): una APK nueva fuerza una
  extracción limpia con los permisos correctos.
- La detección del paquete recorre todos los argumentos de `/proc/self/cmdline`.
- La disponibilidad del motor comprueba y corrige el bit de ejecución antes de
  decidir que está listo.
- El launcher escribe en su propio log la ruta del binario y su modo octal, de
  modo que queda visible en `logs/StepLauncher-…` y en
  `logs/stepruntime/stepruntime.log`.

### Corrección 16. El ejecutable de StepRuntime era estático y Android lo rechazaba

#### El bug en cuestión

- El log confirmaba que el binario estaba en `files/`, con modo `755` y aun así
  `fork/exec` devolvía `permission denied`.
- El ejecutable se compilaba como ELF estático (`ET_EXEC`). El JRE de Pojav que
  sí se ejecuta en el mismo dispositivo es un PIE dinámico con
  `/system/bin/linker64` como intérprete. Android 15 no acepta el primero.

#### Qué afectaba y qué hacía

- El motor nunca llegaba a escribir su primera línea de log y el lanzamiento
  se detenía antes de crear la JVM, aunque Java ya estuviera preparado.

#### Solución final

- El CLI se compila ahora como **PIE dinámico** (`-Wl,-pie`), con el mismo
  formato ELF que el `bin/java` del JRE, para ambas ABI (arm64 y x86_64).
- El marcador de despliegue sube a la versión `4` para que una APK nueva
  reextraiga el binario con el formato correcto.

### Corrección 17. Android no permitía ejecutar el proceso de StepRuntime

#### El bug en cuestión

- El log confirmó que el binario estaba en `files/`, con modo `755` y formato
  PIE dinámico, y aun así `fork/exec` devolvía `permission denied`.
- Android bloquea `execve()` de binarios ubicados en el directorio de datos de
  la app, aunque tengan permiso de ejecución. Por eso Pojav lanza la JVM
  dentro del proceso con `dlopen("libjli.so")` + `JLI_Launch`.

#### Qué afectaba y qué hacía

- El lanzamiento se detenía antes de crear la JVM; StepRuntime nunca llegaba a
  escribir su primera línea de log y da igual cambiar permisos o formato.

#### Solución final

- En Android, StepRuntime ya no crea un proceso con `exec.Command`. Prepara el
  classpath con los JAR de Pojav y el entorno gráfico, y llama a una capa C
  (cgo) que hace `fork()` y, en el hijo, `dlopen("libjli.so")` + `JLI_Launch`.
- El hijo redirige stdout/stderr al log del juego y devuelve su PID, así que
  `cmd.Wait()`, `KillTree` y los eventos del juego siguen funcionando igual.
- El código de escritorio no cambia: los archivos con cgo solo se compilan en
  Android; sin cgo existe un respaldo que devuelve error.

### Corrección 18. `dlopen failed: library "libjli.so" not found`

#### El bug en cuestión

- La JVM ya se lanzaba con `fork + JLI_Launch`, pero el hijo terminaba con
  código 120 porque `dlopen("libjli.so")` no encontraba la biblioteca.
- Android ignora `LD_LIBRARY_PATH` en `dlopen`, así que las rutas del JRE
  preparado no servían por sí solas.

#### Qué afectaba y qué hacía

- El launcher detectaba el crash («exit code 120»), pero la JVM nunca
  llegaba a arrancar y no había output de Minecraft.

#### Solución final

- Se carga `libjli.so` por su **ruta absoluta** dentro del JRE preparado
  (`<jre>/lib/aarch64/jli/libjli.so`), con respaldo al nombre corto.
- Además se invoca `android_update_LD_LIBRARY_PATH`, el mismo mecanismo que
  usa Pojav, con las rutas `jli`, `server`, `aarch64` y la carpeta de natives,
  para que JLI pueda cargar `libjvm.so` y el resto de bibliotecas.

### Corrección 19. JLI intentaba re-ejutar `java` y Android lo bloqueaba

#### El bug en cuestión

- La JVM ya arrancaba, pero terminaba con:
  `Error: trying to exec .../bin/java. Check if file exists and permissions...`.
- OpenJDK re-ejecuta su propio binario cuando `LD_LIBRARY_PATH` está como
  variable de entorno. En Android ese `execve` está prohibido y falla.

#### Qué afectaba y qué hacía

- El proceso hijo moría antes de cargar la clase principal, aunque
  `libjli.so` ya se encontraba por ruta absoluta.

#### Solución final

- Se deja de exportar `LD_LIBRARY_PATH` al entorno. Las rutas de `jli`,
  `server`, `aarch64` y natives se registran con
  `android_update_LD_LIBRARY_PATH`, que es lo que usa el linker para `dlopen`.
- El despliegue del motor registra ahora cuántos archivos extrae (ejecutable,
  JAR, clases parcheadas y natives), para poder comprobar que todo llegó al
  directorio privado.

### Corrección 20. La JVM 8 aarch64 moría al inicializar compressed oops

#### El bug en cuestión

- El `hs_err_pid` mostraba que `JNI_CreateJavaVM` llegaba a ejecutarse y fallaba
  con `guarantee(val < (1U << nbits)) failed: Field too big for insn`, con
  `Narrow klass base: 0x0000000800000000`.
- El proceso de Android/Wails ya tiene mapeado el espacio de direcciones bajo,
  así que el JRE 8 aarch64 no podía codificar los punteros comprimidos en 32 bits.

#### Qué afectaba y qué hacía

- La JVM se creaba pero moría antes de cargar la clase principal. No era un
  problema de la versión de Java: 8.0_442 es la correcta para 1.12.2.

#### Solución final

- StepRuntime añade `-XX:-UseCompressedOops` y
  `-XX:-UseCompressedClassPointers` en Android.
- Limita `-Xmx` a 1024 MB y `-Xms` a 256 MB cuando el launcher pide más, y lo
  deja constancia en el log.

### Corrección 21. `fork()` de Go rompía la creación de la JVM

#### El bug en cuestión

- Aunque `libjli.so` cargaba y los flags de compressed oops estaban aplicados,
  `JNI_CreateJavaVM` seguía muriendo con `Field too big for insn`.
- El fallo aparece al crear la JVM desde un proceso hijo de Go; es un problema
  conocido de los JDK 8 ARM64 para Android. Pojav llama a `JLI_Launch` dentro
  del proceso de la app, sin `fork()`.

#### Qué afectaba y qué hacía

- El juego nunca pasaba de la inicialización de la VM, sin importar flags ni
  tamaño de heap.

#### Solución final

- La JVM se lanza ahora dentro del proceso de la app con `JLI_Launch` directo.
- Un proceso auxiliar mantiene el PID que espera `cmd.Wait()` y `KillTree`, y
  se cierra cuando la JVM termina.
- Los stdout/stderr de la JVM se redirigen al registro diario y se restauran
  al volver.

### Corrección 22. Cambio de JRE en Android: Pojav 17 en vez de Zalith 8

#### El bug en cuestión

- El JRE 8 de Zalith (1.8.0_442) moría dentro de `JNI_CreateJavaVM` con
  `Field too big for insn`, incluso con compressed oops desactivados. Es un
  fallo conocido de esos builds de JDK 8 ARM64 para Android.
- El JRE 8 publicado por Pojav es para iOS (usa `.dylib`), así que no sirve en Android.

#### Qué afectaba y qué hacía

- La JVM se creaba pero no llegaba a cargar la clase principal; el juego no podía iniciar.

#### Solución final

- StepRuntime incorpora el **JRE 17 ARM64 de Pojav para Android**
  (`jre17-ec28559`, OpenJDK 17.0.5), lo extrae en su carpeta privada y lo usa
  en Android en lugar del JRE configurado.
- Añade los `--add-opens` de `java.base` y `java.desktop` que Minecraft 1.12.2
  necesita para correr sobre Java 17.
- El marcador de despliegue sube a la versión `5`.

### Corrección 23. Proveedor Pojav JRE y librerías nativas del JRE

#### El bug en cuestión

- Con el JRE 17 se llegó a cargar la clase principal, pero fallaba con
  `UnsatisfiedLinkError: libnio.so: dlopen failed: library "libnet.so" not found`.
  El JRE carga sus propias `.so` desde `java.library.path`, que solo apuntaba
  a los natives del juego.
- El JRE viajaba embebido en el motor en vez de descargarse desde la gestión
  de Java del launcher.

#### Qué afectaba y qué hacía

- La JVM arrancaba pero Minecraft no podía inicializar sus librerías nativas.

#### Solución final

- Nuevo proveedor **Pojav JRE (Android)** en `Ajustes > Juego > Java > Descargar
  o gestionar Javas…`, con OpenJDK 17.0.5 ARM64 de PojavLauncherTeam, descarga
  HTTPS desde GitHub y verificación SHA-256.
- StepRuntime usa el Java configurado por el launcher y amplía
  `java.library.path` con todas las carpetas `lib` del JRE, además de los
  natives del juego.
- Los `--add-opens` se aplican solo cuando el JRE es Java 9+ (detectado desde
  su archivo `release`); Java 8 no los acepta.

### Corrección 24. Checksum del proveedor Pojav y limpieza del log

#### El bug en cuestión

- El SHA-256 del proveedor Pojav JRE se tomó de otro asset del release, así que
  la descarga siempre fallaba la verificación.
- El archivo `stepruntime.log` se abría en modo añadir y los registros diarios
  se acumulaban: cada ejecución seguía escribiendo sobre lo anterior.

#### Qué afectaba y qué hacía

- No se podía instalar el JRE desde el gestor de Java.
- Los diagnostics de una ejecución se mezclaban con los de las anteriores.

#### Solución final

- SHA-256 corregido con el valor real del asset
  (`c64583ac2e0ec8857e43456fa9adcf482c6a8e454a7133173bf15692d2478b8d`).
- Cada sesión escribe ahora su propio archivo
  `stepruntime-YYYY-MM-DD_HH-MM-SS.log` (creado con truncado) y el archivo
  simple se trunca en cada arranque. La limpieza sigue borrando lo que tenga
  más de siete días.

### Corrección 25. `libnet.so not found` en el namespace del classloader

#### El bug en cuestión

- El JRE 17 ya arrancaba, pero `libnio.so` no encontraba `libnet.so` dentro del
  namespace `clns-9` que crea ART para los classloaders.
- `android_update_LD_LIBRARY_PATH` se buscaba con `RTLD_DEFAULT`, donde Android
  15 ya no lo expone.

#### Qué afectaba y qué hacía

- La JVM se creaba pero fallaba al cargar la clase principal de Minecraft.

#### Solución final

- El símbolo del linker se busca ahora abriendo `libdl.so` (y `libc.so` como
  respaldo), igual que hace Pojav.
- Antes de JLI se precargan globalmente todas las `.so` del JRE, para que el
  namespace del classloader pueda resolverlas.
- Cada biblioteca precargada se registra en el log de la sesión.

### Corrección 26. Orden de precarga del JRE y limpieza del registro

#### El bug en cuestión

- Las `.so` del JRE se precargaban en orden alfabético: `libnet.so` y
  `libnio.so` llegaban antes que `libjvm.so` y `libjava.so`, de las que
  dependen, y `dlopen` fallaba aunque las rutas fueran correctas.
- La salida cruda de la JVM (incluidos los `hs_err`) se escribía en el mismo
  archivo que los eventos estructurados de StepRuntime.

#### Qué afectaba y qué hacía

- `UnsatisfiedLinkError` persistente en `clns-9` y un log ilegible, con cientos
  de líneas de mapas de memoria mezcladas con los eventos del motor.

#### Solución final

- Se precargan primero las bibliotecas base (`libjvm.so`, `libjli.so`,
  `libjava.so`, `libjsig.so`, `libfreetype.so`, `libnet.so`) y después el resto.
- Cada sesión escribe dos archivos: `stepruntime-…log` (solo eventos del motor,
  con rutas cortas) y `stepruntime-….jvm.log` (salida cruda de Java/GL4ES).
- `linker_ns_load` se ejecuta después de la precarga base.

### Corrección 27. Entorno Java incompleto frente a Pojav

#### El bug en cuestión

- Al comparar `JREUtils.setJavaEnvironment` de Pojav con StepRuntime faltaban
  variables que el JRE y GL4ES esperan: `JAVA_HOME`, `HOME`, `TMPDIR`, `PATH`,
  `POJAV_NATIVEDIR`, `LIBGL_MIPMAP`, `LIBGL_NOERROR`, `LIBGL_NOINTOVLHACK`,
  `LIBGL_NORMALIZE` y `AWTSTUB_WIDTH/HEIGHT`.

#### Qué afectaba y qué hacía

- GL4ES llegaba a inicializarse y detectar extensiones, pero la JVM no tenía
  el entorno con el que Pojav arranca y no se producía salida de Minecraft.

#### Solución final

- StepRuntime replica ahora el entorno de Pojav antes de JLI, con las rutas
  derivadas del JRE descargado y del WorkDir del launcher.

### Corrección 28. La JVM arrancaba sin superficie y sin JavaVM de Dalvik

#### El bug en cuestión

- `libpojavexec.so` distingue dos cargas por su propio `JNI_OnLoad`: la primera
  guarda el `JavaVM` de Dalvik (`dalvikJavaVMPtr`) y la segunda, con otro VM,
  guarda el de la JVM del juego (`runtimeJavaVMPtr`) e instala los hooks.
- StepRuntime abría la biblioteca con `dlopen` desde C, que **no** ejecuta
  `JNI_OnLoad`. La única carga quedaba para la JVM, así que su `JNI_OnLoad`
  entraba por la rama de Dalvik: `runtimeJavaVMPtr` se quedaba en `NULL` y
  `pojavInit()` moría al adjuntar el hilo GLFW.
- El `Surface` se entregaba con un `setTimeout(150)` a ciegas en el frontend.
  Si Android tardaba más, la JVM arrancaba con `pojavWindow == NULL` y
  `ANativeWindow_acquire(NULL)` terminaba el proceso.

#### Qué afectaba y qué hacía

- GL4ES se inicializaba (lo hace la precarga) y después no había ni una línea
  de LWJGL ni de Minecraft: el proceso desaparecía sin log.

#### Solución final

- `bridge_android.c` ejecuta el `JNI_OnLoad` de la copia Dalvik una sola vez,
  en el primer `Surface`, antes de llamar a `setupBridgeWindow`; la JVM entra
  después por la rama correcta.
- Se añade la clase Dalvik mínima `org.lwjgl.glfw.CallbackBridge` (los tres
  métodos que lee `JNI_OnLoad` y los ocho nativos que registra), sin bloque
  estático que cargue la biblioteca.
- `nativeGameSurface` devuelve `boolean` y la actividad solo emite
  `game:surface-ready` cuando `ANativeWindow` quedó registrada. El frontend
  espera ese evento (8 s) y aborta el lanzamiento con un mensaje claro si no
  llega; ya no hay esperas fijas.

#### API afectada

- `internal/Game/Process/bridge_android.c`, `bridge_export_android.go`.
- `build/android/.../MainActivity.java`, `WailsBridge.java` y `org/lwjgl/glfw/CallbackBridge.java`.
- `frontend/src/Common/NativeWails/Game.ts` (eventos `game:surface-ready` y
  `game:surface-error`).

#### Cómo verificar

- En el log del motor debe aparecer `JNI_OnLoad(Dalvik)` y después
  `Surface entregado (ANativeWindow=0x…)` antes de `fork+JLI`.

### Corrección 29. `FORCE_VSYNC` sin definir mataba el proceso en `pojavInitOpenGL`

#### El bug en cuestión

- `pojavInitOpenGL()` hace `strcmp(getenv("FORCE_VSYNC"), "true")` sin
  comprobar si `getenv` devuelve `NULL`.

#### Qué afectaba y qué hacía

- El entorno copiado de Pojav no incluía `FORCE_VSYNC`: en cuanto LWJGL llamaba
  a `pojavInit`, el `strcmp` sobre `NULL` provocaba un SIGSEGV dentro de la
  inicialización de OpenGL, justo después del banner de GL4ES.
- Faltaban también las variables de extensiones GLSL que usa Mesa
  (`force_glsl_extensions_warn`, `allow_higher_compat_version`,
  `allow_glsl_extension_directive_midshader`) y `VTEST_SOCKET_NAME`.

#### Solución final

- StepRuntime exporta `FORCE_VSYNC=false` siempre, más las variables de
  extensiones y la ruta del socket de virgl junto a la caché de shaders.

### Corrección 30. Faltaban las librerías nativas de LWJGL3 y sus propiedades

#### El bug en cuestión

- La carpeta `natives` solo traía las bibliotecas de Zalith (GL4ES, ANGLE,
  Vulkan). LWJGL3 busca en `java.library.path` `liblwjgl.so`,
  `liblwjgl_opengl.so`, `liblwjgl_stb.so`, `liblwjgl_tinyfd.so`,
  `liblwjgl_nanovg.so`, `libopenal.so` y `libfreetype.so`, y ninguna estaba.
- Tampoco se pasaba `-Dorg.lwjgl.opengl.libname=libgl4es_114.so`, así que
  LWJGL3 habría intentado abrir la GL de escritorio (`libGL.so.1`).

#### Qué afectaba y qué hacía

- `MemoryUtil`/`GL.create()` fallaban con `UnsatisfiedLinkError` (o el proceso
  moría) antes de llegar a dibujar; Minecraft 1.12.2 no podía ni cargar el
  sonido sin `libopenal.so`.

#### Solución final

- Se empaquetan las compilaciones aarch64 de LWJGL3/OpenAL/Freetype de
  PojavLauncher y `libOSMesa.so` para el perfil zink.
- StepRuntime añade las propiedades Android de Pojav: `org.lwjgl.opengl.libname`,
  `org.lwjgl.freetype.libname`, `org.lwjgl.vulkan.libname`,
  `glfwstub.windowWidth/Height`, `glfwstub.initEgl=false`, `os.name=Linux`,
  `jdk.lang.Process.launchMechanism=FORK`, `java.io.tmpdir`,
  `fml.earlyprogresswindow=false`, `loader.disable_forked_guis=true` y
  `log4j2.formatMsgNoLookups=true`.
- El perfil `virgl` (sin backend empaquetado) se degrada a GL4ES en vez de
  dejar el puente GL sin inicializar, y `gles3` usa `opengles3` (GL4ES sobre
  GLES3) porque `opengles3_ltw` exige `libltw.so`.

### Corrección 31. El JRE viajaba dentro de la APK

#### El bug en cuestión

- El APK embebía `jre17-arm64.tar.gz` (60 MB) además de los natives, así que
  el instalador se acercaba al límite de 100 MB y cada actualización del JRE
  obligaba a publicar un APK nuevo.

#### Solución final

- El JRE ya no se embebe: `Engine.EnsureAndroidJava()` comprueba el Java
  configurado, reutiliza un JRE del proveedor ya instalado o descarga el
  `pojav-android` (OpenJDK 17 ARM64) la primera vez, lo deja en modo
  administrado y sigue el lanzamiento. El marcador de despliegue sube a la
  versión 6 para reextraer la nueva carpeta `natives`.
- `MANIFEST.json` documenta el cambio y las nuevas bibliotecas.

#### Cómo verificar

- Instalar la APK en un dispositivo sin StepLauncher: al pulsar Jugar debe
  descargar el JRE una sola vez (progreso en Ajustes > Juego > Java) y después
  arrancar directamente.

### 2. Surface de juego dentro de la ventana del launcher

#### Qué cambió

- La actividad Android crea un `SurfaceView` superpuesto que StepRuntime usa
  como destino de render de Minecraft, en la misma ventana de StepLauncher.
- El `Surface` se entrega al puente JNI de Pojav (`libpojavexec.so`) mediante
  un método nativo exportado por el backend Go.
- El frontend muestra la superficie antes de lanzar y la oculta cuando llegan
  los eventos `game_exited`, `game_crashed` o `game_stopped`.

#### Por qué

- Sin una superficie Andoid válida, GL4ES se inicializa pero OpenGL no tiene
  donde dibujar y el juego no se ve.

#### API afectada

- `build/android/.../MainActivity.java`, `WailsBridge.java` y `WailsJSBridge.java`.
- `internal/Game/Process/bridge_android.c`, `bridge_export_android.go` y su respaldo sin cgo.
- `frontend/src/Common/NativeWails/Game.ts`.

#### Cómo verificar

- Compilar con `wails3 task android:package` y lanzar una versión: debe aparecer
  la pantalla de carga de Minecraft sobre el launcher, y volver la interfaz al
  cerrar la partida.

### Corrección 32. `dlopen failed: library "libjli.so" not found` con el Java del launcher

#### El bug en cuestión

- El staging de binarios solo se activaba cuando la ruta empezaba por
  `/storage/`. El WorkDir por defecto en Android es `/sdcard/...`, que es un
  enlace a `/storage/self/primary`, así que la comprobación no coincidía y el
  JRE se quedaba en almacenamiento compartido.
- Android monta ese almacenamiento sin `exec`: los `.so` del JRE no se pueden
  cargar y el lanzador nativo terminaba con
  `StepRuntime: dlopen libjli.so: dlopen failed: library "libjli.so" not found`.
- Pasaba igual con el JRE 17 de Pojav y con el OpenJDK 8 instalado por el
  launcher: el fallo no era del Java elegido, sino de dónde estaba guardado.

#### Qué afectaba y qué hacía

- Afectaba a cualquier lanzamiento en Android con el Java en la ruta por
  defecto, incluida una instalación nueva sin StepLauncher previo.
- La JVM nunca llegaba a crearse y Minecraft no arrancaba, aunque el JRE
  estuviera completo.

#### Solución final

- `Game/Launch/Stage.go` resuelve los enlaces simbólicos y decide con
  `needsAndroidStaging`: si el árbol no está dentro de la raíz privada de la
  app (`/data/user/0/<paquete>/`), se copia una sola vez a
  `.../StepLauncher/staged/<hash>` y se usa esa copia.
- El criterio ya no es una lista de prefijos prohibidos, así que cubre
  `/sdcard`, `/storage`, `/mnt/sdcard`, microSD y cualquier ruta externa.

#### Cómo verificar

- En el registro de StepRuntime, la línea `Java · Ejecutable:` debe apuntar a
  `/data/user/0/.../StepLauncher/staged/...`, no a `/sdcard/...`.
- No debe aparecer `dlopen libjli.so` ni `not accessible for the namespace`.

### Corrección 33. El launcher daba la partida por iniciada aunque la JVM no arrancara

#### El bug en cuestión

- `launchStepRuntimeJVM` devolvía éxito en cuanto creaba el proceso auxiliar
  `sleep`, sin esperar a saber si la JVM había llegado a arrancar. Si `dlopen`
  fallaba, la JVM moría en milisegundos y el launcher mostraba igualmente
  «El juego inició».
- Además, `waitForExit` asumía código de salida 0 cuando no podía leer el
  estado real del proceso, así que un fallo desconocido se presentaba como
  cierre limpio.

#### Qué afectaba y qué hacía

- El usuario veía un arranque correcto y, poco después, nada: ni juego ni
  error. El diagnóstico real solo estaba en los registros.
- Con el Java de Pojav el proceso de la app moría y parecía un crash; con el
  OpenJDK 8 el fallo se disfrazaba de salida limpia.

#### Solución final

- El lanzador nativo avisa por un canal cuando devuelve el control. Si eso
  ocurre dentro de los 2 s siguientes al arranque, el lanzamiento se trata
  como fallo y se devuelve una explicación según el código (120: no se pudo
  cargar `libjli.so`; 121: el Java no exporta `JLI_Launch`).
- Si el launcher no puede leer el código de salida real, se usa `-1` (crash)
  salvo que el registro del juego tenga el marcador de cierre limpio.

#### Cómo verificar

- Con un JRE en una ruta no ejecutable, la interfaz debe mostrar el error de
  arranque y no el aviso de partida iniciada.

### Corrección 34. El registro del juego quedaba vacío en Android

#### El bug en cuestión

- La salida de la JVM se redirigía solo al archivo `.jvm.log` del motor. El
  registro del juego (`logs/<fecha>/...`) no recibía nada, así que el panel en
  vivo, el marcador de cierre limpio y el análisis de crashes leían un archivo
  vacío.

#### Qué afectaba y qué hacía

- El usuario no veía la salida de Minecraft en «Registros del juego».
- Un cierre correcto podía contarse como crash (no había marcador) y el
  análisis del crash no tenía texto que leer.

#### Solución final

- La salida de la JVM va al registro del juego, que es el que consume la
  interfaz. El registro de StepRuntime queda como resumen legible e indica la
  ruta del registro del juego.

#### Cómo verificar

- Al lanzar en Android, «Registros del juego» debe mostrar las líneas de
  Minecraft y no un archivo vacío.

### Corrección 35. Minecraft 1.7.10 cargaba las bibliotecas nativas de escritorio

#### El bug en cuestión

- `-Djava.library.path` conservaba primero la carpeta de natives que extrae
  Mojang y solo después añadía la del motor. En 1.7.10 esa carpeta contiene el
  `liblwjgl.so` de LWJGL 2 compilado para Linux de escritorio.
- LWJGL 3 y lwjglx buscan una biblioteca con ese mismo nombre: al encontrarla
  antes, cargaban el binario equivocado y el juego moría al arrancar.

#### Qué afectaba y qué hacía

- Afectaba a 1.7.10 (y a cualquier versión cuyos natives de Mojang coincidan en
  nombre con los de LWJGL 3). El juego no llegaba a abrir la ventana.
- En el resto de versiones los natives de escritorio eran inútiles, pero
  inofensivos.

#### Solución final

- En Android se **sustituye** `java.library.path` por la ruta del JRE más los
  natives del motor: los binarios de escritorio de Mojang quedan fuera.
- Se fija además `-Dorg.lwjgl.librarypath` a la carpeta de natives del motor,
  que es donde están `liblwjgl.so`, `libopenal.so`, `libfreetype.so` y GL4ES
  compilados para Android.
- El classpath del motor ya coloca `lwjgl-lwjglx.jar` antes del
  `lwjgl-2.9.4.jar` de Mojang, así que 1.7.10 usa la implementación de LWJGL 2
  sobre LWJGL 3.

#### Cómo verificar

- Lanzar 1.7.10 en Android: el registro del motor debe mostrar
  `java.library.path: … dirs del JRE + natives del motor` y el juego debe
  llegar a la pantalla de carga.

### Corrección 36. Java no arrancaba al cambiar la carpeta de Step (permisos de Android)

#### El bug en cuestión

- El registro del motor mostraba el fallo real del enlazador de Android:
  `libjava.so … is not accessible for the namespace … permitted_paths="/data:/mnt/expand:/data/data/<paquete>"`.
- El JRE vivía en `<WorkDir>/runtime/…`, y el WorkDir por defecto está en
  `/sdcard/Android/data/<paquete>/files/.StepLauncher`. Ese almacenamiento
  compartido está montado sin `exec` y **fuera** de los `permitted_paths` del
  enlazador: Android no puede `dlopen` ni ejecutar nada desde ahí.
- Al cambiar la ubicación de la carpeta de Step (WorkDir personalizado o microSD)
  el problema se agravaba, porque el JRE descargado seguía cayendo en el
  almacenamiento compartido y el arranque moría siempre en la precarga de
  `libjava.so`.

#### Qué afectaba y qué hacía

- Afectaba a cualquier instalación en Android cuyo WorkDir estuviera en
  almacenamiento compartido (el caso por defecto y casi todos los personalizados).
- El juego no llegaba a arrancar: la JVM fallaba antes de `JLI_Launch` con un
  `dlopen` denegado por el namespace del enlazador.
- El registro solo dejaba una línea genérica (`lanzando JVM integrada: …`) que no
  explicaba que la causa era un problema de permisos de la ruta.

#### Solución final

- En Android la raíz de los Java (`runtime/`) se ubica **siempre** en la carpeta
  privada de la app (`/data/user/0/<paquete>/files/StepLauncher/runtime`), nunca en
  el WorkDir compartido. Es el mismo enfoque de PojavLauncher, que instala sus
  runtimes en `getFilesDir()`: solo lo privado está en los `permitted_paths` del
  enlazador y permite `exec`/`dlopen`.
- Como la raíz privada no depende del WorkDir, cambiar la ubicación de la carpeta
  de Step ya no rompe Java ni obliga a recopiar el JRE.
- Un JRE configurado que apunte al almacenamiento compartido (p. ej. una
  instalación antigua en `/sdcard`) se ignora y se reinstala en la raíz privada.
- El staging de un JRE elegido a mano (SD card) sigue existiendo como respaldo y
  ahora falla con un mensaje claro si no hay carpeta privada donde copiarlo.
- El registro del motor incorpora una línea de diagnóstico de permisos
  (`Permisos …`): dice si Java está en la carpeta privada (correcto) o avisa de
  que está en almacenamiento compartido y no se podrá ejecutar. Si el WorkDir no
  es escribible, el error de arranque ya lo indica en español.

#### Cómo verificar

- En Android, tras actualizar, el registro de StepRuntime debe mostrar
  `Permisos · Java en la carpeta privada de la app: /data/user/0/<paquete>/files`
  y ya no el `dlopen … not accessible for the namespace`.
- Cambiar la carpeta de Step a una ruta personalizada y volver a jugar: el JRE se
  reinstala en la raíz privada y el juego arranca sin el error de permisos.
- `go build ./...` dentro de `launcher/`: debe terminar sin errores.

### Corrección 37. `libnet.so not found` al cargar `libnio.so` en Android

#### El bug en cuestión

- Con el JRE 17 ya en la carpeta privada, la JVM arrancaba y GL4ES se
  inicializaba, pero `net.minecraft.client.main.Main` moría con:
  `java.lang.UnsatisfiedLinkError: …/lib/libnio.so: dlopen failed: library
  "libnet.so" not found: needed by …/libnio.so in namespace clns-9`.
- El registro del motor mostraba la precarga en un orden que no respeta las
  dependencias reales del JRE: `libjava.so` se intentaba antes de que
  `libjvm.so` (que vive en `lib/server`) estuviera cargado, así que fallaba;
  después fallaban `libnet.so` y `libnio.so` en cadena.
- Dependencias reales del JRE de Pojav: `libjava.so` necesita `libjvm.so`;
  `libnet.so` necesita `libjvm.so` y `libjava.so`; `libnio.so` necesita
  `libjava.so` y `libnet.so`.

#### Qué afectaba y qué hacía

- Afectaba a cualquier lanzamiento en Android con el JRE de Pojav: la JVM se
  creaba, pero el juego no llegaba a ejecutar su clase principal.
- El namespace `clns-9` no encontraba `libnet.so` porque nunca se había cargado
  en él: la precarga fallaba antes por orden, no por falta de archivo.

#### Solución final

- La precarga busca cada biblioteca en todas las carpetas del JRE (incluida
  `lib/server`) antes de pasar a la siguiente y usa el mismo orden que Pojav
  (`JREUtils.initJavaRuntime`): `libjli`, `libjvm`, `libverify`, `libjava`,
  `libnet`, `libnio`, `libawt`, `libawt_headless`, `libfreetype`,
  `libfontmanager`.
- Así `libjava.so` encuentra `libjvm.so`, `libnet.so` encuentra `libjava.so` y
  `libnio.so` encuentra `libnet.so` en el mismo namespace.

#### Cómo verificar

- En el registro del juego debe aparecer `StepRuntime: base cargada libjvm.so`,
  `libjava.so`, `libnet.so` y `libnio.so` antes de `JLI_Launch`.
- El arranque debe superar `net.minecraft.client.main.Main` y dejar de mostrar
  `library "libnet.so" not found`.

### Corrección 38. Android 16 mataba la JVM por los punteros etiquetados

#### El bug en cuestión

- Tras corregir la precarga, la JVM arrancaba y GL4ES se inicializaba, pero el
  proceso moría con `SIGABRT` en `GC Thread#0`:
  `Pointer tag for 0x… was truncated, see …/tagged-pointers`.
- El tombstone mostraba `abort` → `free` de `libc` → `libjvm.so`: Android 16
  activa el *heap pointer tagging* y el JRE de Pojav hace `free()` de un
  puntero cuya etiqueta se truncó.
- El registro de StepRuntime no lo detectaba porque solo comprobaba que la JVM
  siguiera viva al cabo de dos segundos; el fallo nativo ocurría justo después.

#### Qué afectaba y qué hacía

- Afectaba a cualquier arranque en Android 16 con el JRE de Pojav: la JVM se
  creaba, GL4ES inicializaba y el proceso se cerraba antes de que Minecraft
  abriera la ventana.

#### Solución final

- Se añade `android:allowNativeHeapPointerTagging="false"` al `<application>`
  del manifiesto Android, igual que hace Pojav en el suyo.
- Si Wails regenera `build/android/`, el atributo debe volver a añadirse; queda
  documentado en `AndroidPatches/LEEME.md`.

#### Cómo verificar

- El registro del juego ya no muestra `Pointer tag … was truncated`.
- El proceso deja de morir con `SIGABRT` y Minecraft continúa el arranque.

### Corrección 39. `UnsupportedClassVersionError` del parche GLFW en Android

#### El bug en cuestión

- Tras corregir los punteros etiquetados, la JVM llegaba a
  `net.minecraft.client.main.Main` y GL4ES se inicializaba, pero el juego moría
  al cargar el puente GLFW:
  `java.lang.UnsupportedClassVersionError: org/lwjgl/glfw/GLFW has been compiled
  by a more recent version of the Java Runtime (class file version 65.0), this
  version of the Java Runtime only recognizes class file versions up to 61.0`.
- La traza salía de `org.lwjgl.Sys.getTime(Sys.java:50)`, llamado por
  `ave.J(SourceFile:2539)` y `net.minecraft.client.main.Main.main(SourceFile:41)`.
- `pojav-patched.jar` se había compilado con JDK 21 sin `--release`, así que sus
  18 clases de LWJGL/Cacio quedaron en bytecode 65 (Java 21); el JRE del
  dispositivo es el OpenJDK 17.0.5 de Pojav, que solo entiende hasta 61 (Java 17).

#### Qué afectaba y qué hacía

- Afectaba a cualquier versión con LWJGL 2, como 1.8.9: `org.lwjgl.Sys` viene de
  `lwjgl-lwjglx.jar` y llama a `GLFW.glfwGetTimerValue`, de modo que el stub
  parcheado de Android siempre entra en juego.
- El juego no llegaba a crear la ventana: moría en la primera consulta del reloj.

#### Solución final

- Se recompilaron las 18 clases de LWJGL/Cacio de `jre_lwjgl3glfw` con
  `javac --release 8` (bytecode 52), `android.jar` (API 35) y los 11 JAR de
  LWJGL del motor.
- Se sustituyó el JAR embebido y se subió `deployVersion` de `6` a `7` para que
  el dispositivo reextraiga el motor y no reutilice la copia Java 21.
- Se actualizaron `MANIFEST.json`, `StepRuntime/README.md` y el análisis
  `StepRuntime/research/analisis/bytecode-parche-glfw-java21.md`.

#### Cómo verificar

- El registro del juego ya no muestra `UnsupportedClassVersionError`.
- `org.lwjgl.glfw.GLFW` carga y Minecraft supera `Sys.getTime`.

### Corrección 40. Log4j buscaba `logs/latest.log` en la raíz del sistema

#### El bug en cuestión

- El registro mostraba `Current folder is:/` y, justo después,
  `java.io.FileNotFoundException: logs/latest.log (No such file or directory)`.
- Log4j resolvía la ruta relativa `logs/latest.log` contra el directorio de
  trabajo del proceso, que en Android es `/`, no contra la carpeta del juego.

#### Qué afectaba y qué hacía

- El juego no podía crear su registro (`logs/latest.log`) ni el appender de
  log4j, así que el panel en vivo se quedaba sin la salida normal del juego.
- El fallo no detenía Minecraft, pero ocultaba el diagnóstico de los crashes.

#### Solución final

- Se añade `-Duser.dir=<GameDir>` a los argumentos de la JVM: cambia la
  resolución de rutas relativas de Java sin alterar el cwd del proceso del
  launcher.
- Se crea `<GameDir>/logs` antes de arrancar, porque `RandomAccessFile` no crea
  directorios.
- El mensaje nativo `Current folder is:/` de GL4ES sigue saliendo de `getcwd()`
  y es cosmético; la ruta que usa Java ya es la del juego.

#### Cómo verificar

- El registro del juego deja de mostrar `FileNotFoundException: logs/latest.log`.
- Aparece `<GameDir>/logs/latest.log` y el panel en vivo recibe la salida.

### Corrección 41. El launcher leía el código de salida de un proceso auxiliar, no de la JVM

#### El bug en cuestión

- Tras un crash, el launcher registraba
  `No se pudo leer el código de salida del juego: waitid: no child processes` y
  `Game crashed with exit code -1`.
- El lanzador creaba un `sleep` auxiliar para tener un PID y, al terminar
  `JLI_Launch`, lo mataba y lo esperaba desde la goroutine. El `cmd.Wait()` del
  launcher competía por el mismo hijo y perdía: el proceso ya estaba recogido.

#### Qué afectaba y qué hacía

- El código real de la JVM se perdía y todos los cierres se reportaban como
  `-1`, con el análisis de crash en «confianza baja».
- El launcher no podía distinguir un cierre limpio de un crash por el código.

#### Solución final

- El proceso auxiliar ahora es un `sh` que lee un número por stdin y sale con
  ese mismo código; la goroutine le entrega el valor que devuelve `JLI_Launch`.
- Solo hay un `Wait()`: el del launcher, que recibe el código real de la JVM.
- Si la JVM termina dentro de la ventana de arranque, el launcher aplica el
  flujo normal de crash en vez de perder el código.

#### Cómo verificar

- Ya no aparece `waitid: no child processes` en el registro del launcher.
- El crash de Minecraft muestra el código real (por ejemplo, `1`) y el análisis
  deja de decir «sin dejar rastro».

### Corrección 42. El JAR del parche GLFW no incluía las clases `android.util`

#### El bug en cuestión

- Con el bytecode ya corregido, el juego moría en `GLFW.<clinit>` con
  `java.lang.NoClassDefFoundError: android/util/ArrayMap`.
- La traza salía de `Class.getDeclaredFields0`, llamado por
  `APIUtil.apiClassTokens`, `GLFWErrorCallback.createPrint` y `GLFW.<clinit>`.

#### Qué afectaba y qué hacía

- El stub de Pojav usa `android.util.ArrayMap` para sus mapas de teclas y
  ventanas; `GLFW.<clinit>` refleja sus propios campos para nombrar los
  códigos `GLFW_KEY_*` y necesita cargar esa clase.
- La JVM corre en proceso dentro de la app, pero solo ve `java.class.path`:
  las clases del framework de Android no están en su classloader. Pojav
  empaqueta el shim `android/util` dentro de `lwjgl-glfw-classes.jar`.
- Nuestro JAR solo había compilado `org/lwjgl` y `net/java/openjdk/cacio`
  (18 clases); faltaban las 11 de `android/util`.

#### Solución final

- Se compilan los 22 fuentes de `jre_lwjgl3glfw/src/main/java` (29 clases,
  todas major 52), incluyendo `android/util/ArrayMap`, `MapCollections`,
  `ContainerHelpers`, `EmptyArray` y `Objects`.
- Se sustituye el JAR embebido y se sube `deployVersion` de `7` a `8`.
- Se actualizan `MANIFEST.json`, `StepRuntime/README.md` y el análisis
  `StepRuntime/research/analisis/android-util-shim-jvm.md`.

#### Cómo verificar

- El registro del juego ya no muestra
  `NoClassDefFoundError: android/util/ArrayMap`.
- `GLFW.<clinit>` termina y Minecraft sigue hacia la ventana EGL.

### Corrección 43. `logs/latest.log` seguía fallando: `-Duser.dir` no cambia el cwd real

#### El bug en cuestión

- La corrección 40 añadió `-Duser.dir=<GameDir>`, pero el registro del juego
  seguía mostrando `Current folder is:/` y
  `java.io.FileNotFoundException: logs/latest.log (No such file or directory)`.
- `user.dir` solo cambia la propiedad que consulta Java para resolver rutas
  relativas; `RandomAccessFile` y el resto de la capa nativa resuelven
  `logs/latest.log` contra el **directorio de trabajo del proceso** (`chdir`),
  que en Android seguía siendo `/`.

#### Qué afectaba y qué hacía

- Log4j no podía crear ni abrir `logs/latest.log`, así que el panel en vivo se
  quedaba sin la salida normal del juego y el diagnóstico dependía solo del
  archivo que redirige el motor.
- Minecraft no se detenía por este fallo, pero el registro quedaba incompleto y
  se perdía la pista de los crashes.

#### Solución final

- `sr_launch_jvm_direct` recibe ahora `workDir`; antes de llamar a
  `JLI_Launch` guarda el cwd con `getcwd`, entra con `chdir(workDir)` y, al
  volver de la JVM, restaura el directorio anterior para no alterar al resto
  del launcher.
- Si `chdir` falla, el motivo (`errno`) queda en el registro del motor y se
  continúa con el cwd del proceso, en vez de abortar el lanzamiento.
- Se libera el `C.CString(workDir)` nuevo en la goroutine que invoca al motor.

#### Cómo verificar

- El registro del juego deja de mostrar `FileNotFoundException: logs/latest.log`
  y `Current folder is:/` apunta ya a la carpeta de la instancia.
- Aparece `<GameDir>/logs/latest.log` y el panel en vivo recibe la salida normal.

### Corrección 44. El APK volvía a abrirse en vertical, con el icono y el tema de Wails

#### El bug en cuestión

- Tras regenerar `build/android` con la plantilla de Wails v3.1.0, el APK nuevo
  arrancaba en **vertical**, con el icono genérico de Wails y el tema y la
  paleta por defecto en lugar de los de StepLauncher.
- `wails3 task android:package` vuelve a crear `build/android/` desde la
  plantilla: el manifiesto perdía `screenOrientation="sensorLandscape"`, el
  `configChanges` ampliado, `android:theme="@style/Theme.StepLauncher"` y
  `allowNativeHeapPointerTagging="false"`, y los recursos (`colors.xml`,
  `themes.xml`, `strings.xml`, `mipmap-*` y `file_paths.xml`) volvían a los de
  Wails.

#### Qué afectaba y qué hacía

- La actividad se recreaba al girar el dispositivo y la app se quedaba en
  vertical, así que el juego no podía ocupar la pantalla en horizontal.
- El icono de la app era la «W» de Wails y la barra de estado, la ventana y
  los controles usaban la paleta azul por defecto, rompiendo la identidad de
  StepLauncher.
- Sin `file_paths.xml` con `external-files-path`, `FileProvider` no podía
  compartir los registros de la carpeta externa de la app.

#### Solución final

- Se restauraron en `build/android/app/src/main/` el manifiesto y los recursos
  del APK viejo: `screenOrientation="sensorLandscape"`, `configChanges` con
  `orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|uiMode|density|fontScale`,
  `Theme.StepLauncher` (hijo de `Theme.WailsApp`), la paleta
  `wails_background` #0A0A0B / `wails_blue` #5AA9E6 / `wails_blue_dark` #3A7FB5,
  los iconos de todas las densidades y el `file_paths.xml` con la carpeta
  externa de la app.
- Los iconos adaptativos de `mipmap-anydpi-v26/` se guardan como **XML de
  texto**: los del APK son XML binario compilado y `aapt2` los rechaza con
  `not well-formed`.
- Todo queda respaldado en `AndroidPatches/app/src/main/` para sobrevivir a la
  próxima regeneración; `AndroidPatches/LEEME.md` explica la restauración con
  `cp -r AndroidPatches/app/src/main/. build/android/app/src/main/`.

#### Cómo verificar

- `aapt2 compile --dir app/src/main/res` dentro de `build/android/` termina sin
  errores (el enlace completo necesita las dependencias de Material).
- Instalar el APK y comprobar que la app abre en horizontal, con el icono de
  StepLauncher, la paleta oscura y el nombre «StepLauncher».
- Girar el dispositivo: la actividad no se recrea y el juego mantiene la
  orientación.

### Corrección 45. La segunda partida cerraba la app por crear dos JVM en el mismo proceso

#### El bug en cuestión

- La primera partida arrancaba bien. Al cerrar Minecraft y volver a pulsar
  Jugar, la app se cerraba de golpe (SIGSEGV) en vez de iniciar la segunda
  partida.
- El registro del juego confirmaba que el primer lanzamiento terminaba bien y
  que el segundo moría dentro de `libjli.so`, al procesar los argumentos de la
  nueva JVM.

#### Qué afectaba y qué hacía

- StepRuntime lanza Minecraft con `JLI_Launch` **dentro del proceso de la
  app** para compartir la `SurfaceView`. HotSpot solo permite **una JVM por
  proceso**: al destruirse la primera (al cerrar el juego) el proceso queda
  marcado como usado, y una segunda llamada a `JLI_Launch` no devuelve un
  error: mata el proceso con `SIGSEGV`.
- El fallo está reproducido fuera de Android con OpenJDK 21 (dos
  `JLI_Launch` seguidos en el mismo proceso) en
  `StepRuntime/research/analisis/una-jvm-por-proceso.md`.

#### Solución final

- El motor marca en C (`sr_jvm_created`) el instante en que `JLI_Launch` va a
  crear la VM y expone `StepRuntimeJVMCreated()`.
- `GameService.RuntimeNeedsRestart()` consulta esa marca. Cuando el proceso ya
  creó una JVM, el frontend **no** vuelve a llamar al motor: anota la partida
  pendiente y reinicia la app en un proceso nuevo.
- La partida pendiente se guarda en `pending_launch.json` dentro del `WorkDir`
  (`SavePendingGameLaunch`/`TakePendingGameLaunch`, con caducidad de dos
  minutos para no relanzar algo de una sesión vieja).
- El puente Java gana `wails.restartApp()` (`WailsJSBridge` +
  `MainActivity.restartApp`): programa la reapertura de la actividad con
  `AlarmManager` (sobrevive a la muerte del proceso) y cierra el proceso
  actual. Los cambios están copiados en `AndroidPatches/`.
- `launchVersion` y `launchGameInstance` comprueban el reinicio antes de
  mostrar la superficie; al terminar el arranque, `resumePendingGame()` retoma
  la misma versión o instancia automáticamente.

#### Cómo verificar

- Con una versión ya instalada (por ejemplo 1.8.9), jugar, cerrar Minecraft y
  volver a pulsar Jugar: la app se reinicia y la segunda partida arranca sin
  cerrarse.
- Repetir una tercera y cuarta vez: cada partida parte de un proceso nuevo y
  el juego sigue abriendo.
- En `logs/stepruntime/` debe aparecer una sesión nueva por cada reinicio, sin
  `SIGSEGV` ni `AddOption` en `libjli.so`.

### Corrección 46. El registro del juego mezclaba XML de log4j y la salida nativa

#### El bug en cuestión

- En Android, el registro del juego mostraba bloques `<log4j:Event …>` crudos
  (con `<log4j:Message><![CDATA[…]]>`) mezclados con la salida del arranque
  nativo (GL4ES, `[LWJGL]`, `[StepRuntime]`), así que el panel en vivo y el
  modal de crash eran ilegibles.

#### Qué afectaba y qué hacía

- `sr_launch_jvm_direct` abría el registro con `fopen(logPath, "a")` y hacía
  `dup2` sobre los descriptores 1 y 2: la JVM escribía directamente en el
  archivo y el `Log4j2XMLWriter` que devolvía `launchViaJLI` no recibía ni un
  byte (en escritorio sí, porque ahí `cmd.Stdout` era el writer).
- Con la configuración `client-1.21.2.xml` de las versiones nuevas, todos los
  eventos llegan en XML; el análisis de crashes leía ese XML en vez de texto.

#### Solución final

- Los descriptores 1 y 2 del lanzamiento apuntan ahora a un `os.Pipe()`. Un
  lector en Go entrega los bytes al `Log4j2XMLWriter` (`StartConsuming`), que
  los limpia a `[HH:mm:ss] [NIVEL] [hilo] mensaje`.
- El writer decide el destino: la salida de Minecraft va al registro del juego;
  la salida nativa/de arranque (`Initialising gl4es`, `WARNING:`, `[LWJGL]`,
  `[ALSOFT]`, `[StepRuntime]`, `StepRuntime:` y todo lo anterior a la primera
  línea del juego) va al registro nativo de la sesión.
- Cada ejecución crea dos archivos en `logs/stepruntime/`:
  `StepRuntime-<fecha_hora>.running.log` (el resumen legible del motor, ahora
  con prefijo en mayúscula y sufijo propio) y `StepRuntime-<fecha_hora>.jvm.log`
  (la salida nativa). La retención reconoce ambos prefijos y sigue borrando los
  `stepruntime-….log` antiguos.
- `waitForExit` cierra el writer (vaciando el pipe) justo después de
  `cmd.Wait()` y antes de comprobar el marcador `Stopping!`, para que el
  diagnóstico de cierre limpio o crash vea también la última línea.
- En escritorio no cambia nada: sin `.jvm.log`, todo va al registro del juego.

#### Cómo verificar

- Jugar en Android y abrir el registro del juego: no debe contener `<log4j:` y
  sus líneas deben ser `[HH:mm:ss] [NIVEL] [hilo] mensaje`.
- En `logs/stepruntime/` debe haber un `.running.log` y un `.jvm.log` de la
  misma sesión; el bloque de GL4ES/`[LWJGL]` está en el `.jvm.log`.
- Cerrar Minecraft: el registro del juego termina con `GAME EXIT: clean (0)`.

### Corrección 47. Minecraft 26.3 no descargaba sus bibliotecas nativas

#### El bug en cuestión

- En las versiones recientes (26.3, con Vulkan y OpenGL) la descarga y la
  verificación previa al lanzamiento no bajaban ningún jar nativo de LWJGL,
  SDL ni jemalloc; el juego se quedaba sin sus `.so`.

#### Qué afectaba y qué hacía

- `MatchRules` sí aceptaba esas entradas (`rules` con `os.name = linux`), pero
  `ResolveNativeArtifact`, `ResolveNativeJarDownload` y `resolveNativeJar`
  exigían un clasificador con arquitectura (`natives-linux-arm64`) o el mapa
  `natives` del formato antiguo.
- Desde LWJGL 3.4 cada jar nativo es una librería aparte con el clasificador en
  el nombre (`org.lwjgl:lwjgl:3.4.3:natives-linux`) y un `artifact` propio; los
  clasificadores que existen son solo por SO, así que nunca había coincidencia
  y la descarga se saltaba en silencio.

#### Solución final

- `Platform.NativeClassifierCandidatesFor` devuelve los clasificadores
  aplicables, del específico de arquitectura al genérico del SO
  (`natives-linux-arm64` y `natives-linux`).
- `ResolveNativeArtifact`, `ResolveNativeJarDownload` y `resolveNativeJar`
  prueban esa lista, aceptan las entradas cuyo `artifact` cuelga del nombre con
  clasificador y siguen soportando el formato antiguo con `classifiers`.
- La verificación previa al lanzamiento ya obtiene destino y URL de esos jars
  (antes devolvía vacío y los daba por no descargables).
- Los `natives-linux` de 3.4.3 solo contienen binarios x86_64 (es lo que publica
  Mojang); en Android arm64 el motor sigue usando los LWJGL que trae para las
  versiones que sustituye, sin inventar binarios.

#### Cómo verificar

- Descargar o verificar 26.3 y comprobar que en
  `libraries/org/lwjgl/…/3.4.3/` aparecen los `.jar` con sufijo `-natives-linux`.
- El registro del launcher ya no muestra `cannot resolve download` ni
  `no URL for org.lwjgl…:natives-linux`.

### Corrección 48. Java 25 no arrancaba: el guardián de salida mataba la VM

#### El bug en cuestión

- Con un Java 25 instalado, el registro del motor terminaba en el aviso
  `Option UseCompressedClassPointers was deprecated in version 25.0…` y la
  sesión no llegaba a la etapa total: la JVM moría antes de ejecutar `main`.
  Minecraft 26.3, que exige Java 25 (`class file version 69.0`), no iniciaba.

#### Qué afectaba y qué hacía

- `launchViaJLI` añadía a cualquier Java 9+ el guardián de salida basado en
  `SecurityManager` (`-Xbootclasspath/a:exit-guard.jar` y
  `-Djava.security.manager=steplauncher.runtime.ExitGuard`).
- JEP 486 eliminó el SecurityManager en JDK 24: desde entonces solo
  `-Djava.security.manager=disallow` es válido y cualquier otro valor aborta
  la VM durante la inicialización con
  `Enabling a Security Manager is not supported`. La JVM comparte proceso con
  la app, así que ese error se perdía al morir el proceso antes de volcarlo al
  `.jvm.log`.
- Con Java 21 el fallo era otro: 26.3 abortaba con
  `UnsupportedClassVersionError: class file version 69.0 … up to 65.0`.

#### Solución final

- En Java 24 o superior ya no se añade el bootclasspath ni la propiedad del
  SecurityManager. La sesión registra un aviso claro:
  `Java N eliminó el SecurityManager (JEP 486): sin guardián de salida`.
- En Java 9–23 el guardián se mantiene igual que antes.
- Consecuencia conocida y aceptada por ahora: en Java 24+ un `System.exit()`
  del juego (cerrar o crashear) cierra también la app, porque ya no hay forma
  de interceptarlo desde Java. Pojav lo resuelve con un hook nativo de `exit`
  (ByteHook), que queda como trabajo futuro.

#### Cómo verificar

- Elegir Java 25 y lanzar 26.3: el `.running.log` debe mostrar
  `OpenJDK 25 · …`, `--add-opens aplicados` y el aviso del guardián, y el juego
  debe llegar al menú en vez de cerrar la app.
- Con Java 21 y 26.3 debe seguir apareciendo el error de versión de clase: es
  la versión de Minecraft la que exige Java 25, no el launcher.

### Corrección 49. LWJGL avisaba de versiones incompatibles aunque todo cargaba

#### El bug en cuestión

- En 1.8.9 el registro mostraba tres bloques
  `[LWJGL] [ERROR] Incompatible Java and native library versions detected.`,
  pero el juego seguía cargando el menú y el sonido.

#### Qué afectaba y qué hacía

- `org.lwjgl.system.Library.checkHash` compara el SHA1 que viaja en los JAR de
  LWJGL con el del `.so` que realmente se carga. El motor usa los JAR
  3.3.3-snapshot de Pojav pero los nativos de Zalith, así que los hashes no
  coinciden y LWJGL imprime el aviso.
- Es un diagnóstico de classpath, no un fallo de carga: el `.so` se carga bien
  y el juego funciona.

#### Solución final

- El lanzamiento Android añade `-Dorg.lwjgl.util.NoChecks=true`. LWJGL lee esa
  propiedad en `Configuration.DISABLE_CHECKS` y `Checks.CHECKS` la usa para
  saltarse `checkHash` (y el resto de comprobaciones de bajo coste).
- No cambia el comportamiento del juego ni la carga de bibliotecas: solo deja
  de comparar hashes de builds distintos.

#### Cómo verificar

- Abrir el `.jvm.log` de una partida 1.8.9: no debe aparecer
  `Incompatible Java and native library versions detected`.
- El juego debe seguir arrancando y sonando igual.

### Corrección 50. El shader `entity_outline` de 1.8.9 fallaba en GL4ES

#### El bug en cuestión

- El registro del juego mostraba
  `Failed to load shader: minecraft:shaders/post/entity_outline.json` y, en el
  detalle, `0:65: L0002: No matching function for call to 'texture2D'`.

#### Qué afectaba y qué hacía

- El shader `entity_sobel.fsh` de 1.8.9 es `#version 120` y usa `texture2D`.
- GL4ES detecta que el driver soporta `#version 310 es` y reescribe la
  cabecera del shader a esa versión, pero deja las llamadas `texture2D`; el
  compilador de GLSL ES 3.00/3.10 ya no las acepta y el shader no compila.
- El error `Couldn't initialize twitch stream` que aparece en la misma partida
  es ruido del jar base de 1.8.9 y no bloquea el juego; no se toca.

#### Solución final

- En versiones antiguas (hasta 1.16.5) con GL4ES se define
  `LIBGL_VGPU_BACKPORT=1`. GL4ES hace un backport duro de esos shaders a
  `#version 100` (GLSL ES 1.00), donde `texture2D` sí existe.
- En 1.17+ los core shaders son `#version 150` y usan `texture()`; el backport
  los rompería, así que la variable no se activa en versiones modernas.
- `isLegacyMinecraft` decide el corte leyendo el ID de la versión
  (`1.x` con x ≤ 16); versiones como `26.3` o snapshots quedan fuera.

#### Cómo verificar

- Lanzar 1.8.9 en Android y abrir el registro del juego: no debe aparecer
  `Failed to load shader` ni el error de `texture2D`, y el contorno de las
  entidades debe verse.
- Lanzar una versión moderna (26.3) y comprobar que los shaders siguen
  compilando: `LIBGL_VGPU_BACKPORT` no debe estar definida en su `.jvm.log`.

### Corrección 51. JNA y OSHI no podían cargar su biblioteca en Android

#### El bug en cuestión

- El registro del juego mostraba
  `NoClassDefFoundError: Could not initialize class com.sun.jna.Native` y, en el
  `.jvm.log` del motor, `WARNING: linker: library ".../natives/jna/jna…tmp" ...
  is not accessible for the namespace: [name="clns-9", ...]`.
- El `26.3.json` define `-Djna.tmpdir=${natives_directory}/jna`,
  `-Dorg.lwjgl.system.SharedLibraryExtractPath=${natives_directory}/lwjgl` y
  `-Dio.netty.native.workdir=${natives_directory}/netty`. En Android
  `${natives_directory}` es almacenamiento compartido
  (`/storage/emulated/0/...`).

#### Qué afectaba y qué hacía

- Android solo permite `dlopen` desde rutas del namespace de la app
  (`/data`, `/mnt/expand` y `/data/data/<paquete>`). Un `.so` extraído a
  `/storage/...` se rechaza aunque el archivo exista.
- JNA no podía extraer `libjnidispatch.so`, así que OSHI no arrancaba y el
  informe de crash se llenaba de `Could not initialize class
  com.sun.jna.Native` en vez de mostrar datos de CPU y RAM.
- Netty y LWJGL tenían el mismo problema latente al extraer sus bibliotecas
  compartidas.

#### Solución final

- Antes de construir la orden de Java, el motor crea
  `<stepruntime>/tmp/{jna,lwjgl,netty,cache}` dentro de la carpeta privada de la
  app y añade, después de los argumentos del juego (para que ganen),
  `-Djna.tmpdir`, `-Dorg.lwjgl.system.SharedLibraryExtractPath` y
  `-Dio.netty.native.workdir` apuntando a esas carpetas.
- `-Djava.io.tmpdir` y `TMPDIR` pasan también a `tmp/cache`, privado y
  escribible.

#### Cómo verificar

- Lanzar 26.3 en Android y abrir `logs/latest.log`: no debe aparecer
  `is not accessible for the namespace` ni
  `Could not initialize class com.sun.jna.Native`.
- En el `.jvm.log` del motor, la orden debe mostrar
  `-Djna.tmpdir=/data/user/0/<paquete>/...` (nunca `/storage/`).

### Corrección 52. Minecraft 26.1/26.2 moría por el GLFW 3.3.3 del motor

#### El bug en cuestión

- Al iniciar 26.1 o 26.2 el juego terminaba con
  `java.lang.NoSuchMethodError` sobre
  `org.lwjgl.glfw.GLFW.glfwSetIMEStatusCallback`,
  `glfwSetPreeditCallback` o `glfwSetPreeditCursorRectangle`, y el informe de
  crash seguía diciendo `Backend library: LWJGL version 3.3.3-snapshot`.
- Esas tres funciones de entrada (IME) existen en LWJGL/GLFW 3.4.1, pero no en
  la 3.3.3 que el motor anteponía al classpath.

#### Qué afectaba y qué hacía

- El motor añadía siempre `classes/pojav-patched.jar` (GLFW 3.3.3 parcheado) y
  `lwjgl/*.jar` (LWJGL 3.3.3) delante de los JAR del juego. En 1.17–1.21.11
  coincide con lo que pide el juego, pero 26.1 y 26.2 traen LWJGL 3.4.1: el
  classpath del motor tapaba su GLFW y faltaban los métodos IME.
- Cambiar la pila para todos habría roto 1.17–1.21.11, que siguen necesitando
  3.3.3 sobre GL4ES.

#### Solución final

- El motor deduce la pila del propio classpath del juego, sin listas por versión
  de Minecraft: si aparece `lwjgl-sdl` o el artefacto `org.lwjgl:lwjgl` es 3.4+,
  usa la pila nueva; en cualquier otro caso mantiene la 3.3.3.
- Se añade una segunda pila completa en el APK:
  - `lwjgl34/`: LWJGL 3.4.1 de Amethyst (core, GLFW, OpenGL, STB, TinyFD,
    NanoVG, Freetype, OpenAL, SDL, Shaderc, SPIRV-Cross, VMA y SPNG).
  - `natives34/`: sus `.so` arm64 (`liblwjgl*.so`, `libfreetype.so`,
    `libopenal.so`, `libshaderc.so`, `libspirv-cross-c-shared.so`).
  - `classes/pojav-patched-341.jar`: GLFW 3.4.1 parcheado (con los métodos IME),
    `CallbackBridge`, `org.lwjgl.sdl` y el shim `android/util`.
- `libpojavexec.so` es anterior a estos nativos de Pojav, así que
  `nativeGetAndroidDPI` y `nativeNotifyLauncher` se resuelven en Java y
  `nativeInitializeGLFWNativeBridge` queda como no-op: la pila 3.4 ya no muere
  en `UnsatisfiedLinkError` al cargar GLFW.
- Para la pila 3.4 se añade `-Dorg.lwjgl.system.allocator=system` (Android no
  trae jemalloc), `java.library.path` y `org.lwjgl.librarypath` incluyen
  `natives34` primero y `natives` después (GL4ES/ANGLE/OSMesa/libpojavexec
  siguen ahí), y `POJAV_NATIVEDIR` sigue apuntando a la carpeta de render.

#### Comportamiento anterior/nuevo

- **Antes**: 26.1/26.2 morían con `NoSuchMethodError` de los métodos IME.
- **Ahora**: el motor elige LWJGL 3.4.1 para esas versiones y el registro del
  motor muestra `pila LWJGL 3.4.x (GLFW de 26.x) para esta versión`.
- **26.3** sigue pendiente: necesita además `libSDL3.so` y el puente
  `org.libsdl.app` sobre el `SurfaceView` (ver el apartado 9).

#### Cómo verificar

- Lanzar 26.1 y 26.2 en Android: el juego debe pasar de la pantalla de carga
  sin `NoSuchMethodError`.
- En el registro StepRuntime debe aparecer `pila LWJGL 3.4.x` y en el informe
  de crash `Backend library: LWJGL version 3.4.1`.
- Lanzar 1.20.1 o 1.21.1 para confirmar que siguen usando la pila 3.3.3.

### Corrección 53. Minecraft 26.3 moría al sondear Vulkan

#### El bug en cuestión

- Con la pila 3.4.1 ya elegida para 26.3, el juego arrancaba y moría en
  `org.lwjgl.vulkan.VK.create()`, dentro de `tryLoadingVulkan()`, antes de
  tocar SDL3. El registro del juego cortaba en `Loading LWJGL system` y no
  quedaba crash-report ni `hs_err`: era un fallo nativo (segfault).
- El motor aportaba el core LWJGL 3.4.1, pero no `lwjgl-vulkan`, así que el
  juego cargaba su `lwjgl-vulkan-3.4.3.jar` contra un core 3.4.1: versiones
  distintas de `org.lwjgl.system` y de los punteros JNI, que acaba en acceso
  inválido.

#### Qué afectaba y qué hacía

- `tryLoadingVulkan()` captura `Throwable` y avisaría
  `Failed to load Vulkan loader` si la carga fallara limpiamente; ese aviso no
  aparecía, que es la firma de un segfault dentro de `VK.create()`.
- Faltaba un módulo de la propia pila 3.4.1 de Amethyst.

#### Solución final

- Se añade `lwjgl34/lwjgl-vulkan.jar`, la build 3.4.1-snapshot de Amethyst (la
  misma que el resto de la pila), y se actualiza `SHA256SUMS` y
  `MANIFEST.json` (versión 5, `deployVersion` 11).
- Con VK 3.4.1 el sondeo del juego usa la misma versión que el core. En
  Android no existe `libvulkan.so.1` (solo `libvulkan.so`), así que la carga
  falla con `UnsatisfiedLinkError`, el `catch (Throwable)` de
  `tryLoadingVulkan()` lo anota como `WARN` y el arranque continúa hasta SDL3.

#### Comportamiento anterior/nuevo

- **Antes**: 26.3 moría en el sondeo de Vulkan sin mensaje.
- **Ahora**: el motor y el juego llevan la misma pila 3.4.1, pero la prueba en
  dispositivo del 6 de diciembre seguía cortando en `Loading LWJGL system`,
  antes de llegar al sondeo de Vulkan. El fallo real está en la inicialización
  de LWJGL y se documenta en la Corrección 54.

#### Cómo verificar

- Lanzar 26.3: si el registro se corta en `Loading LWJGL system`, el proceso
  murió dentro de `Library.initialize()` y todavía no se alcanzó Vulkan.
- Confirmar en el registro StepRuntime que se usa la pila 3.4.x.

### Corrección 54. Minecraft 26.3 muere al inicializar LWJGL y no deja rastro

#### El bug en cuestión

- Con la pila 3.4.1 y `lwjgl-vulkan` 3.4.1 ya desplegados, 26.3 seguía
  muriendo justo después de `Loading LWJGL system`. El último renglón del
  registro del juego es ese mensaje; no hay excepción de Java, crash-report ni
  `hs_err`.
- El `StepRuntime.jvm.log` termina con los avisos de crashpad del WebView
  (`elf_dynamic_array_reader.h:64: tag not found`) y el registro del launcher
  no llega a escribir el cierre del juego.

#### Qué afectaba y qué hacía

- La JVM de Android no corre en un proceso aparte: `sr_launch_jvm_direct()`
  llama a `JLI_Launch` **dentro del proceso de la app** y el `cmd` que ve el
  launcher solo apunta al proceso auxiliar de `sh`. Por eso un segfault nativo
  mata también al launcher y no queda código de salida ni `Game crashed`.
- La clase `org.lwjgl.system.Library` de la pila 3.4.1 ejecuta en su
  `<clinit>` dos pasos antes de que el juego imprima nada más: con
  `Platform.get() == LINUX` llama a `System.loadLibrary("pojavexec")` (dentro
  de un `try/catch` de `UnsatisfiedLinkError`) y después a
  `loadSystem("org.lwjgl", "lwjgl")`. El corte en `Loading LWJGL system`
  ocurre dentro de esa inicialización, es decir, antes del sondeo de Vulkan y
  de SDL3.
- La pila 3.3.3 que usan 1.8.9–1.21 no hace esa carga temprana: el
  `libpojavexec.so` se abre más tarde desde el stub de GLFW. Esa diferencia
  explica que 1.8.9 funcione y la pila 3.4 nunca se hubiera validado.
- Además, al elegir `natives34` para el juego, la precarga del motor se hacía
  solo con el JRE y `natives34`; `libpojavexec.so` y los `.so` de render viven
  en `natives`, así que quedaban fuera del entorno que prepara el lanzamiento.
- La traza de la JVM con `-Xlog:library` desmintió la primera sospecha: las
  cinco líneas `Failed to find JNI_OnLoad_pojavexec …` no son un fallo de
  `JNI_OnLoad` ni una segunda carga, sino el sondeo normal de variantes
  *builtin* que hace HotSpot (`findBuiltinLib0`/`JVM_FFindLibraryEntry`) antes
  de cada `dlopen`; las mismas cinco salen para `nio`, `zip` y `net`. Lo que
  sí dice la traza es más simple: el último `Loaded library` es el de
  `…/stepruntime/natives/libpojavexec.so` y **nunca** aparece
  `Loaded library …/liblwjgl.so`. La JVM no enlazó el núcleo de LWJGL.
- No hay `hs_err_*.log` porque la señal la atiende el manejador de crashpad que
  viaja en `libwails.so`, no el de HotSpot.

#### Solución final

- Diagnóstico permanente de caídas nativas en Android:
  - `-XX:ErrorFile=<logs>/<versión>/hs_err_%p.log`, para que un segfault deje
    el hilo y la pila nativa en la misma carpeta que el registro.
  - `-Xlog:library=debug` en Java 9+ (y `trace` en la pila 3.4): cada
    `System.loadLibrary` deja `Loaded library <ruta>` y `Found JNI_OnLoad`; si
    el fallo ocurre antes de esas líneas, el nivel `trace` muestra el intento de
    `dlopen` que lo precede.
  - `-Xlog:class+init=info` y `-Xlog:jni+resolve=debug` en la pila 3.4 con Java
    11+: dejan en el registro la última clase que se estaba inicializando y el
    último método nativo que se resolvió antes del segfault.
  - `-Dorg.lwjgl.util.DebugLoader=true` en la pila 3.4, que añade los avisos
    del cargador de LWJGL.
- La precarga del lanzamiento vuelve a incluir `natives` además de
  `natives34`, de modo que `libpojavexec.so` y el render encuentran su sitio.
- Los argumentos `-Dclave=valor` escritos en **argumentos del juego** se mueven
  a los argumentos de la JVM. Antes quedaban detrás de la clase principal y la
  JVM los ignoraba, así que el `-Dorg.lwjgl.util.Debug=true` configurado por el
  usuario nunca se activó.

#### Comportamiento anterior/nuevo

- **Antes**: un fallo nativo de la pila 3.4 mataba la app sin `hs_err`, sin
  código de salida y sin decir qué `.so` estaba cargando.
- **Ahora**: el siguiente lanzamiento deja en `logs/<versión>/` el
  `hs_err_<pid>.log` si la JVM alcanza a capturar el segfault, y el
  `StepRuntime.jvm.log` muestra la última biblioteca cargada y su
  `JNI_OnLoad`. Las propiedades `-D` del usuario sí surten efecto.

#### Cómo verificar

- Lanzar 26.3 y revisar `logs/26.3/StepRuntime.jvm.log`: deben aparecer las
  líneas `[info][library] Loaded library …` de la JVM.
- Si hay caída nativa, adjuntar `logs/26.3/hs_err_*.log`. Si no aparece,
  comparar la última línea `Loaded library`/`Found JNI_OnLoad` para saber si
  murió en `libpojavexec.so` o en `liblwjgl.so`.
- Confirmar que `-Dorg.lwjgl.util.Debug=true` ya no aparece en la lista de
  argumentos del juego y sí entre los de la JVM.

### Corrección 55. Minecraft 26.1/26.2 moría en `LibFFI` porque la JVM nunca enlazaba `liblwjgl.so`

#### El bug en cuestión

- Con la pila 3.4.x desplegada, 26.2 y 26.1.2 llegaban a `Loading LWJGL
  system`, imprimían el banner `[LWJGL] Version: 3.4.1-snapshot`, inicializaban
  `org.lwjgl.system.Library`, `GLFW` y después `org.lwjgl.system.libffi.LibFFI`
  y el proceso moría ahí: sin `hs_err`, con `UnsatisfedLinkError` y
  `ExceptionInInitializerError` inmediatamente después y con las señales de
  crashpad como último rastro.
- El `.jvm.log` confirma la secuencia real: el único `Loaded library` del
  arranque (además de los del JRE) es `…/natives/libpojavexec.so`; no hay
  `……/liblwjgl.so`. Ninguno.

#### Qué afectaba y qué hacía

- `org.lwjgl.system.Library` (3.4.1) hace `System.loadLibrary("pojavexec")`
  dentro de un `try/catch` y después `loadSystem("org.lwjgl", "lwjgl")`.
  `loadSystem` tiene dos caminos:
  1. si la propiedad `org.lwjgl.librarypath` **está definida**, busca el `.so`
     ahí y lo abre con `dlopen` (`APIUtil.apiCreateLibrary` →
     `LinuxLibrary` → `DynamicLinkLoader.ndlopen`);
  2. si **no** está definida, llama a `System.loadLibrary("lwjgl")`, que es lo
     único que registra la biblioteca dentro de la JVM.
- El launcher fijaba `-Dorg.lwjgl.librarypath=natives34:natives` «para que la
  pila 3.4 encontrara sus `.so`», sin saber que en esa pila esa propiedad
  desvía el núcleo de LWJGL al camino 1. El handle existía para el enlazador,
  pero la JVM no lo conocía, así que los métodos nativos del núcleo
  (`MemoryUtil`, `LibFFI.FFI_TYPE_*`) no se resolvían: el primer nativo que
  tocaba `LibFFI.<clinit>` reventaba con `UnsatisfiedLinkError` y la clase
  quedaba en `ExceptionInInitializerError`.
- La pila 3.3.3 (1.8.9–1.21.11) no se vio afectada porque sus `.so` se cargan
  más tarde desde el stub de GLFW y los módulos se resuelven por
  `System.load`, no por `dlopen`.

#### Solución final

- En la pila 3.4.x ya **no** se define `org.lwjgl.librarypath`: el núcleo se
  carga con `System.loadLibrary("lwjgl")`, la JVM lo registra y los nativos se
  enlazan. Los módulos (OpenGL, OpenAL, GLFW) siguen encontrándose porque el
  namespace del enlazador ya incluye `natives34` y `natives`
  (`sr_update_linker_path` + `linker_ns_load`), que es exactamente lo que hace
  PojavLauncher en Android.
- La pila 3.3.3 mantiene la propiedad: allí LWJGL la usa para *localizar* los
  `.so` de cada módulo y su carga ya funcionaba.
- Se añade `-Xlog:library=info` (Java 9+) en lugar de `debug`/`trace`: deja
  `Loaded library <ruta>` sin el ruido de los sondeos builtin, y
  `-Xlog:jni+resolve=debug` solo en la pila 3.4 para señalar el último nativo
  buscado. `-Xlog:class+init=info` se retira: llenaba el registro sin aportar
  nada una vez identificado el fallo.

#### API afectada

- `Game/Process/StepRuntime.go` (`launchViaJLI`: composición de las propiedades
  `org.lwjgl.*` y del diagnóstico `-Xlog`).

#### Comportamiento anterior/nuevo

- **Antes**: en 26.1/26.2 la JVM abría `liblwjgl.so` fuera de su registro y el
  primer nativo del núcleo mataba la app en `LibFFI`.
- **Ahora**: `liblwjgl.so` se carga con `System.loadLibrary`, aparece
  `Loaded library …/liblwjgl.so` en el `.jvm.log` y los nativos del núcleo
  se resuelven.

#### Cómo verificar

- Lanzar 26.2 o 26.1.2 y buscar en `logs/26.2/StepRuntime.jvm.log` una línea
  `[info][library] Loaded library …/liblwjgl.so`.
- Justo después deben inicializarse `LibFFI`, `MemoryUtil` y `Configuration`
  sin `UnsatisfiedLinkError` y el juego debe pasar de `Loading LWJGL system`.

### Corrección 56. Ajustes gráficos de Android: renderer y pila LWJGL

#### Qué cambió

- Ajustes > Juego > Gráficos gana dos desplegables que solo se muestran en
  Android (en escritorio no tienen sentido y se ocultan):
  - **Renderer de Android**: `Automático` (GL4ES sobre OpenGL ES 2.0),
    `GL4ES sobre OpenGL ES 2.0`, `GL4ES sobre OpenGL ES 3.0` y
    `Zink (Vulkan)`.
  - **Pila LWJGL**: `Automático` (la deduce del classpath), `3.3.3` y `3.4.x`.
- El valor viaja como `androidRenderer` y `lwjglStack` en
  `launcher_config.json` (esquema v1), se sanea al cargar (`auto` por
  defecto, valores desconocidos se normalizan) y se aplica al lanzamiento.
- El override de pila sustituye al que detecta la versión: sirve para probar
  una versión con la pila contraria cuando el `classpath` no acierta.
- El entorno del motor sigue recibiendo el perfil resuelto (`POJAV_RENDERER`,
  `LIBGL_ES`, driver de Mesa y `-Dorg.lwjgl.opengl.libname`), así que el
  renderer elegido cambia de verdad la biblioteca GL que usa el juego.

#### Por qué hacía falta

- 1.21.11 cae con `IllegalStateException: OpenGL error 1280` en
  `createBuffer` sobre `GL version 2.1 gl4es wrapper` (Mali-G57 MC2): pide
  capacidades que GL4ES/GLES2 no ofrece. Antes la única opción era GL4ES
  ES2, sin forma de cambiar a ES3 o Zink desde la interfaz.
- Y para la pila 3.4 no había forma de volver a 3.3.3 sin tocar los archivos
  del motor.

#### API afectada

- `Config/v1` (`AndroidRenderer`, `LwjglStack`), `Config/Defaults.go`,
  `Config/Sanitize.go`, `Config/Engine/Config.go`, `App/Engine/Java.go`,
  `App/Engine/Launch.go`, `App/App.go`, `Game/Advconfig.go`,
  `Game/Launcher.go` (`renderer`/`lwjglStack` al lanzar),
  `Game/Process/StepRuntime.go` (`resolveLwjglStack`).
- Frontend: `Settings/Sections/GameSection.ts`, `Settings/SettingsModal.ts`
  (`DESKTOP_HIDDEN_FIELDS`), `Settings/SettingsBackend.ts`,
  `Common/NativeWails/Types.ts`.

#### Comportamiento anterior/nuevo

- **Antes**: el renderer de Android era fijo (GL4ES ES2) y la pila se deducía
  del classpath sin posibilidad de cambiarla.
- **Ahora**: el usuario elige renderer y pila desde la app, y la elección se
  guarda y se aplica en el siguiente lanzamiento.

#### Cómo verificar

- Ajustes > Juego > Gráficos en Android: aparecen los dos desplegables; en
  escritorio no aparecen.
- Elegir `GL4ES sobre OpenGL ES 3.0` y lanzar 1.21.11: el registro del motor
  debe indicar `GL4ES sobre OpenGL ES 3.0` y `LIBGL_ES=3`.
- Elegir `3.4.x` con 1.21.11 o `3.3.3` con 26.2: el registro
  del motor muestra `pila LWJGL 3.x forzada desde Ajustes`.

### Corrección 57. StepRuntime aparecía en los registros de escritorio

#### El bug en cuestión

- El panel de registros mostraba la pestaña «StepRuntime» también en Windows,
  macOS y Linux, aunque allí el launcher lanza Java directamente y el motor C
  no se activa nunca. La lista llegaba vacía pero la pestaña seguía ahí y
  podía dejar `logsTab` apuntando a un origen inexistente.

#### Qué afectaba y qué hacía

- `LogsTabs` siempre ofrecía cuatro pestañas y `useLogsPanel` pedía
  `listStepRuntimeLogs()` sin distinguir plataforma.

#### Solución final

- `LogsTabsProps.showStepRuntime` controla la pestaña y el ciclo de flechas;
  `LogsPanel` no pide registros del motor ni cuenta su tamaño en el resumen
  cuando `isAndroid` es falso, y fuerza `processes` si la pestaña quedaba
  seleccionada.

#### Cómo verificar

- Abrir Registros en escritorio: solo Procesos, Logs del Juego y Logs del
  Launcher. En Android: aparece además StepRuntime.

### Corrección 58. Minecraft 26.3 no abría ventana: falta el puente SDL3

#### El bug en cuestión

- 26.3 sustituye GLFW por SDL3 (`lwjgl-sdl`). El motor ya traía el JAR y el
  `lwjgl-vulkan` 3.4.1, pero no `libSDL3.so` ni las clases `org.libsdl.app`:
  el juego moría justo tras `Loading LWJGL system`, sin excepción Java ni
  `hs_err`, y el registro del motor solo avisaba del límite.

#### Qué afectaba y qué hacía

- El classpath del juego y el del motor mezclaban LWJGL 3.4.3 y 3.4.1; y la
  JVM no tenía ninguna `SDLSurface` donde crear la ventana Android.

#### Solución final

- Se empaquetan `libSDL3.so`/`libSDL2.so` arm64 del AAR `SDL-release.aar` de
  Amethyst (licencia zlib, licencias incluidas, hashes en `SDL_SHA256SUMS`)
  en `natives34/`, y el arranque fija `SDL_OPENGL_LIBRARY` (y `SDL_EGL_LIBRARY`
  con ANGLE si está disponible) según el perfil resuelto.
- Se portan las clases `org.libsdl.app` de Amethyst adaptadas a StepLauncher y
  `MainActivity.setupSdlIfNeeded()` inicializa el puente antes de mostrar la
  Surface cuando el marcador `sdl.enabled` existe. Ese marcador lo escribe el
  backend al guardar `minecraftConfig.androidSdlMode`, que el frontend marca
  desde la versión elegida antes de enseñar la ventana.
- `CallbackBridge` enruta cursor, botones, rueda y tamaño a `SDLActivity`
  cuando SDL está activo.

#### Cómo verificar

- Lanzar 26.3: el registro StepRuntime debe decir que la ventana se abre con
  SDL3 y no el aviso antiguo; la partida debe llegar al menú.
- Lanzar 26.2 después: el marcador se borra y el puente SDL queda desactivado.

### Corrección 59. El perfil automático moderno y la precarga en caliente rompían 1.21.11 y 26.x

#### El bug en cuestión

- Minecraft 1.21.11 moría en `RenderSystem.initRenderer` con
  `java.lang.IllegalStateException: OpenGL error 1280` en `createBuffer`, y el
  informe seguía diciendo `GL version 2.1 gl4es wrapper 1.1.5`.
- El perfil automático elegía `opengles3`, pero GL4ES 1.1.5 solo expone GL 2.1
  y no exporta uniform buffers ni `glBufferStorage`: subir `LIBGL_ES` a 3 no
  añade esas funciones.
- En 26.1.2, 26.2 y 26.3 la precarga en caliente (`WarmStepRuntimeJava`, que
  solo ve `natives/`) dejaba cargado `liblwjgl.so` 3.3.3 antes de que el
  lanzamiento preparara el entorno con `natives34/` y antes de aplicar
  `LIBGL_ES`/`MESA_LOADER_DRIVER_OVERRIDE`. El proceso moría justo después de
  `libpojavexec.so`, sin `hs_err`.
- El registro del juego se llenaba con líneas `-Xlog` de la JVM posteriores al
  primer evento log4j (en 1.21.11, 50 líneas desde `[6.752s]`), y el detector
  tampoco reconocía el formato `[HH:mm:ss] [NIVEL] [hilo]`.

#### Qué afectaba y qué hacía

- `needsModernGraphics` resolvía las versiones modernas a `opengles3`, es
  decir, otra vez GL4ES.
- `sr_preload_auto` cargaba con `RTLD_GLOBAL` todas las `.so` de `natives/` y
  `natives34/`: LWJGL, GL4ES, OSMesa, EGL/GLES, OpenAL, FreeType, SDL y Turnip
  quedaban inicializadas con el entorno del launcher, no con el del perfil.
- `Logdecoder` solo separaba la salida nativa mientras `booted` era falso y
  `mcPlainLogRe` exigía `[hilo/NIVEL]`, así que las líneas de la JVM y el
  formato real de log4j2 acababan en el registro equivocado.

#### Solución final

- El perfil automático moderno pasa a `vulkan_zink` con
  `MESA_LOADER_DRIVER_OVERRIDE=zink`: OSMesa traduce el GL moderno a Vulkan y
  `SDL_OPENGL_LIBRARY` apunta a `libOSMesa.so`. Los textos de Ajustes >
  Gráficos explican que GL4ES sobre ES 3.0 ya no es la recomendación.
- `sr_skip_preload` omite de la precarga `liblwjgl*`, `libgl4es*`,
  `libOSMesa*`, `libEGL*`, `libGLES*`, `libopenal*`, `libfreetype*`,
  `libSDL*`, `libshaderc*`, `libspirv-cross*` y `libvulkan_freedreno*`; LWJGL y
  SDL las abren cuando el entorno ya está aplicado. `libpojavexec.so` sigue
  cargándose antes con `linker_ns_load` y el resumen de precarga informa de las
  bibliotecas omitidas.
- `Logdecoder` detecta de forma incondicional el log unificado de HotSpot (con
  y sin padding), los avisos de crashpad `[MMDD/HHMMSS.micro:LEVEL:…]` y los
  `OpenJDK … warning:`, y `mcPlainLogRe` acepta tanto `[hilo/NIVEL]` como
  `[NIVEL] [hilo]`.

#### Cómo verificar

- Lanzar 1.21.11: el registro StepRuntime debe decir «Perfil automático
  elevado a Zink (OSMesa)» y el juego debe pasar de `createBuffer`.
- Lanzar 26.1.2, 26.2 o 26.3: el resumen de precarga debe indicar cuántas
  bibliotecas de render/entrada se omitieron y no debe aparecer `liblwjgl.so`
  de `natives/` entre las cargadas en caliente.
- En los tres casos, el registro del juego no debe contener líneas `[6.752s]`,
  `elf_dynamic_array_reader` ni avisos de HotSpot: todo eso queda en el
  `.jvm.log`.

### Corrección 60. `libOSMesa.so` no se encontraba por su SONAME roto y `libfreetype` faltaba en la precarga

#### El bug en cuestión

- Minecraft 1.21.11 llegaba a `Backend library: LWJGL version 3.3.3`, cargaba
  el driver Vulkan (`OSMDroid: loaded vulkan`) y moría al intentar abrir el
  renderer con `dlopen failed: library "libOSMesa.so" not found`.
- 26.1.2, 26.2 y 26.3 morían justo después de
  `Loaded library …/libpojavexec.so` y `Found JNI_OnLoad`, sin `hs_err` y
  con los avisos de crashpad en el `.jvm.log`.
- El ELF de `natives/libOSMesa.so` declaraba `DT_SONAME = libOSMesa.so.`
  (con un punto final), mientras que `libpojavexec` pide `libOSMesa.so` por
  nombre. Precargar el archivo por ruta absoluta no servía: el enlazador lo
  registraba con el SONAME roto y el `dlopen("libOSMesa.so")` no reutilizaba
  ese handle.
- La corrección 59 había excluido `libOSMesa*` y `libfreetype*` de
  `sr_preload_auto`, así que ninguno de los dos quedaba cargado. El segundo
  provocaba además `NO se pudo precargar libfontmanager.so: dlopen failed:
  library "libfreetype.so" not found`.

#### Qué afectaba y qué hacía

- El perfil automático moderno usa Zink sobre OSMesa: `LIBGL_ES=3`,
  `MESA_LOADER_DRIVER_OVERRIDE=zink`, `-Dorg.lwjgl.opengl.libname=libOSMesa.so`
  y `SDL_OPENGL_LIBRARY` apuntando a ese archivo. Sin `libOSMesa` cargada no
  hay renderer, y el juego muere al crear el contexto.
- `libfontmanager.so` depende de `libfreetype.so`; al no estar en el
  namespace del cargador, AWT no puede cargar fuentes y el aviso se repetía
  en cada lanzamiento.

#### Solución final

- Se corrigió el `DT_SONAME` del asset `natives/libOSMesa.so` a
  `libOSMesa.so` cambiando solo el punto final de la cadena dentro de
  `.dynstr` (sin mover offsets ni tocar el resto del ELF).
- `sr_skip_preload` vuelve a precargar `libOSMesa` y `libfreetype`: OSMesa
  se registra con el SONAME correcto y el `dlopen` por nombre de
  `libpojavexec` reutiliza el handle; FreeType queda disponible para
  `libfontmanager`.
- La pila LWJGL 3.4 (26.x) añade `-Xss4M` y `-Xlog:exceptions=info`. En los
  registros, esos procesos morían justo al construir un `StackTraceElement`
  (`initStackTraceElements`), antes de imprimir la excepción que lo provocó.
  El registro de excepciones deja el tipo y el mensaje en el `.jvm.log` y
  `-Xss4M` amplía la pila de los hilos nuevos; ninguna de las dos es una
  causa confirmada, son medidas de diagnóstico y robustez.
- Se subió `deployVersion` a `13` y el `MANIFEST.json` a la versión 7 para
  forzar la re-extracción de los assets en el dispositivo.

#### Cómo verificar

- En el `.jvm.log` de cualquier lanzamiento debe aparecer
  `StepRuntime: base cargada libOSMesa.so` y ya no debe aparecer
  `dlopen failed: library "libOSMesa.so" not found`.
- Tampoco debe repetirse `NO se pudo precargar libfontmanager.so: … library
  "libfreetype.so" not found`.
- 1.21.11 debe pasar de `OSMDroid: loaded vulkan` y crear el contexto GL; en
  26.1.2/26.2/26.3, el `.jvm.log` debe dejar la excepción en las líneas
  `[exceptions]` antes de morir. Si sigue muriendo tras `Found JNI_OnLoad`,
  la causa es otra y hará falta la pila nativa del hijo.

### Corrección 61. Minecraft 26.x moría en `LibFFI` porque el núcleo LWJGL se cargaba después de GLFW

#### El bug en cuestión

- En 26.1.2 el `.jvm.log` mostraba, en este orden:
  `[LWJGL] Version: 3.4.1-snapshot+SNAPSHOT`, la carga de
  `.../stepruntime/natives/libpojavexec.so` y, 14 ms después,
  `UnsatisfiedLinkError: short org.lwjgl.system.libffi.LibFFI.FFI_TYPE_DOUBLE()`.
- Entre esos dos puntos no aparecía `[LWJGL] Loading JNI library: lwjgl` ni
  `Loaded library .../natives34/liblwjgl.so`, aunque `-Xlog:library=info` sí
  registraba el resto de bibliotecas y `-Dorg.lwjgl.util.DebugLoader=true`
  estaba activo. El núcleo de LWJGL no se había cargado cuando `LibFFI` buscó
  sus nativos.
- El desensamblado de `org.lwjgl.glfw.GLFW` de
  `classes/pojav-patched-341.jar` explicó el orden: su `<clinit>` ejecuta
  `System.loadLibrary("pojavexec")` en el bytecode 32, llama a
  `nativeInitializeGLFWNativeBridge()` en el 38 y construye
  `GLFWErrorCallback.createPrint()` en el 49. Ese callback inicializa
  `GLFWErrorCallbackI` y `LibFFI`. La llamada que carga el núcleo,
  `Library.loadNative(..., "libpojavexec.so", ...)`, está en el bytecode 337,
  muy posterior.
- El núcleo `liblwjgl.so` lo carga `org.lwjgl.system.Library` en su propio
  `<clinit>` mediante `loadSystem("org.lwjgl", JNI_LIBRARY_NAME)`. Si esa
  clase no se inicializa antes de `GLFW`, `LibFFI` busca sus símbolos en las
  bibliotecas ya registradas por el classloader (solo `libpojavexec.so`, que
  no exporta `Java_org_lwjgl_system_*`) y falla.

#### Qué afectaba y qué hacía

- Afectaba a toda la pila LWJGL 3.4.x de Android (26.1 y 26.2 con GLFW 3.4.1).
  La corrección anterior quitó `org.lwjgl.librarypath` para que el núcleo se
  cargara con `System.loadLibrary` y quedara registrado en la JVM, pero no
  forzaba la inicialización de `Library` antes de que el GLFW parcheado tocara
  `LibFFI`; por eso el síntoma seguía siendo el mismo.
- La pila 3.3.3 no se veía afectada porque su GLFW no construye el callback de
  errores antes de cargar el núcleo.
- La prueba local con el JAR de Amethyst, el GLFW parcheado y un
  `liblwjgl.so` real confirmó la relación: sin inicializar `Library`, el
  primer acceso a `LibFFI` falla; inicializando `Library` primero, `LibFFI`
  enlaza y `GLFW` termina su `<clinit>`.

#### Solución final

- Se añade `agent/stepagent.jar`, un agente JVM mínimo con
  `Premain-Class: dev.novastep.stepagent.StepAgent`. En `premain` imprime el
  `java.library.path` efectivo, inicializa `org.lwjgl.system.Library` (que
  carga `libpojavexec.so` y el núcleo `liblwjgl.so` desde `natives34`) y
  fuerza `org.lwjgl.system.libffi.LibFFI` para comprobar que
  `FFI_TYPE_DOUBLE` enlaza antes de que arranque el juego.
- Si la inicialización falla, el agente imprime la causa y aborta el arranque
  con un mensaje claro (`StepAgent: LWJGL no quedó inicializado`) en lugar de
  dejar que 26.x muera más tarde dentro de `GLFW.<clinit>`.
- `StepRuntime` añade `-javaagent:<stepruntime>/agent/stepagent.jar` solo en
  la pila 3.4.x. La fuente vive en
  `stepruntime_assets/agent/src/dev/novastep/stepagent/StepAgent.java` y se
  compila con `javac --release 8`; el manifiesto está en
  `stepruntime_assets/agent/MANIFEST.MF`.
- Se subió `deployVersion` de `13` a `14` y el `MANIFEST.json` a la versión 8
  para que el dispositivo reextraiga el agente.

#### Comportamiento anterior/nuevo

- **Antes**: 26.1.2/26.2 cargaban `libpojavexec.so`, fallaban en
  `LibFFI.FFI_TYPE_DOUBLE` y no dejaban rastro de `liblwjgl.so`.
- **Ahora**: el `.jvm.log` debe mostrar `[StepAgent] java.library.path=...`,
  `[StepAgent] núcleo LWJGL=lwjgl`, `[LWJGL] Loading JNI library: lwjgl`,
  `Loaded library .../natives34/liblwjgl.so` y `[StepAgent] LibFFI enlazado`
  antes de la inicialización de GLFW. Si el núcleo no aparece, el agente
  aborta con el `java.library.path` y la excepción exacta.

#### Cómo verificar

- Lanzar 26.1.2 o 26.2 y abrir `logs/<versión>/StepRuntime.jvm.log`: las
  líneas del agente y la carga de `natives34/liblwjgl.so` deben estar antes de
  cualquier mensaje de `GLFW`.
- Si el juego sigue fallando, el error ya no debe ser
  `FFI_TYPE_DOUBLE`; el siguiente paso será diagnosticar el puente GLFW/SDL o
  el arranque del juego con el nuevo mensaje del agente.

### Corrección 62. JNA extraía la build glibc y OSHI se quedaba sin CPU/RAM

#### El bug en cuestión

- En el registro de 26.1.2 aparecía, antes del fallo de GLFW:
  `java.lang.UnsatisfiedLinkError: .../tmp/jna/jna1497118496359867436.tmp:
  dlopen failed: library "libc.so.6" not found`, lanzado desde
  `com.sun.jna.Native.loadNativeDispatchLibraryFromClasspath`.
- A continuación, OSHI fallaba en cadena (`Could not initialize class
  com.sun.jna.Native`, `oshi.jna.platform.linux.LinuxLibc`) y el juego
  imprimía `Did not JNA classes` y `Failed retrieving info for group
  processor/memory`.
- La causa es la propiedad `-Dos.name=Linux`, que Pojav y este motor fijan
  para que LWJGL y el juego se comporten como escritorio. JNA decide con
  `os.name` qué binario extraer de su JAR: al ver «Linux» saca la build
  glibc, que depende de `libc.so.6` y el enlazador de Android rechaza. La
  `libjnidispatch.so` de bionic que el motor ya despliega no se usaba porque
  JNA no la busca por sí sola.

#### Qué afectaba y qué hacía

- Afectaba a las versiones que usan JNA/OSHI (26.1.2 y posteriores) y
  ensuciaba el informe de crash con errores de CPU/RAM. El juego podía
  continuar, pero sin esos datos y con trazas engañosas.
- La precarga ELF del motor abría `natives/libjnidispatch.so`, pero JNA
  ignora las bibliotecas precargadas: vuelve a extraer la suya del JAR.

#### Solución final

- `StepRuntime` añade `-Djna.boot.library.path=<stepruntime>/natives`, la
  misma propiedad que Pojav fija en `getJavaArgs`. JNA intenta primero esa
  carpeta y carga la `libjnidispatch.so` de Android (`NEEDED libc.so`,
  `libdl.so`, `libm.so`) en lugar de extraer la de glibc.
- No se añade ninguna biblioteca nueva: el motor ya desplegaba
  `natives/libjnidispatch.so`; solo faltaba anunciarla.

#### Comportamiento anterior/nuevo

- **Antes**: el `.jvm.log` mostraba `library "libc.so.6" not found` y cadenas
  de `NoClassDefFoundError: Could not initialize class com.sun.jna.Native`.
- **Ahora**: JNA carga `natives/libjnidispatch.so` y OSHI puede leer
  CPU/RAM; esas trazas deben desaparecer del registro y del crash report.

#### Cómo verificar

- En el `.jvm.log` de 26.1.2 no debe aparecer `library "libc.so.6" not found`
  ni `Could not initialize class com.sun.jna.Native`.
- El registro del juego ya no debe imprimir `Did not JNA classes` ni
  `Failed retrieving info for group processor`/`memory`.

### Corrección 63. MobileGlues: GL de escritorio sobre el GLES del sistema

#### El bug en cuestión

- 1.21.11 ya carga `libOSMesa.so` y crea contexto, pero el crash report
  confirma el techo del renderer: `Backend API: zink (Mali-G57 MC2) GL
  version 3.2 (Compatibility Profile) Mesa 23.0.4` y
  `GLSL 3.30 is not supported. Supported versions are: 1.10, 1.20, 1.30,
  1.40, 1.50, 1.00 ES, and 3.00 ES`. Minecraft exige GLSL 3.30 y muere con
  `Failed to load required shader programs`.
- Mesa 23.0.4 es el OSMesa más nuevo que publican Pojav y Zalith; no hay un
  OSMesa público de Mesa 24/25 para Android. Zink en Mali-G57 se queda en
  GL 3.2 porque al Vulkan del dispositivo le faltan
  `fillModeNonSolid`/`shaderClipDistance`, y ningún flag de entorno convierte
  un GL 3.2 en GLSL 3.30 real.

#### Qué afectaba y qué hacía

- Bloqueaba 1.21.11 y cualquier versión 26.x que exija GLSL 3.30: GL4ES solo
  llega a GL 2.1 y Zink/Mesa 23.0.4 a GLSL 1.50 en este equipo.
- El juego seguía arrancando y creando la ventana; el fallo llegaba al
  compilar los pipelines obligatorios, así que no había forma de “seguir”
  sin un renderer que anunciara un GLSL moderno.

#### Solución final

- Se añade MobileGlues V2.0.1.1 como `natives/libmobileglues.so` (arm64,
  NDK r27d). Es un traductor de GL de escritorio a GLES 3.x con glslang y
  SPIRV-Cross; anuncia GL 4.x y GLSL 4.60 sobre el GLES del sistema.
- Nuevo perfil manual `mobileglues` en Ajustes → Gráficos. Se traduce a
  `POJAV_RENDERER=opengles3_desktopgl` (contexto con `EGL_OPENGL_API`, el
  mismo camino que usa el renderer LTW de Pojav), `POJAVEXEC_EGL=<ruta
  absoluta>/libmobileglues.so` (Android ignora `LD_LIBRARY_PATH` y no
  encontraría el asset extraído por nombre suelto), `MG_DIR_PATH=
  <files>/StepLauncher/mobileglues` y
  `-Dorg.lwjgl.opengl.libname=libmobileglues.so`. En 26.3, SDL3 recibe la
  misma biblioteca como `SDL_OPENGL_LIBRARY`/`SDL_EGL_LIBRARY`.
- El perfil automático sigue en Zink: MobileGlues se elige a mano hasta
  validarlo en el dispositivo. El binario es LGPL-2.1 y viaja sin modificar;
  el texto de licencia queda en `licenses/MobileGlues-LGPL-2.1.txt`.
- `deployVersion` sube a `15` y el `MANIFEST.json` a la versión 9 para
  extraer la biblioteca nueva.

#### Comportamiento anterior/nuevo

- **Antes**: solo GL4ES (GL 2.1) y Zink (Mesa 23.0.4 → GLSL 1.30).
- **Ahora**: MobileGlues debe anunciar GL 4.x/GLSL 4.60 sobre el GLES 3.2
  del dispositivo, suficiente para los shaders 3.30 de 1.21.11. Queda
  pendiente confirmarlo en el equipo; el registro debe mostrar su
  `GL_VERSION`/`GL_SHADING_LANGUAGE_VERSION` y no el error de GLSL.

#### Cómo verificar

- Elegir MobileGlues, lanzar 1.21.11 y abrir el crash report o el registro
  del juego: `GL_VERSION` debe mencionar MobileGlues y no debe aparecer
  `GLSL 3.30 is not supported`.
- `files/StepLauncher/mobileglues/` debe contener la configuración y
  `latest.log` de MobileGlues. La carpeta vive fuera de `stepruntime/` para
  que una actualización del motor no borre la configuración ni la caché.
- Si falla el contexto, el `.jvm.log` mostrará `dlopen
  libmobileglues.so` o `eglChooseConfig`; si el juego peta en
  `glBindTextureUnit`, es el fallo conocido de Amethyst #428 y hay que
  probar otra versión de MobileGlues.

### Corrección 64. El acceso con la cuenta de StepLauncher decía «credenciales inválidas» con la contraseña correcta

#### El bug en cuestión

- Al añadir una cuenta StepLauncher con el usuario o el email de la web y su
  contraseña, el panel respondía `Invalid credentials. Invalid username or
  password.` aunque esas mismas credenciales entraban en la web.
- En la web, el panel de la cuenta mostraba además sin rellenar el último
  inicio en el launcher, las versiones jugadas y la sesión del launcher.

#### Qué afectaba y qué hacía

- El servidor Yggdrasil validaba contra su puente interno con la API cuando
  tenía token de servicio configurado, y cualquier fallo de ese puente (el
  secreto compartido no coincide en ambos Workers) se aplanaba a
  «credenciales inválidas» sin probar el camino directo contra la base de
  cuentas, que sí aceptaba la misma contraseña.
- Actividad y presencia seguían el mismo puente: al fallar, el último
  inicio en el launcher y las versiones nunca llegaban a la cuenta.

#### Solución final

- En el Yggdrasil (sin tocar el launcher): solo un rechazo explícito de
  credenciales por parte de la API corta el acceso; cualquier otro fallo
  del puente se registra y se valida directo contra la base de cuentas.
- Actividad y presencia se escriben directo sobre la cuenta cuando el
  puente no está o no responde, con los mismos campos que escribe la API.
- Sigue haciendo falta el mismo secreto de servicio en ambos Workers para
  que el corte de sesión del launcher desde la web funcione; sin él, el
  acceso ya no queda bloqueado por eso.
- En el launcher no cambia el protocolo: sigue entrando por
  `POST /authserver/authenticate` del Yggdrasil oficial.

#### Cómo verificar

- Con el Yggdrasil redesplegado: añadir la cuenta oficial con usuario y
  con email; ambos accesos deben entrar.
- Tras entrar (y jugar una partida), la web debe mostrar el último inicio
  en el launcher, su versión y la de Minecraft jugada.

## Motor de ejecución StepRuntime (Android)

### 1. Puente nativo para lanzar Minecraft desde Android

#### Qué cambió

- Nuevo servicio `StepRuntimeService` (`internal/App/Services/stepruntime.go`) que informa a la UI de la plataforma, la versión del motor, la ruta del ejecutable y de los JAR, y de si el motor está listo para usarse.
- Nuevo punto de lanzamiento `LaunchProcessForRuntime` (`internal/Game/Process/StepRuntime.go`). En Android, si el ejecutable `stepruntime` y el manifiesto `SHA256SUMS` están desplegados en `<WorkDir>/stepruntime/`, el juego arranca a través del motor; si no, se lanza Java directamente como hasta ahora.
- El motor es un ejecutable en C (`StepRuntime/tools/stepruntime.c`) que comprueba los once JAR de LWJGL tomados de Pojav mediante SHA-256, los añade al classpath y sustituye su propio proceso por el JVM con `execv`. El PID que ve el launcher es el de Java, así que los eventos, el log en vivo y el apagado del juego se mantienen intactos.
- Se han incorporado los JAR de LWJGL 3.3.3-snapshot de Pojav en `StepRuntime/runtime/lwjgl/`, con `SHA256SUMS` y un manifiesto que registra el repositorio y el commit de origen.
- El intérprete del motor ya sabe reconstruir la orden de Java que genera el launcher: sustituye `-cp` por el classpath ampliado, añade el directorio de natives a `-Djava.library.path` y aplica un perfil gráfico de Android (`gles2`, `gles3`, `zink`, `freedreno`, `panfrost`, `virgl`) que fija `POJAV_RENDERER`, `LIBGL_ES` y el driver de Mesa, limpiando además las variables de NVIDIA y Mesa propias de escritorio.
- El modo `--dry-run` imprime la orden final y el entorno gráfico sin lanzar el juego, para poder revisar qué recibirá la JVM.
- StepRuntime emite un registro propio y legible de todo su arranque: dispositivo, Java elegido, classpath real, bibliotecas nativas, perfil gráfico, duración del arranque y resultado. Se escribe en `<WorkDir>/logs/stepruntime/`, un archivo por ejecución.
- El launcher decide de forma explícita y deja constancia en el log: en Android delega si el motor está desplegado y si no lanza Java directo; en escritorio no comprueba ni invoca el motor en ningún momento.
- El motor viaja ahora dentro del binario del launcher (`go:embed`): ejecutable ARM64 compilado con NDK, los JAR de LWJGL de Pojav, las clases GLFW parcheadas y las bibliotecas nativas de render. Al arrancar en Android se extrae todo a una carpeta privada ejecutable, fuera del almacenamiento compartido, y se reutiliza en los lanzamientos siguientes.
- El puente JNI de Pojav (`libpojavexec.so`) se compila con NDK y se incluye junto al renderer GL4ES/ANGLE/Zink. El intérprete antepone las clases parcheadas y `lwjglx` al classpath para que las versiones antiguas (1.7.10) puedan usar el stack de LWJGL 3 en Android.
- La RAM mínima del juego baja de 512 MB a **64 MB** en escritorio y Android, tanto en los valores por defecto como en el límite que aplica StepRuntime.
- El panel de registros tiene una pestaña nueva, **StepRuntime**, con un registro por ejecución del motor; las pestañas ya no llevan bordes redondeados.
- Cada ejecución de StepRuntime escribe su propio archivo `logs/stepruntime/stepruntime-YYYY-MM-DD_HH-MM-SS.log`: datos del dispositivo (OS, arquitectura, CPU, modelo y RAM), Java elegido, classpath, natives, perfil gráfico, duración del arranque y resultado. Los registros con más de siete días se borran solos y la retención de Ajustes > Almacenamiento también los tiene en cuenta.
- En escritorio no hay ningún cambio de comportamiento: el motor solo se activa cuando `runtime.GOOS == "android"`.

#### Por qué

- El motor de ejecución de Minecraft para Android vive en StepRuntime y necesita las clases y los natives de LWJGL que Pojav ya usa; sin esos JAR el juego no puede arrancar en ese entorno.
- El launcher ya tenía un único punto de creación del proceso de Java y un sistema de logs y eventos que dependen de su PID. Meter un proceso intermedio que no cediera el PID habría roto el apagado y la detección de crashes.
- Un ejecutable con contrato por argumentos evita introducir cgo en un proyecto Wails multiplataforma y permite probar el motor sin arrancar la interfaz.

#### API afectada

- `App/Services/stepruntime.go`, con `StepRuntimeService.Info()` e `IsEnabled()`.
- `Game/Process/StepRuntime.go`, con `StepRuntimePaths`, `StepRuntimeAvailable`, `LaunchProcessForRuntime` y `stepRuntimeClasspath`.
- `Game/Launcher.go`: el punto de arranque ya no llama directamente a `LaunchProcess`, sino a `LaunchProcessForRuntime` con `adv.RuntimeDir`.
- `main.go`: registro del servicio nuevo junto a los existentes.
- `StepRuntime/Makefile`: objetivo `verify-jars` y ejecutable `build/stepruntime`.

#### Comportamiento anterior/nuevo

- **Antes**: el launcher siempre creaba el proceso de Java con `exec.Command` y no había motor nativo ni JAR de LWJGL propios.
- **Ahora**: en Android, con los archivos del motor desplegados, la orden de Java pasa por StepRuntime, que verifica y añade los JAR antes de ceder el proceso al JVM. Sin esos archivos, o en escritorio, el lanzamiento es idéntico al anterior.

#### Cómo verificar

- `make` y `make verify-jars` dentro de `StepRuntime/`: compilan el motor y comprueban los once hashes.
- `./build/stepruntime probe --jars-dir runtime/lwjgl` y `./build/stepruntime verify --jars-dir runtime/lwjgl`: deben informar 11/11 JAR presentes y cero fallos.
- `go build ./...` dentro de `launcher/`: debe terminar sin errores; el servicio nuevo se registra en el arranque.
- Compilación cruzada de los paquetes tocados con `GOOS=android GOARCH=arm64`: debe terminar sin errores.
- En un dispositivo Android con el ejecutable desplegado, `IsEnabled()` debe devolver verdadero y el juego debe arrancar con el classpath ampliado. Esta última comprobación requiere dispositivo y no se ha ejecutado en este entorno.
- **Límite actual**: aún no existe el puente `Surface → ANativeWindow/EGL`, así que la JVM puede llegar a arrancar pero OpenGL no tiene una superficie donde dibujar. Es el siguiente bloque de trabajo; no se presenta esta entrega como "juego jugable".

### 2. Ventana del juego a pantalla completa y margen configurable

#### Qué cambió

- La `SurfaceView` que usa StepRuntime sigue ocupando toda la ventana, pero ahora el tamaño real se reenvía al motor cuando cambia: `MainActivity.surfaceChanged` llama a `CallbackBridge.sendUpdateWindowSize(width, height)`, el mismo camino que usa Pojav (`nativeSendScreenSize` → `internalChangeMonitorSize` → `internalWindowSizeChanged`). Sin esto el juego se quedaba con el viewport de la superficie con la que nació.
- Nuevo ajuste **Ajustes > Juego > Pantalla > Margen de la pantalla** (0–64 dp, solo Android). Se guarda en `launcher_config.json` como `minecraftConfig.gameMargin` y el frontend lo pasa a `wails.showGameSurfaceWithMargin(marginDp)` antes de lanzar.
- El margen se aplica a los cuatro lados de la `SurfaceView` antes de hacerla visible; 0 deja el juego a pantalla completa y cualquier valor mayor lo separa del borde mostrando el launcher detrás.
- El valor se sanea a 0–64 dp al cargar la config y al guardarlo.

#### Por qué

- El juego se lanzó con una superficie de 854×720 y, al pasar la app a 1600×720, siguió dibujando en 854×720: `pojavInit` lee el tamaño del `ANativeWindow` una sola vez y nadie le avisaba del cambio.
- El usuario pidió que el juego ocupe el 100 % de la pantalla y un margen configurable, equivalente al `margin` de CSS pero para la ventana del juego.

#### API afectada

- `launcher/internal/Config/v1/Config.go` (`gameMargin`) y `launcher/internal/Config/Sanitize.go` (límite 0–64).
- `launcher/frontend/src/Settings/Sections/GameSection.ts`, `SettingsModal.ts` y `SettingsBackend.ts` (grupo «Pantalla» solo en Android).
- `launcher/frontend/src/Common/NativeWails/Game.ts` (lee `gameMargin` y llama a `showGameSurfaceWithMargin`).
- `launcher/AndroidPatches/app/src/main/java/com/wails/app/MainActivity.java`, `WailsJSBridge.java` y `org/lwjgl/glfw/CallbackBridge.java`.

#### Comportamiento anterior/nuevo

- **Antes**: la superficie se quedaba con el tamaño inicial y no existía ningún margen configurable.
- **Ahora**: con margen 0 el juego ocupa toda la ventana; con 1–64 dp se dibuja dentro de un margen uniforme. Si la ventana cambia de tamaño, el motor recibe el nuevo tamaño y reconstruye el viewport.

#### Cómo verificar

- `wails3 task android:package` dentro de `launcher/` y instalar la APK.
- Jugar con el margen a 0: el menú de Minecraft debe ocupar toda la pantalla (1600×720 en el dispositivo de prueba), no un rectángulo de 854×720.
- Subir el margen a 24 dp y volver a jugar: el juego debe verse dentro del margen y el launcher alrededor.
- Cambiar el tamaño de la ventana de la app mientras el juego corre (multiventana) y comprobar que el juego se redimensiona.

### 3. Cierre del juego sin cerrar el launcher

#### Qué cambió

- La JVM de Minecraft se lanza dentro del proceso de la app (`JLI_Launch`) para compartir la `SurfaceView`. Por eso un `System.exit()` de Minecraft —al cerrar o al crashear— mataba también el launcher.
- Nuevo guardián `steplauncher.runtime.ExitGuard` (`SecurityManager` mínimo) en `StepRuntime/java/ExitGuard`, compilado con `javac --release 8` y empaquetado como `classes/exit-guard.jar` dentro de los assets del motor. Solo intercepta `checkExit`; el resto de comprobaciones de permisos se dejan pasar.
- StepRuntime lo añade en Java 9 o superior con `-Xbootclasspath/a:` y `-Djava.security.manager=steplauncher.runtime.ExitGuard`. El guardián viaja en el bootclasspath porque `System` carga el `SecurityManager` desde el cargador de arranque.
- Al terminar Minecraft, la JVM acaba de forma ordenada, el proceso del launcher sigue vivo y el frontend recibe los eventos de salida: oculta la superficie y desmonta el modo reposo para volver al menú.
- El cierre normal se sigue reconociendo por el marcador `Stopping!` que ya usa `HasCleanShutdownMarker`; una salida sin marcador se trata como crash.

#### Por qué

- El usuario cerró Minecraft y la app entera desapareció: no había ningún `Quit()` de Wails en la ruta de salida, simplemente el `System.exit` del juego terminaba el proceso compartido.
- Un proceso hijo real no era una opción: la `SurfaceView` y el contexto EGL viven en el proceso Java de la app.

#### API afectada

- `StepRuntime/java/ExitGuard` (fuente y `Makefile`) y `stepruntime_assets/classes/exit-guard.jar`.
- `Game/Process/StepRuntime.go`: argumentos `-Xbootclasspath/a:` y `-Djava.security.manager` para Java 9+.
- `Common/NativeWails/Game.ts`: los eventos de salida ocultan la superficie y desmontan el modo reposo.

#### Comportamiento anterior/nuevo

- **Antes**: cerrar Minecraft terminaba también StepLauncher.
- **Ahora**: se cierra la JVM y el launcher vuelve al menú con el historial y el log del cierre.

#### Cómo verificar

- En el host con Java 21 se comprobó que `System.exit(3)` lanza `SecurityException`, la JVM sale con código 1 y el proceso anfitrión sigue vivo.
- En dispositivo: abrir Minecraft, salir con «Salir del juego» y comprobar que la app sigue abierta y vuelve al menú; después, forzar un crash y comprobar que se registra como crash sin cerrar el launcher.

### 4. Precarga del entorno de la JVM al pulsar Jugar

#### Qué cambió

- Nuevo `WarmStepRuntimeJava` en `Game/Process`: prepara el `LD_LIBRARY_PATH` del linker, carga `libc++_shared` (dependencia de todo el binpack OpenJDK de Zalith), carga `libpojavexec` (`linker_ns_load`), precarga en orden las dependencias del JRE (`libc++_shared`, `libjli`, `libjvm`, `libverify`, `libjava`, `libnet`, `libnio`, `libawt`, `libawt_headless`, `libfreetype`, `libfontmanager`), precarga el resto de `.so` y comprueba que `JLI_Launch` se resuelve.
- `Launcher.Launch` la ejecuta en una goroutine en paralelo a la extracción de nativos y espera el resultado justo antes de crear la JVM. Si falla, se anota en el log y el lanzamiento normal vuelve a intentarlo.
- El entorno se prepara una sola vez por conjunto de rutas: `sr_environment_matches` evita repetir `linker_ns_load` y crear un namespace duplicado entre la precarga y el lanzamiento, pero vuelve a prepararlo si el usuario cambia de Java tras un intento fallido.

#### Por qué

- OpenJDK seguía fallando en el arranque y la causa estaba en el orden de carga de las bibliotecas: `libjava` necesita `libjvm`, `libnet` necesita `libjava` y `libnio` necesita `libnet`.
- Los `.so` del binpack OpenJDK de Zalith (Java 8/17/21/25) enlazan además contra `libc++_shared.so`, que vive en la carpeta `natives` del motor, no en la del JRE. Se cargaba al final: los intentos de `libjli`, `libjvm`, `libjava`, `libnet` y `libnio` fallaban con `library "libc++_shared.so" not found` y nadie los reintentaba, así que al cargar `libnio` el juego moría con `library "libnet.so" not found`. Ahora `libc++_shared.so` se carga antes que `libpojavexec` y que cualquier biblioteca del JRE.
- Con la precarga, el arranque real no paga ese I/O y los fallos del runtime aparecen antes de montar el modo reposo sobre una partida fantasma.

#### API afectada

- `Game/Process/jvm_launcher_android.go` (`WarmStepRuntimeJava`, `sr_warm_java_environment`, `sr_prepare_java_environment`, `sr_preload_cxx_runtime`, `sr_environment_matches`).
- `Game/Process/jvm_launcher_other.go` y `jvm_launcher_nocgo.go`: versión inerte para escritorio y builds sin cgo.
- `Game/Launcher.go`: precarga concurrente y espera antes de `LaunchProcessForRuntime`.

#### Comportamiento anterior/nuevo

- **Antes**: el entorno nativo del JRE se preparaba al crear la JVM, con la extracción ya terminada y la superficie montada; en OpenJDK, `libc++_shared.so` llegaba tarde y todas las `.so` del JRE fallaban en cadena.
- **Ahora**: se prepara mientras se extraen los nativos, con `libc++_shared.so` primero; al llegar el lanzamiento solo queda resolver `JLI_Launch`.

#### Cómo verificar

- `go build ./...` dentro de `launcher/` y compilación cruzada de `./internal/...` con `GOOS=android GOARCH=arm64 CGO_ENABLED=0`.
- En el log del juego debe aparecer «Precargando el entorno de la JVM en paralelo a la extracción de nativos…» y, si la precarga falla, el motivo exacto.
- Con OpenJDK 17/21/25, el log del juego ya no debe mostrar `library "libc++_shared.so" not found` ni `library "libnet.so" not found`; Minecraft debe pasar de `net.minecraft.client.main.Main`.

> Nota: la lista de orden que describe este apartado era la primera solución.
> Más adelante en esta misma versión se sustituyó por el resolvedor automático
> de dependencias ELF (apartado 8), que deduce el orden real de cada binpack y
> ya no mantiene nombres por versión de Java.

### 5. Cursor táctil continuo en los bordes

#### Qué cambió

- En modo capturado (`CallbackBridge.isGrabbing()`), `handleGameTouch` ya no recorta la posición virtual con `clamp`: acumula el delta del dedo sobre `CallbackBridge.mouseX/Y` y lo envía con `sendCursorPos`.
- En menús, donde el cursor es absoluto, se sigue enviando la posición del dedo tal cual.

#### Por qué

- Con el recorte, al llegar a un borde el cursor virtual se detenía y la cámara dejaba de girar aunque el dedo siguiera moviéndose.
- Envolver el valor al lado opuesto tampoco vale: produce un delta del ancho completo, es decir, un giro brusco de cámara. La solución es no acotar el valor y dejar que el juego consuma el delta.

#### API afectada

- `AndroidPatches/app/src/main/java/com/wails/app/MainActivity.java` (`handleGameTouch`).

#### Comportamiento anterior/nuevo

- **Antes**: al llegar al borde, la cámara se paraba hasta que el dedo volvía.
- **Ahora**: el giro continúa en la misma dirección sin saltos, con el mismo ángulo de entrada.

#### Cómo verificar

- En dispositivo, entrar en una partida, capturar el ratón, girar la cámara hasta el borde y seguir arrastrando: debe continuar girando sin detenerse ni saltar.

### 6. Modo reposo centrado y fondo negro al arrancar el juego

#### Qué cambió

- `.rest-mode` centra siempre la ficha del modo reposo: se quitan `justify-content: flex-start/end` y los paddings laterales de `.is-left` y `.is-right`, que desplazaban el contenido según el lado del margen.
- La `SurfaceView` se crea transparente y el fondo negro se pone **cuando la JVM ya arrancó** (`wails.setGameSurfaceRunning()`, llamado desde `Game.ts` al volver del lanzamiento). Durante la preparación y la extracción de nativos se sigue viendo el launcher a través del Surface; en cuanto el juego está en marcha, el fondo pasa a negro hasta el primer frame.

#### Por qué

- Con margen activo, la ficha del reposo se movía a un lado del todo y dejaba de estar centrada.
- Pintar el negro antes de tiempo dejaba la pantalla en negro durante toda la preparación, incluso si el lanzamiento fallaba. El negro solo debe tapar el hueco del margen cuando el juego ya está corriendo.

#### API afectada

- `frontend/src/RestMode/Styles/RestMode.scss` y `frontend/src/RestMode/RestMode.ts`.
- `frontend/src/Common/NativeWails/Game.ts` (`setGameSurfaceRunning` tras confirmar la partida viva).
- `AndroidPatches/app/src/main/java/com/wails/app/MainActivity.java` (`showGameSurface`, `setGameSurfaceRunning`) y `WailsJSBridge.java`.

#### Comportamiento anterior/nuevo

- **Antes**: la ficha se pegaba al lado libre del margen y detrás del juego asomaba el launcher.
- **Ahora**: la ficha queda centrada con cualquier margen y el hueco alrededor del juego es negro solo cuando la JVM ya arrancó.

#### Cómo verificar

- `bun run build` dentro de `launcher/frontend`.
- En dispositivo: jugar con margen a la izquierda, a la derecha y simétrico; durante la preparación debe verse el launcher y, al arrancar la JVM, el margen debe quedar negro.

### 7. Pantalla completa forzada en Android

#### Qué cambió

- `Launcher.buildGameArgs` añade `--fullscreen` en Android aunque la configuración del launcher ya lo resolviera por su cuenta. El argumento se suma a los de la versión, así que no depende de `advanced.fullscreen`.

#### Por qué

- En Android la ventana es siempre la pantalla del dispositivo: Minecraft debe arrancar a pantalla completa aunque la opción de escritorio esté desactivada o la versión no la incluya en su JSON.

#### API afectada

- `Game/Launcher.go` (`buildGameArgs`).
- `Game/Launch/Args.go` (`BuildGameArgs`, que ya añadía `--fullscreen` cuando se le pedía).

#### Comportamiento anterior/nuevo

- **Antes**: el juego solo recibía `--fullscreen` si el ajuste de pantalla completa estaba activo.
- **Ahora**: en Android lo recibe siempre.

#### Cómo verificar

- Lanzar cualquier versión en Android con el ajuste de pantalla completa desactivado y comprobar en el log del juego que la línea de argumentos incluye `--fullscreen`.

### 8. Precarga automática por dependencias ELF (adiós a la lista fija)

#### Qué cambió

- La precarga del entorno nativo del JRE ya no usa una lista manual de
  bibliotecas ordenadas por versión de Java. Ahora cada `.so` se lee como
  ELF64: `sr_elf_dependencies` mapea el archivo en memoria y extrae su
  `DT_SONAME` y sus `DT_NEEDED`, y `sr_load_elf` lo carga en orden topológico
  (primero las dependencias, después quien las usa) con reintentos para los
  grupos con ciclos o dependencias que aparecen tarde.
- `sr_collect_libs` recoge todos los `.so` de las carpetas recibidas y
  `sr_preload_auto` orquesta la carga. `libc++_shared.so` sigue precargándose
  antes que todo porque es una dependencia externa del binpack OpenJDK de
  Zalith y vive en `natives`, no en la carpeta del JRE.
- `jreLibraryDirs` recorre el JRE con `filepath.WalkDir` y devuelve todas las
  carpetas que contienen `.so` (incluidas las anidadas como `lib/aarch64/` o
  `lib/server/`), en lugar de una lista fija de rutas.

#### Por qué

- La lista fija se quedaba corta en cuanto cambiaba el binpack: OpenJDK 8, 17,
  21 y 25 no solo cambian de versión, sino de ruta y de conjunto de `.so`
  (`lib/aarch64/…` en el 8, `lib/` y `lib/server/` en el 25).
- El orden real lo dictan los `DT_NEEDED` del propio binario. Deducirlo evita
  mantener tablas por versión de Java y evita el fallo en cadena
  `library "libnet.so" not found` cuando una dependencia se carga tarde.

#### API afectada

- `Game/Process/jvm_launcher_android.go` (`sr_collect_libs`,
  `sr_elf_dependencies`, `sr_load_elf`, `sr_preload_auto`, `sr_vaddr_to_file`,
  `sr_find_provider`, `sr_same_library`).
- `Game/Process/StepRuntime.go` (`jreLibraryDirs`).

#### Comportamiento anterior/nuevo

- **Antes**: una tabla manual de nombres por versión de Java decidía qué se
  cargaba y en qué orden; cualquier `.so` no listado se quedaba para el final.
- **Ahora**: el motor descubre las bibliotecas y deduce el orden de sus
  dependencias reales; no hay ninguna lista por versión de Java.

#### Cómo verificar

- Compilación cruzada del paquete con
  `GOOS=android GOARCH=arm64 CGO_ENABLED=1 CC=<ndk>/aarch64-linux-android21-clang go build ./internal/Game/Process/`.
- En el registro del motor, `precarga automática: N/N bibliotecas cargadas`
  debe llegar a N/N para el JRE elegido, sin avisos de `libX.so not found`.
- Nota de mantenimiento: los banners `/* … */` dentro del bloque cgo cierran
  el comentario externo de Go y rompen la compilación Android (`invalid
  character U+0023 '#'`). Los banners internos deben usar `//`.

### 9. Minecraft 26.3 abre la ventana con SDL3

#### Qué cambió

- El motor detecta `lwjgl-sdl` en el classpath y lo deja constar en la sesión como
  una decisión de ventana, no como una limitación.
- `libSDL3.so`/`libSDL2.so` y el puente `org.libsdl.app` viajan dentro del motor;
  `MainActivity` los inicializa antes de crear la JVM y `CallbackBridge`
  reenvía entrada y tamaño a SDL.

#### Por qué

- 26.1 y 26.2 usan LWJGL 3.4.1 + GLFW parcheado; 26.3 sustituye GLFW por SDL3.
  Sin la biblioteca y el `SurfaceView` de SDL el juego no tiene ventana donde
  dibujar y muere antes de cualquier excepción de Java.

#### Comportamiento anterior/nuevo

- **Antes**: el registro avisaba de que el motor «todavía no abre ventanas SDL3».
- **Ahora**: el puente SDL3 está integrado y el perfil GL elegido se pasa a SDL
  con `SDL_OPENGL_LIBRARY`/`SDL_EGL_LIBRARY`.

#### Cómo verificar

- Lanzar 26.3 y abrir el registro StepRuntime: debe decir que la ventana se
  abre con SDL3, y la partida debe llegar al menú.

#### Limitación conocida

- Los `.so` de SDL vienen de un AAR compilado con NDK r27 y alineación de
  4 KB: en dispositivos con páginas de 16 KB hace falta reconstruirlos con
  NDK r28+ (o el modo de compatibilidad del sistema), igual que el resto de
  natives heredados.

### Corrección 64. La cuenta web no veía la actividad del launcher

#### El bug en cuestión

- Al iniciar sesión desde el launcher, el panel web de la cuenta mostraba
  siempre `—` en última sesión, último inicio en el launcher, última versión
  de Minecraft jugada y última versión del launcher, y la sesión del
  launcher como desconectada.
- La cadena estaba rota en tres eslabones: nadie llamaba nunca a
  `SetMCVersion` (la versión de Minecraft no viajaba), la ruta `validate`
  (la que corre al lanzar con la sesión aún vigente) no reportaba actividad
  ni presencia, y en producción faltaba el secreto compartido del puente
  entre Yggdrasil y la API, que dejaba todo el reporte apagado en silencio.

#### Qué afectaba y qué hacía

- Afectaba a la cuenta oficial: el juego arrancaba bien (todo caía al
  acceso directo a Supabase), pero la actividad de la cuenta quedaba vacía
  en la web aunque se jugara a diario.

#### Solución final

- El motor de lanzamiento fija la versión de la instancia
  (`fillAccountCredentials` y `LaunchInstance`) y el gestor de cuentas la
  aplica al cliente de auth; `validate` manda ahora las versiones igual que
  `authenticate`/`refresh`.
- Lado servidor: `validate` reporta actividad y presencia (y distingue
  "sesión cerrada desde la web" de "nunca reportada"), la API responde la
  presencia con su estado `known`, y `lastSessionAt` de la cuenta es la
  fecha más reciente entre el último inicio de sesión y el último login web.
- El secreto compartido del puente quedó configurado en ambos Workers.

#### Comportamiento anterior/nuevo

- **Antes**: panel web en `—` y "desconectada" siempre.
- **Ahora**: al autenticar, validar o refrescar desde el launcher, la cuenta
  guarda último inicio, versión del launcher, última versión de Minecraft
  jugada y presencia en línea.

#### Cómo verificar

- Iniciar sesión en el launcher y lanzar una partida: en la web, la sección
  Sesión debe mostrar el último inicio en el launcher (fecha de hoy), la
  versión del launcher y la de Minecraft jugada, y "En línea ahora mismo"
  mientras la sesión siga viva.
- Cerrar la sesión del launcher desde la web: el siguiente `validate` debe
  cortar la sesión y pedir login de nuevo.

## Notas para el usuario

- El navegador de Mods ya carga resultados reales de Modrinth y permite elegir
  cuántos ver por página (hasta 100). El detalle de cada mod muestra la ficha,
  la galería, el historial y las versiones reales. Instalar desde esta pantalla
  sigue pendiente: "Instalar" avisa con "Próximamente" y "Descargar" abre el
  archivo de Modrinth en el navegador, no lo instala en el juego.
- El botón Mods deja de estar oculto de fábrica: si tenías una configuración
  antigua que lo escondió, lo verás ahora en la barra lateral.
- Sin internet el botón Mods se apaga con el aviso de sin conexión; si el
  navegador ya estaba abierto, muestra el error de conexión con "Reintentar".
  El resto del launcher sigue funcionando con normalidad.
- El actualizador no demanda versión mínima nueva para abrir el panel: el
  panel funciona desde que aquí se introduzca.
- Minecraft 1.21.11 ya carga `libOSMesa.so` y crea el contexto, pero en el
  dispositivo probado Zink/Mesa 23.0.4 solo anuncia GL 3.2 y GLSL 1.30, y el
  juego exige GLSL 3.30 para sus shaders. El fallo cambia a
  `Failed to load required shader programs`; ya no es el `dlopen` de
  `libOSMesa.so`. Se añadió MobileGlues como renderer manual para cubrir ese
  hueco; queda pendiente validarlo en el equipo. VirGL no sirve como atajo:
  su techo es GLSL 3.10 y necesita un servidor local.

## Documentación y repositorio

### 1. Se eliminó `resources/` y el README se puso al día

#### Qué cambió

- Eliminada la carpeta `launcher/resources/` (20 capturas PNG, 7,8 MB). Ningún
  código del launcher las usaba: solo se referenciaban desde `launcher/README.md`.
- `launcher/README.md` actualizado a la actualidad: fuera la imagen destacada y
  la sección de galería (apuntaban a `resources/`), estadísticas SCC regeneradas
  (diciembre de 2026), SDK de Android corregido a `minSdk 21` · `targetSdk 35` ·
  `compileSdk 36`, árbol con `AndroidPatches/` y el dominio `RestMode`, bullet del
  panel de mods y tareas `android:package`/`android:package:fat` en Desarrollo.
- Comentario de `launcher/.gitignore` sin la mención a `resources/`.

#### Por qué

- Las capturas ocupaban 7,8 MB en el repositorio y ya no se muestran en ningún
  sitio una vez retirada la galería; el README además arrastraba datos viejos
  (`compileSdk 35`, estadísticas de noviembre, `resources/` en el árbol) que no
  coincidían con el proyecto actual.

#### API afectada

- Ninguna. Sin cambios de código Go/Vue, bindings, configuración ni
  comportamiento de la app.

#### Comportamiento anterior/nuevo

- Anterior: `resources/` existía con 20 PNG usados solo por el README; el README
  declaraba `compileSdk 35` y mostraba cifras SCC de noviembre de 2026
  (221.462 líneas de código).
- Nuevo: la carpeta no existe; el README ya no tiene imagen destacada ni galería,
  declara `minSdk 21`, `targetSdk 35` y `compileSdk 36`, y las estadísticas SCC
  son de diciembre de 2026 (264.434 líneas de código).

#### Cómo verificar

- `launcher/resources/` no existe y `grep -n "resources/" launcher/README.md`
  no devuelve resultados.
- Abrir el README: sin imagen destacada ni galería, con las cifras SCC nuevas y
  el árbol sin `resources/`.
- `go build ./...` en `launcher/` y `bun run build` en `launcher/frontend/` en
  verde (sin cambios de código).
- `node News/Templates/Verify-News.js` desde `launcher/`: sin errores.
