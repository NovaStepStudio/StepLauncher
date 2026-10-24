# StepLauncher 2.6.0 — Centro de noticias, buscadores, cuentas y skins

## Resumen

La 2.6.0 es la versión más grande hasta la fecha y la que deja el launcher más cerca de
estar terminado.

Reescribe el **centro de noticias** con un único changelog en Markdown por versión, abre
el **buscador global** con `Ctrl+K`, añade el buscador de Ajustes con controles
accionables y un dominio de **atajos de teclado** configurables. El **menú** deja de ser
una lista y pasa a ser docks flotantes, y toda la interfaz se apoya en una **librería de
componentes** propia con su sistema de diseño.

El panel de **descargas** deja de ser un boceto y se convierte en una instalación de
verdad: descarga con el backend en Go, cola de varias versiones, modloaders compatibles,
verificación por hash y pantalla de terminado. Al lado llegan la **pantalla de
bienvenida** del primer arranque, la **desofuscación del cliente**, el **informe de
crash** con la causa real, el **panel de registros** del juego y el **gestor de
tipografías** rediseñado.

Debajo hay **70 cambios y 6 correcciones** verificadas. Este documento es el changelog
completo de la versión: cada cambio con su detalle técnico y cada corrección con su
causa raíz.

## Contenido de esta versión

- [Primeros pasos: la pantalla de bienvenida](#primeros-pasos-la-pantalla-de-bienvenida)
- [Centro de noticias y visor de notas](#centro-de-noticias-y-visor-de-notas)
- [Buscadores y atajos de teclado](#buscadores-y-atajos-de-teclado)
- [Descargas e instalación de Minecraft](#descargas-e-instalacion-de-minecraft)
- [Juego, instancias y modloaders](#juego-instancias-y-modloaders)
- [Ajustes, juego y análisis de caídas](#ajustes-juego-y-analisis-de-caidas)
- [Registros del launcher y del juego](#registros-del-launcher-y-del-juego)
- [Desofuscación del cliente](#desofuscacion-del-cliente)
- [Tipografías, desenfoque y velo del fondo](#tipografias-desenfoque-y-velo-del-fondo)
- [Librería de interfaz y sistema de diseño](#libreria-de-interfaz-y-sistema-de-diseno)
- [Menú, docks y movimiento](#menu-docks-y-movimiento)
- [Personalización y apariencia](#personalizacion-y-apariencia)
- [Notificaciones, presencia y avisos](#notificaciones-presencia-y-avisos)
- [Infraestructura, backend y configuración](#infraestructura-backend-y-configuracion)

## Primeros pasos: la pantalla de bienvenida

### 63. Pantalla de bienvenida del primer arranque (7 pasos guiados)

#### Qué cambió

Nuevo dominio `frontend/src/Welcome/` (vista + lógica + tipos + paletas + barrel +
`Styles/`) que se monta **encima del menú real** la primera vez que se abre el launcher.
Usa el `firstLaunch` que el backend ya guardaba en `launcher_config.json`; al terminar
marca ese flag como cerrado, así que no vuelve a salir.

El recorrido tiene siete pasos, cada uno en su propio componente del dominio
(`Welcome/Components/Step*/`, trío `.vue` + `.ts` + `Styles/*.scss`):

1. **Bienvenida** (`StepWelcome`) — presentación y aviso de que es opcional.
2. **Introducción rápida** (`StepIntro`) — cuatro tarjetas: versiones y
   modloaders, instancias, personalización y cuentas.
3. **Personalización** (`StepPersonalize`) — seis paletas predefinidas, color de
   acento libre, movimiento y efectos (animaciones, ola, sombras, velocidad) y el
   editor de botones de la interfaz.
4. **Configuración del launcher** (`StepConfigure`) — cuatro bloques:
   Comportamiento, Minecraft (memoria, Java, verificación, compatibilidad),
   Almacenamiento y Cosas básicas.
5. **Crear una cuenta** (`StepAccount`) — Oficial (recomendada, con acceso al
   alta de `https://steplauncher.pages.dev/auth`), Sin conexión y Servidor
   personalizado.
6. **Casi listos** (`StepAlmost`) — dos extras opcionales: bajar una versión de
   Minecraft y poner una pista de música de fondo.
7. **Terminado** (`StepDone`) — despedida, resumen de lo configurado y botón
   que entrega el launcher.

Comunes al dominio: `StepHead` (cabecera de cada paso) y `WelcomeSteps` (el grafo de
puntos numerados de la cabecera, con el alcance de pasos visitados).

Fuera del dominio:

- `App.ts` / `App.vue`: al terminar el bootstrap consulta `getFirstLaunch()` y, si
  es el primer arranque, monta `Welcome` sobre el menú (bajo demanda).
- `Common/NativeWails/System.ts`: nuevos *forwarders* `getFirstLaunch()` y
  `setFirstLaunchDone()`.
- `Common/Composables/Appearance.ts` y `Settings/Sections/AppearanceSection.ts`:
  nuevo color plano `surface` (ver [la corrección 1](#1-las-paletas-se-veian-feas-fuera-de-la-bienvenida)).
- `Common/Components/Ui/UiSelect/*`: el desplegable se recoloca al hacer scroll
  en vez de cerrarse (ver [la corrección 3](#3-el-desplegable-uiselect-se-cerraba-al-hacer-scroll)).
- `AnimatedIcons.d.ts`: declaraciones de los iconos nuevos que usa la pantalla.
- `Accounts/Index.ts`: comentario del barrel (ver "API afectada").

#### Por qué

El launcher se abría sin ninguna guía: el usuario caía en el menú sin saber qué
configurar para la primera partida y tenía que descubrir Ajustes y Cuentas por su
cuenta. El recorrido resuelve eso sin salirse del sitio donde ya vive la configuración
real.

El requisito de diseño que manda en toda la pantalla es que **el panel sea translúcido y
no haya ninguna maqueta**: el velo y la superficie dejan ver el launcher de verdad
detrás, y el panel se ancla a la derecha dejando libre el rail lateral, la tarjeta de
cuenta y la barra de lanzamiento (ver [el cambio 68](#68-la-pantalla-de-bienvenida-va-centrada-en-la-ventana): el panel pasó a ir centrado en la
ventana). Por eso el paso de Personalización escribe directamente en la tienda de
Apariencia y en el layout del menú: **lo que hay detrás ES la vista previa**, y una
maqueta aparte se desincronizaría al instante.

#### API afectada

- **Bindings nuevos: ninguno.** `GetFirstLaunch` y `SetFirstLaunchDone` ya
  existían en `internal/App/Services/systemservice` y en `Config.firstLaunch`;
  solo se añadieron sus *forwarders* en `Common/NativeWails/System.ts` (todo el
  acceso a Wails sigue en ese dominio).
- **`appearance.plain.surface` (clave nueva)**: se añade `surface` a los colores
  planos de la apariencia (defecto `#131315`, el que ya usaban los tokens). Es
  un campo más del mismo mapa `plain`, así que una config vieja que no lo traiga
  cae en el defecto y no cambia de aspecto. Habilita además el selector
  "Superficie principal" en Ajustes > Apariencia > Estilos.
- **`Accounts/Index.ts`**: documentado con comentario que **`AccountForm` NO se
  reexporta** por el barrel. Al hacerlo, `AccountsPanel.vue` entraba en el chunk
  inicial desde `Welcome` y Vite avisaba `INEFFECTIVE_DYNAMIC_IMPORT`, anulando
  el `defineAsyncComponent` que el menú usa para los paneles pesados. La pantalla
  importa el componente por su ruta directa
  (`@/Accounts/Components/AccountForm/AccountForm.vue`).
- **`Welcome` pasa a lazy**: `App.vue` lo carga con `defineAsyncComponent` (como
  los paneles pesados del menú). Además de no descargarse en cada arranque,
  evita que las secciones de Ajustes (que el paso 4 lee para heredar sus valores
  de fábrica) entren en el chunk inicial.

#### Correcciones tras la primera implementación

Las tres se detectaron probando la pantalla en el navegador y son la causa de los avisos
recibidos:

##### 1. Las paletas se veían feas fuera de la bienvenida

**Síntoma**: en la bienvenida todo se veía bien, pero al abrir Ajustes (o Instancias,
Noticias, Capturas) las superficies quedaban de gris neutro dentro de un tema de color y
los grupos se fundían con el panel.

**Causa raíz**: eran dos cosas a la vez.

1. `--sl-panel-bg` — usado en 28 sitios: News, Instancias, Capturas, widgets, la
   tarjeta de cuenta y los badges — se deriva de `--color-surface`, y
   `--color-surface` **no existía en las paletas**: se quedaba en el gris neutro de
   fábrica mientras todo lo demás sí tomaba el tinte.
2. Las paletas fijaban `sidebar`/`modal`/`dock` al mismo valor que `surface2`, así
   que el panel del modal y los grupos de dentro compartían color y desaparecía
   el relieve.

**Arreglo**: se añade `surface` a los colores planos de la apariencia (con su selector
propio en Ajustes) y las paletas se reescriben con la escalera `background < surface <
surface2 < surface3 < border < borderStrong`, dejando `sidebar`/`modal`/`dock` en la
capa base `surface`. Los valores salen de esa regla, no a ojo, y quedan documentados en
`Welcome/Palettes.ts`.

##### 2. El paso 4 salía con todo apagado

**Síntoma**: el paso de Configuración enseñaba los interruptores apagados y los
desplegables vacíos, en vez de los valores de fábrica.

**Causa raíz**: `loadBackendSettings()` trae **solo lo guardado** en
`launcher_config.json`. Sin backend (o con una config incompleta) llega vacío y se leía
tal cual, sin aplicar los valores por defecto.

**Arreglo**: el paso siembra primero los `default` de las secciones de Ajustes (leídos
de `Sections/`, sin duplicar nada) y encima aplica el snapshot; lo guardado gana. Es el
mismo orden que `resetAll()` + `applyBackendSnapshot()` del panel de Ajustes, así que
los dos sitios enseñan lo mismo. Las noticias salen además de `isNewsVisible()` (estado
compartido, no del snapshot).

##### 3. El desplegable (UiSelect) se cerraba al hacer scroll

**Síntoma**: en cualquier panel con scroll, al desplazarse el `UiSelect` se quedaba
pegado al sitio viejo y se salía del panel.

**Causa raíz**: `window.addEventListener('scroll', onViewport, true)` estaba en fase de
captura, así que **atrapaba el scroll de cualquier contenedor** (el `.welcome-body`, el
`.settings-content`, el propio cuerpo) y cerraba la lista. Además la lista se
posicionaba una sola vez al abrir, de modo que aunque no se cerrara se quedaba clavada
en el sitio viejo.

**Arreglo**: el scroll ahora **recoloca** la lista (vuelve a medir para que siga pegada
a su botón) en vez de cerrarla; solo se cierra si el botón sale de la ventana. El alto
máximo se calcula con el hueco real, la lista lleva `overscroll-behavior: contain` para
que su scroll propio no se propague, y se ignora el evento de scroll que viene de ella
misma.

#### Comportamiento anterior/nuevo

- **Antes**: al abrir el launcher por primera vez se iba directo al menú; no había
  ninguna pantalla intermedia ni aviso de que la config estaba sin tocar.
- **Ahora**: tras el arranque (con la app ya pintada, para que ninguna entrada quede
  detrás del panel de arranque) aparece la bienvenida encima del menú. Se salta
  con "Omitir" o con `Escape`, y al terminar llama a `SetFirstLaunchDone()`: el
  recorrido no vuelve a salir.

##### Reglas de comportamiento del recorrido

- **Autoguardado al toque**: interruptores, selectores y paletas persisten al
  confirmar; el deslizador de velocidad y el color de acento previsualizan en vivo y
  guardan al soltar/cerrar. Sin temporizadores de guardado diferido.
- **Alcance de pasos**: el grafo superior solo deja saltar a los pasos ya visitados;
  hacia delante se avanza con "Continuar", para no saltarse contenido.
- **Escape y "Omitir"** cierran la pantalla igual: el usuario nunca queda atrapado.
  Lo que esté abierto encima (desplegables, selector de color) se cierra antes por
  la pila global de Escape.
- **Sin backend no hay trampa**: si el binding falta o falla, se asume que no es el
  primer arranque y el launcher arranca normal.
- **Reutilización en vez de duplicar**: el alta de cuentas usa el `AccountForm` del
  panel de Cuentas y el editor de botones usa el `UiMenuOrder` de la librería Ui.
  No se escribió ningún formulario ni editor nuevo.

#### Cómo verificar

- `bun run build` en `launcher/frontend` (type-check + Vite) — pasa, sin avisos de
  `INEFFECTIVE_DYNAMIC_IMPORT`, con `AccountsPanel` manteniendo su chunk y el chunk
  inicial en ~58 kB (el dominio Welcome, sus 7 pasos y las secciones de Ajustes que
  este lee salen en chunks aparte por el `defineAsyncComponent`).
- `go build ./...` en `launcher` — pasa.
- Recorrido completo en el navegador de desarrollo (`vite`, simulando la ventana real
  del launcher, 1024x600): los siete pasos pintan y navegan; elegir una paleta
  repinta el launcher de detrás al instante y **los grupos de Ajustes se distinguen
  del panel** (antes se fundían); ocultar "Noticias" en el editor de botones la
  quita de la barra real; el paso 4 enseña los valores de fábrica (interruptores de
  actualizaciones/bandeja/ocultar/verificar/avisos encendidos, Java en "Oficial de
  Mojang"); el desplegable de Java **sigue abierto al hacer scroll** del panel y se
  recoloca; las tres clases de cuenta conmutan el formulario; el resumen final
  refleja el estado real (paleta activa, cuenta, versiones) y el botón de despedida
  cierra la pantalla entregando el menú.

### 68. La pantalla de bienvenida va centrada en la ventana

#### Qué cambió

El panel de la bienvenida ya no está **pegado a la derecha**: ahora va **centrado en la
ventana, en horizontal y en vertical**, como un diálogo.

Antes, el overlay (`.welcome`) usaba `justify-content: flex-end` con un relleno de
`1.5rem 1.5rem 6rem` (el hueco de abajo reservaba la barra de lanzamiento) y el panel
(`.welcome-panel`) tenía `height: 100%` y `width: min(38rem, 52vw)`: un bloque pegado al
borde derecho, con la altura completa de la ventana.

Ahora:

- `.welcome` es un contenedor flex con `align-items: center` y
  `justify-content: center`, y el relleno pasa a ser simétrico (`1.5rem`).
- `.welcome-panel` deja de estar estirado a toda la altura: `height: 100%` pasa a
  `max-height: 100%` y el ancho a `min(38rem, 100%)`. El panel toma **la altura
  que pide su contenido** y, si el paso no cabe en la ventana, el cuerpo
  (`.welcome-body`) hace scroll como antes.
- En ventanas estrechas (menos de 56rem) el relleno baja a `1rem` por los cuatro
  lados (antes dejaban 5rem abajo) y el panel sigue a lo ancho completo.

El resto de la pantalla no se toca: el velo sigue siendo plano y translúcido, el panel
sigue dejando ver el launcher de verdad detrás (la vista previa en directo del paso de
Personalización) y el recorrido, los pasos y los botones quedan igual.

#### Por qué

El panel pegado al borde derecho se leía como un "cartón lateral" del menú, no como una
pantalla de bienvenida: el usuario entraba en el recorrido con la atención repartida
entre el panel y el launcher de detrás, y el paso de Personalización (que supone
reordenar botones mirando el menú) quedaba con el diálogo arrinconado en un borde.
Centrándolo, el diálogo manda en el centro de la ventana y el launcher sigue viéndose
alrededor como fondo.

#### El fundido de salida (arreglado de paso)

El selector de la salida estaba mal: `.welcome.is-leaving &` pedía la clase `is-leaving`
en el overlay, pero la lógica la pone en el **panel**. La regla nunca casaba, así que al
terminar la pantalla **esperaba los 320 ms del temporizador sin hacer nada** (los
botones ya deshabilitados) y **desaparecía de golpe**. Ahora el selector es
`&.is-leaving` (mismo patrón que `.bootstrap.is-leaving`), así que el panel se desvanece
en los 220 ms que dura `--ui-duration-normal` y el fundido acaba antes de que la lógica
lo desmonte. Con las animaciones apagadas (`[data-anim="off"]`) la transición se anula y
la salida es directa, como corresponde.

#### Comportamiento anterior/nuevo

- **Antes**: el panel aparecía pegado a la derecha, estirado de arriba abajo, con
  el hueco inferior reservado para la barra de lanzamiento.
- **Ahora**: el panel aparece centrado en la ventana, con la altura de su
  contenido (scroll en el cuerpo si el paso no cabe) y el launcher de detrás
  viéndose alrededor.

#### Cómo verificar

- `bun run type-check` y `bun run build-only` en `launcher/frontend` — pasan.
- En el navegador de desarrollo (ventana 1024x600): el panel sale **centrado en
  los dos ejes**, con el launcher detrás visible a los lados; en el paso de
  Personalización (el más alto) el cuerpo hace scroll y la cabecera y el pie
  siguen visibles; al cerrar con "Omitir" o con el botón de despedida, el panel
  **se desvanece** en vez de desaparecer de golpe.

## Centro de noticias y visor de notas

### 30. Dominio Widgets + noticias de Mojang con cache e imágenes locales

#### Qué cambió

##### 1. Nuevo dominio Widgets con tarjeta de noticia especial

Archivos: `frontend/src/Widgets/Types.ts`, `frontend/src/Widgets/Index.ts`,
`frontend/src/Widgets/Components/SpecialNewsCard/SpecialNewsCard.vue`,
`SpecialNewsCard.ts`, `Styles/SpecialNewsCard.scss`. Nuevo dominio `Widgets/` con su
barrel `Index.ts` (exporta todos los widgets). El primer widget es `SpecialNewsCard`:
tarjeta de Noticia Especial de Minecraft que muestra la primera noticia del feed oficial
(`https://launchercontent.mojang.com/v2/news.json`) con imagen, categoría, fecha,
resumen y enlace "Leer más". Sigue el trío obligatorio (`.vue` solo cablea, lógica en
`.ts`, estilos en `.scss` plano sin gradientes) y trae estados de carga, vacío, error
con reintento y botón de actualizar. No se monta aún en el menú: queda exportado para
enchufarlo donde decida el owner (`import { SpecialNewsCard } from
&#x27;@/Widgets/Index&#x27;`).

##### 2. Backend News rehecho: MojangNews + parches de Java con cache y caducidad

Archivos: eliminado `internal/System/News/News.go` (noticias propias de Supabase);
creados `internal/System/News/Cache.go`, `MojangNews.go`, `MinecraftJavaPatch.go`. Los
dos feeds (`v2/news.json` y `v2/javaPatchNotes.json`) se descargan y guardan en
`${WorkDir}/cache/mojang` (`mojang_news.json`, `java_patch_notes.json`), cada uno
envuelto con `fetchedAt`/`expiresAt` (TTL 6 h). Las 10 primeras imágenes de cada feed se
bajan a `cache/mojang/images/` (nombre estable por hash + extensión real) y se
referencian en el JSON (`localPlayImage`/`localNewsImage`/`localImage` con ruta relativa
al WorkDir). Sin `force` se sirve cache válida; con `force` (o caducada) se re-descarga;
si la red falla, se sirve la cache caducada antes que romper la UI. Sin bloqueos del
hilo principal: el mutex solo protege el callback de eventos, las descargas se
serializan con otro mutex y los refrescos emiten eventos (`mojang_news`,
`java_patch_notes`, `mojang_refresh`).

##### 3. Nuevos bindings (App + SystemService) y puente NativeWails

Archivos: `internal/App/App.go` (`GetMojangNews`, `GetFeaturedMojangNews`,
`GetJavaPatchNotes`, `RefreshMojangCache`, `MojangCacheStatus`, `ClearMojangCache`),
`internal/App/Services/system.go` (mismos bindings, eliminados
`NewsRefreshIndex`/`NewsLoadRelease`/`NewsLoadChangelog`/`NewsLoadMarkdown`),
`frontend/src/Common/NativeWails/Mojang.ts` (+ reexport en `Index.ts`). El widget
intenta primero el backend (`GetFeaturedMojangNews`) y, si no hay backend o los bindings
aún no estén regenerados, hace fetch directo al feed oficial. El forwarder llama los
bindings por nombre con comprobación en tiempo de ejecución para no romper el type-check
con bindings antiguos.

##### 4. Widget montado en el menú y conectado a Wails (solo el widget)

Archivos: `frontend/src/MainMenu/MainMenu.vue`,
`frontend/src/MainMenu/Styles/MainMenu.scss`,
`frontend/src/Common/NativeWails/Mojang.ts`, `MojangBindings.d.ts`,
`frontend/src/Widgets/Components/SpecialNewsCard/SpecialNewsCard.ts`, bindings
regenerados (`frontend/bindings/...`, ahora `.js`). La tarjeta se monta en el menú
principal (isla propia `.widgets-island` arriba a la derecha, entra con
`data-menu-enter` como el resto). Conexión frontend→Wails solo para el widget y siempre
vía `NativeWails/` (el widget importa desde `@/Common/NativeWails/Index`, nunca
`@wailsjs` directo): `getFeaturedMojangNews` llama al binding `GetFeaturedMojangNews` y
`readMojangImageAsDataUrl` lee la imagen local con el binding existente `ReadLocalFile`
(la local manda sobre la remota). Sin backend (navegador) hay repliegue a fetch directo.
Se regeneraron los bindings con `wails3 generate bindings` (los nuevos métodos Mojang ya
existen en `systemservice.js`); como ahora son `.js` sin tipos, `MojangBindings.d.ts`
declara solo las funciones que usa el widget. El resto de `NativeWails/` sigue
desactivado.

##### 5. Restilo de la tarjeta al estilo "latest news" de la referencia

Archivos: `frontend/src/Widgets/Components/SpecialNewsCard/SpecialNewsCard.vue`,
`Styles/SpecialNewsCard.scss` (la lógica `.ts` no cambia). La tarjeta pasa a tarjeta
alta y redondeada como la referencia: imagen a sangre que se funde con el panel (máscara
de imagen, no fondo en gradiente: las superficies siguen planas), chip de categoría
sobre la imagen, fecha pequeña, titular en mayúsculas con la tipografía display,
extracto recortado a 5 líneas y pie centrado con enlace "Leer más" (flecha en círculo
con `ChevronRight`, icono ya declarado: no se tocó `AnimatedIcons.d.ts`) + botón de
actualizar. Adaptada al tema oscuro del launcher (fondo `var(--sl-panel-bg)`, texto y
tenue del sistema) en vez del crema de la referencia. Se eliminó la cabecera "Noticia
especial".

#### Por qué

El centro de noticias propio (Supabase) no cubría contenido oficial de Minecraft, y el
widget necesitaba una fuente viva. Mojang expone los dos feeds sin autenticación;
cachearlos con caducidad e imágenes locales evita pegar a la red en cada arranque y deja
la tarjeta funcionando sin conexión.

#### API afectada

Eliminados los bindings viejos `NewsRefreshIndex`, `NewsLoadRelease`,
`NewsLoadChangelog`, `NewsLoadMarkdown` (nadie más los usaba fuera de
`App`/`SystemService`). Nuevos: `GetMojangNews(force)`, `GetFeaturedMojangNews(force)`,
`GetJavaPatchNotes(force)`, `RefreshMojangCache(force)`, `MojangCacheStatus()`,
`ClearMojangCache()`. Eventos nuevos: `mojang_news`, `java_patch_notes`,
`mojang_refresh`. Frontend: `getFeaturedMojangNews`, `getMojangNews`,
`getJavaPatchNotes`, `refreshMojangCache` desde `@/Common/NativeWails/Index`.

#### Comportamiento anterior/nuevo

Antes: noticias del bucket propio de Supabase sin cache de imágenes de Mojang ni widget.
Ahora: `cache/mojang/` guarda ambos JSON con caducidad de 6 h + `images/` con las 10
primeras imágenes referenciadas; el widget pinta la primera noticia (backend si hay,
fetch directo si no).

#### Cómo verificar

`go build ./...` en `launcher/` (ok), `go vet ./internal/System/News/
./internal/App/...` (ok), `bun run build` en `launcher/frontend` (type-check + Vite,
ok). Manual: abrir el menú y comprobar la tarjeta arriba a la derecha con la primera
noticia del feed; borrar `cache/mojang/` y recargar para ver la descarga + `images/` con
10 imágenes; botón de actualizar = refresco forzado.

### 31. Centro de noticias de Minecraft completo

#### Qué cambió

##### 1. Interruptor de noticias en Personalización (menú + backend)

Archivos: `frontend/src/Settings/Sections/AppearanceSection.ts`, `SettingsModal.vue`,
`frontend/src/Common/NativeWails/System.ts`, `frontend/src/Widgets/NewsVisibility.ts`.
El grupo Apariencia > Menú principal suma el interruptor →Mostrar noticias de Minecraft:
(misma clave que General, guarda al toque) y el grupo `menu` del modal ya pinta sus
campos además del orden. Los bindings viven en el puente único
(`IsNewsEnabled`/`SetNewsEnabled`). Con noticias apagadas el backend responde →noticias
desactivadas» sin red y no hay widget, botón ni panel que abra.

##### 2. Dominio News con pantalla completa (fuera de Widgets y de modales)

Archivos: `frontend/src/News/` (`NewsPanel.vue`, `NewsPanel.ts`, `Types.ts`, `Index.ts`,
`Styles/NewsPanel.scss`, `_chrome.scss`, `NewsFilters.ts`, `NewsSources.ts`,
`Components/PatchReader/`). El panel vive en su dominio propio con vista, tipos, barrel
y estilos (el cromo compartido «barra, insignias, lectura» en parcial `_chrome.scss` con
`@use`). Ocupa toda la ventana con barra propia (volver, antetítulo «Centro de
noticias», título, recuento en pastilla, actualizar, cerrar): no es un modal. Héroe como
la oficial (grande + ancha + dos pequeñas), tarjetas cuadradas sin redondeos y cada arte
en su slot (banner apaisado de `newsPageImage`, tarjeta 3:2 de `playPageImage`, locales
del backend cuando existen). Título de barra dinámico («Últimas noticias», «Parches de
Minecraft: Java Edition», «Versiones del launcher»).

##### 3. Tres fuentes combinables (noticias, parches de Java, versiones)

Archivos: `frontend/src/News/NewsSources.ts`, `NewsFilters.ts`, `NewsPanel.ts`,
`frontend/src/Widgets/Types.ts`, `frontend/src/Common/NativeWails/Mojang.ts`
(`BackendMojangNews`, `BackendJavaPatch`, `getMojangNews`/`getJavaPatchNotes` tipados).
Tres switches Ui en la barra (Noticias, Java, Versiones), todos activos por defecto y
sin poder apagar la Última: la lista es la unión ordenada con caches separadas por
fuente. Noticias (`news.json`: backend con cache o fetch directo), parches de Java
(`javaPatchNotes.json`: 415 notas con hora exacta, tipos snapshot/release) y versiones
del launcher (bucket público de Supabase: Índice, news.json y MDs de cada release, con
mini-render propio y enlaces al historial). Buscador en vivo, orden (recientes/A–Z/Z–A),
filtros laterales por juegos/ediciones/tipo con switches Ui y etiquetas activas
extraíbles, héroe fijo con las 4 primeras con imagen y rejilla paginada de 12 (con
paginador y subida a la lista). Esqueleto de carga con la retícula real y pulso tenue
compartido (`sl-pulse-soft`).

##### 4. Lector de notas de parche en pantalla completa

Archivos: `frontend/src/News/Components/PatchReader/` (trío `.vue` + `.ts` + `Styles`),
`NewsPanel.ts`, `NewsSources.ts` (`fetchPatchDoc`, `sanitizeBodyHtml`). Cada tarjeta de
parche trae →Ver notas»: baja su `contentPath` (`v2/javaPatchNotes/xxx.json`), sanea el
HTML y abre el changelog completo en su lector (barra con versión, cuerpo con
desplazamiento, Escape para volver). El documento entero dentro de la tarjeta rompía la
rejilla: ya no se expande inline.

##### 5. Botón Noticias en el Dock y widget quitado del menú

Archivos: `frontend/src/MainMenu/Layout.ts` (registro `news` + catálogo),
`frontend/src/Common/Composables/Appearance.ts`, `internal/Config/Config.go` (defecto y
saneado de `MenuDock`), `MainMenu.ts`, `MainMenu.vue`, `MainDock.ts`,
`Styles/MainMenu.scss`. El Dock trae Noticias por defecto (en instalaciones existentes
aparece al final sin romper el orden; el backend ya lo conoce y no lo filtra) y se
oculta con las noticias apagadas. La isla del widget se desmontó del menú (sus archivos
quedan sin uso; no se borra código sin orden).

##### 6. Todos los enlaces abren en el navegador del usuario

Archivos: `internal/App/Services/system.go` (binding `OpenExternalLink` con validación
http(s)), `frontend/src/Common/NativeWails/System.ts` (`openExternalLink` con repliegue
a pestaña nueva), `NewsPanel.ts`, `SpecialNewsCard`. Ningún enlace navega dentro de
Wails: clic izquierdo, central y Enter salen al navegador del sistema (incluidos los del
HTML de parches y los MD de versiones).

#### Por qué

El centro de noticias pedia estar al nivel de minecraft.net: tres fuentes vivas y
combinables, lectura completa de parches y versiones sin romper la rejilla, acceso desde
el Dock y enlaces que salen al navegador.

#### API afectada

Dominio `@/News/Index` (`NewsPanel`, `useNewsPanel`, `NewsCardItem`, `NewsSort`,
`NewsFeedId`); `getMojangNews`/`getJavaPatchNotes` tipados y `openExternalLink` en
`@/Common/NativeWails/Index`; binding nuevo `OpenExternalLink(url)` en `SystemService`.

#### Comportamiento anterior/nuevo

Antes: tarjeta de noticia en el menú y enlaces dentro de la app. Ahora: centro de
noticias a pantalla completa con tres fuentes, lector de parches, botón en el Dock y
todo enlace abriendo fuera.

#### Cómo verificar

`go build ./...` en `launcher/` (ok), `bun run type-check` y `bun run build-only` en
`launcher/frontend` (ok). Manual: abrir Noticias, combinar fuentes, expandir una
versión, abrir →Ver notas» de un parche (pantalla completa con cambios y bugs enlazados)
y pulsar →Leer másí (navegador del sistema).

##### 7. Estilos de todos los elementos en el lector

Archivo: `frontend/src/News/Components/PatchReader/Styles/PatchReader.scss`. Tras
inventariar el HTML real de los changelogs (`26-3.json`: p, h1-h3, ul/li sin cerrar, img
con src sin comillas, code, pre, blockquote, strong/em, enlaces y entidades `&#60;`), el
lector define reglas propias para cada elemento (titulares display, listas, imágenes con
borde, bloques pre con desplazamiento, citas con filete de acento y enlaces verdes). Sin
tocar el resto: solo este archivo.

### 32. Rejilla de noticias sin huecos y fuentes en Filtros

#### Qué cambió

##### 1. Las filas de versión ya no rompen la rejilla (card de Step intacta)

Archivos: `frontend/src/News/NewsPanel.ts`, `NewsPanel.vue`, `Types.ts`, `Index.ts`,
`Styles/NewsPanel.scss` (nuevo tipo `NewsPageSection`). La página agrupa sus elementos
consecutivos por tramo (`pagedSections`): los artículos se pintan en su `.news-grid` y
las versiones en su propia lista `.news-releases`, manteniendo el orden cronológico.
Antes, artículos y versiones compartían la misma rejilla y cada fila de versión
(`grid-column: 1 / -1`) dejaba hueca la fila de tarjetas anterior (una sola card con un
gran vacío al lado, como se veía con la 2.3.1/2.3.0). La tarjeta de versión no se tocó:
mismas clases, mismos estilos, mismo lector; solo cambió su contenedor.

##### 2. Switches de fuentes movidos a Filtros con nombres nuevos

Archivos: `frontend/src/News/NewsPanel.vue` (barra y drawer). La barra conserva
buscador, orden y botón Filtros; los tres switches salen de ahí (iban apretados y se
cortaban) y pasan al drawer como grupo «Fuentes», siempre visible encima de
Juegos/Ediciones/Tipo, con las etiquetas «Noticias y Novedades», «Parches de Minecraft:
Java Edition» y «StepLauncher Actualizaciones». La lógica no cambia
(`enabledFeeds`/`setFeedEnabled`, sin poder apagar la Última fuente).

#### Por qué

La captura mostraba filas de una sola tarjeta con mucho vacío cada vez que aparecía una
versión de Step, y los switches de la barra no cabían con sus nombres cortos
(«Noticias», «Java», «Versiones»).

#### API afectada

`@/News/Index` suma el tipo `NewsPageSection`; `useNewsPanel` expone `pagedSections` (se
mantiene `pagedGrid` interno para el cálculo).

#### Comportamiento anterior/nuevo

Antes: versiones y tarjetas en la misma rejilla, con filas medio vacías tras cada
versión, y fuentes en la barra. Ahora: tramos alternos rejilla/lista sin huecos
artificiales, y fuentes dentro de Filtros con sus nombres largos.

#### Cómo verificar

`bun run type-check` en `launcher/frontend` (ok). Manual: abrir Noticias, paginar y
comprobar que las filas de versión separan bloques de tarjetas completas sin dejar una
card sola con vacío; abrir Filtros y combinar las tres fuentes con sus nombres nuevos.

### 33. Cards de JavaPatch abren sus notas al tocarlas

#### Qué cambió

Archivos: `frontend/src/News/NewsPanel.ts`, `NewsPanel.vue`, `Styles/NewsPanel.scss`.
Toda la card de JavaPatch (héroe grande, ancha, pequeñas y rejilla) abre ahora sus notas
en el lector interno al tocarla, igual que las noticias de Minecraft abren su web. Antes
solo el botón →Ver notas» abría el lector y el resto de la card no hacía nada (su
`readMoreLink` viene vacío). Se mantiene el botón →Ver notas» como pista visual, pero ya
no es obligatorio tocarlo.

#### Por qué

A petición del owner: no obligar al usuario a acertar en →Ver notas»; el toque en
cualquier parte de la card lleva a las notas, como ya hacen las noticias.

#### API afectada

`useNewsPanel` suma `openArticleItem(item)` (parches al lector, noticias al navegador),
`isPatchItem(item)`, `articleRole(item)`, `articleTabIndex(item)` y `articleLabel(item)`
para accesibilidad (los parches sin enlace actúan como botón enfocable con etiqueta
«Leer notas de <título>»).

#### Comportamiento anterior/nuevo

Antes: tocar la card de un parche no hacía nada; solo →Ver notas» abría el lector.
Ahora: tocar, clic medio o Enter/Espacio sobre la card abre el lector con sus notas; las
noticias siguen abriendo su enlace externo.

#### Cómo verificar

`bun run type-check` en `launcher/frontend` (ok). Manual: abrir Noticias, tocar
cualquier card de parche (héroe y rejilla) y comprobar que abre sus notas; tocar una
noticia y comprobar que sigue abriendo su web.

### 69. El centro de noticias pasa a Markdown: un changelog por versión, sin HTML ni CSS

#### Qué cambió

El centro de noticias se reescribe entero sobre Markdown. Antes cada versión
tenía tres documentos HTML (nota de versión, cambios y bugs) más una hoja de
estilo propia, con las notas de cambios metidas en tablas de metadatos y el
detalle técnico repartido en varios archivos. Ahora hay **un único Markdown por
versión**, escrito a mano, agrupado por tema y sin una sola tabla.

- **Un changelog por versión** en `launcher/News/StepLauncher-X.Y.Z/StepLauncher-X.Y.Z.md`:
  70 cambios y 6 correcciones, agrupados en 14 bloques temáticos (primeros pasos,
  centro de noticias, buscadores, descargas, juego, ajustes, registros,
  desofuscación, tipografías, librería de interfaz, menú, personalización,
  notificaciones e infraestructura) y con el detalle técnico de cada entrada
  (qué cambió, por qué, API afectada, comportamiento anterior/nuevo y cómo
  verificar). Las correcciones van al final, con su causa raíz.
- **Sin HTML ni CSS**: se borran los tres HTML por versión, `Styles/news.css` y
  las plantillas de documento. El contenido se reparte en la versión en curso
  (bienvenida, desofuscación, informe de crash, panel de registros, gestor de
  tipografías) y en la 2.6.0 consolidada.
- **Render propio** (`frontend/src/News/Markdown.ts`): encabezados con ancla,
  párrafos, listas, citas, código en línea y en bloque, enlaces, imágenes, rayas
  y tablas (que se muestran como lista clave-valor, nunca como tabla). Todo el
  texto se escapa antes de construir las etiquetas, así que el documento nunca
  se interpreta como HTML. El primer `#` es el título de la versión y no se
  pinta: lo muestra la barra del lector, sin duplicarlo.
- **Lector profesional** (`PatchReader`): tipografía por niveles (grupo, cambio,
  apartado, subapartado), listas con marca propia, código en pastilla, banner de
  la versión al abrir las notas y **navegación por anclas internas**: los
  enlaces del tipo `#seccion` llevan al apartado dentro del documento en vez de
  abrir el navegador.
- **Modo desarrollo en Markdown**: vite sirve `launcher/News/` en
  `/news-local/` (ya con `.md` en la lista de tipos) y el frontend carga el
  Markdown local; la etiqueta `dev · News local` lo avisa en la barra.
- **`index.json` como manifiesto**: cada versión declara `version`, `path`,
  `title`, `date`, `type`, `changelog` y `banner`. Si su `news.json` no se
  puede leer, la versión sigue apareciendo con lo que el índice sabe de ella.
- **Verificador** (`News/Templates/Verify-News.js`): comprueba el índice, las
  fichas, que el changelog empiece por su título, que **no tenga tablas**, que
  las anclas internas apunten a un encabezado real, que el índice y la ficha
  coincidan y que no quede ningún HTML ni CSS suelto.
- **Plantillas y guía**: `News/Templates/` trae la plantilla del changelog, la de
  la ficha y la del manifiesto, y `launcher/AGENTS.md` y `News/README.md`
  explican paso a paso cómo documentar un cambio y cómo publicar una versión.

#### Por qué

El sistema anterior obligaba a saltar entre tres HTML y una hoja de estilo
propia para entender una versión, y el contenido no se podía editar con
comforto: cualquier retoque era a mano sobre HTML generado. El changelog es
documentación de verdad: tiene que poder escribirse, revisarse y compararse
como cualquier otro Markdown del repositorio, y leerse de un tirón dentro de la
app. Además, el HTML obligaba a que la ficha de metadatos (fecha, versión,
estado) fuera una tabla, que es justo lo que no hace falta en pantalla: esos
datos ya los pone la interfaz.

#### API afectada

- **Sin cambios de bindings Go**: `ReadLocalNewsText` ya devolvía el texto de
  cualquier archivo de `News/`; solo cambian los archivos que se leen (ahora
  `.md` en vez de `.html`).
- **Frontend**: `News/Markdown.ts` (nuevo, con `renderMarkdown` y
  `markdownSlug`), `NewsSources.ts` (el changelog es siempre Markdown y las
  imágenes locales se incrustan como data URI), `Types.ts` (se va el campo
  `docFormat`) y `PatchReader` (anclas internas y banner).
- **`launcher/News/`**: `index.json` con el manifiesto nuevo, `Templates/` con
  las tres plantillas y el verificador, y la carpeta de la 2.6.0 con su
  `news.json`, su `Banner.png` y su `StepLauncher-2.6.0.md`.
- **Documentación**: `launcher/AGENTS.md` y `News/README.md` cuentan cómo
  documentar y publicar; la carpeta `launcher/Changelogs/` desaparece (su
  contenido está en el Markdown de la 2.6.0).

#### Comportamiento anterior/nuevo

- **Antes**: las notas de versión eran tres HTML por versión con una tabla de
  metadatos (Fecha, Versión, Estado, Tipo), una hoja de estilo propia y un
  índice de anclas por archivo. El launcher solo inyectaba el primero y los
  enlaces hacia los otros dos se abrían fuera de la app, donde no resolvían.
- **Ahora**: una versión es un solo Markdown. La app lo renderiza con su propio
  estilo (sin HTML incrustado ni CSS ajeno), el índice de contenido navega
  dentro del documento y los datos de la versión se leen de la ficha y de la
  barra del lector, no de una tabla.

#### Cómo verificar

- `node News/Templates/Verify-News.js` en `launcher/` — todo correcto.
- `go build ./...` en `launcher/` — pasa. `go test ./internal/App/Services/` —
  pasa (el embed de `News/` resuelve el changelog en Markdown).
- `bun run build` en `launcher/frontend` — pasa (type-check + Vite).
- Manual: en el navegador de desarrollo (`bun run dev`), abrir Noticias, tocar
  `Ver notas` en la versión 2.6.0 y comprobar que salen el banner, el resumen,
  el índice navegable y el changelog completo; pulsar un grupo del índice y ver
  que salta al apartado; comprobar que no hay ninguna tabla en pantalla.

### 73. El índice de versiones admite manifiesto heredado (`old`) y URL de raíz propia

#### Qué cambió

`index.json` gana el campo opcional `old`: la ruta de un **índice heredado** con las
versiones anteriores al formato actual (la 2.5.0 y antes, que solo traen `version` +
`path`). El lector del centro de noticias lo sigue y combina las dos listas:

- **Archivo**: `frontend/src/News/NewsSources.ts` (único tocado; sin bindings Go).
- El tipo `ReleasesIndex` suma `old?: string` y `ReleaseIndexEntry` el campo interno
  `legacyDir` (la carpeta de la que viene una entrada heredada, p. ej. `v1/Releases`).
- `fetchReleaseIndex()` lee ahora el manifiesto por este orden: News/ local
  (embebida o vite), el manifiesto nuevo (`NEWS_INDEX_URL`,
  `.../public/news/index.json`) y, como último recurso, el índice clásico de
  `Releases/` que ya estaba en el bucket (compatibilidad hasta que la raíz tenga el
  manifiesto nuevo).
- Si el manifiesto declara `old`, se baja el índice heredado (local o bucket según
  esté disponible) y sus versiones se suman al final, **sin repetir** ninguna que el
  manifiesto nuevo ya traiga. Cada entrada heredada recuerda `legacyDir` para que sus
  rutas (ficha, banner y changelog) se resuelvan y contra su carpeta: la ficha va a
  `news/v1/Releases/<versión>/news.json` y el changelog clásico
  (`Changelogs/Releases/…`) se recorta a su documento dentro de esa carpeta.
- Si el índice heredado no se puede leer, se queda solo el índice nuevo: nada se rompe.
- Documentado el campo `old` en `News/README.md` (junto al ejemplo del manifiesto).

Comprobado contra el bucket real: `news/index.json` (manifiesto nuevo con
`"old": "./v1/Releases/index.json"` — la 2.6.0 arriba y el heredado con
2.5.0/2.3.1/2.3.0 debajo), su `news.json` y su MD de la 2.5.0 responden bien.

#### Por qué

Las versiones publicadas antes de la 2.6.0 siguen en el bucket con la estructura vieja;
sin este campo tendrían que migrar a mano al formato nuevo o desaparecerían del centro
de noticias. Con `old` el manifiesto nuevo manda y el heredado se sigue consultando
como respaldo, y el launcher deja de depender solo del índice de `Releases/`.

#### API afectada

Ninguna: sin bindings ni Go. Cambios internos de `NewsSources.ts`: constantes nuevas
`NEWS_INDEX_URL`, helpers `indexDirOf`, `releaseDocUrl`/`localReleaseDocUrl` (con
carpeta heredada opcional) y `readNewsFile` (local → bucket), más `mergeLegacyIndex`.

#### Comportamiento anterior/nuevo

Antes: solo se leía el índice de `Releases/` del bucket (versiones viejas sin título
hasta abrir su ficha) y la News/ embebida. Ahora: manifiesto nuevo de la raíz como
fuente primera, con las versiones heredadas combinadas a continuación.

#### Cómo verificar

- `bunx vue-tsc --build --force` en `launcher/frontend` — pasa (0 errores).
- Manual en el navegador de desarrollo: abrir Noticias; la sección de versiones
  muestra la 2.6.0 (con banner) y debajo 2.5.0, 2.3.1 y 2.3.0 del heredado; abrir
  `Ver notas` de la 2.5.0 carga su MD del bucket (`v1/Releases/…`).

## Buscadores y atajos de teclado

### 1. Buscador en configuración con controles directos, buscador global Ctrl+K y dominio Atajos de Teclado

#### Qué cambió

##### 1. Buscador dentro de la configuración (resultados en el contenido, configurables ahí mismo)

- El modal de configuración (`frontend/web/src/Settings/Settings.vue`) tiene caja de búsqueda en la barra lateral. Al escribir, el **contenido principal** muestra los resultados agrupados por sección (la barra lateral queda intacta, solo pierde el resaltado de sección activa).
- Cada resultado trae su **control funcional**: se configura directamente desde la búsqueda sin viajar a la sección (interruptores, pasos +/-, selector y botones reales). Solo los ajustes complejos (fondos, colores, Java, carpetas…) muestran botón `Abrir` que salta a su sección.
- Nuevo registro `frontend/web/src/Settings/settingActions.ts` (~30 acciones con carga real vía bindings): escala, ocultar al jugar, Discord, jugar auto, animaciones/blur/sombras/resplandor, ausencia y tiempos, updates (al abrir + buscar ahora), restablecer, RAM, pantalla completa, offline/compat/logs, verificar antes de lanzar, auth, proxy, descargas en paralelo, tope Mbps, verificación hash, alcance, reparar ahora, game separada, borrar cache, renovar sesiones, más 14 accesos `goto`.
- Nueva vista `frontend/web/src/Settings/SearchResults.vue` (+ `Settings/Styles/SearchResults.scss`): carga valores una vez por apertura, agrupa por sección con botón `Ir a →`, mensajes de confirmación inline.
- Índice previo `Settings/searchIndex.ts` sigue alimentando el tema Configuración del buscador global.

##### 2. Buscador global con Ctrl+K y 6 temas (responsive a zoom bajo)

- Paleta `frontend/web/src/Common/Components/GlobalSearch.vue` (+ `Common/Styles/Components/GlobalSearch.scss`), montada en `App.vue`, estado `globalSearchOpen` en `Common/Overlays/Store.ts`, botón `Buscar — Ctrl+K` en el menú principal.
- Los 6 temas: **Instancias, Configuración, Capturas, Seleccionar Perfil, Seleccionar Versión, Seleccionar Cuenta**. Sin tema: parrilla + agrupados (4 por tema, `Ver todo`); con tema: lista completa filtrable del tema.
- Acciones: instancia → detalle (`requestedInstanceOpen`, consumido por `Instances.vue`); ajuste → sección (`requestedSettingsSection`/`openSettingsAt()`); captura → fotos; perfil → `setSelectedProfile()`; versión → `selectVersion()`; cuenta → `setSelected()`.
- Corrección de zoom bajo: diálogo `min(44rem, 100%)`, parrilla de temas `auto-fit minmax(11.5rem, 1fr)` (ya no se aplasta a 3 columnas fijas), overlay con padding lateral y scroll, `min-width: 0` en tarjetas y `min-height: 0` en el cuerpo con scroll.

##### 3. Nuevo dominio "Atajos de Teclado" (configurable, sin duplicados)

- Sección `frontend/web/src/Settings/Sections/Shortcuts.vue` (+ `Settings/Styles/Shortcuts.scss`), registrada en `App.vue` entre Música y Acerca de.
- Store central `frontend/web/src/Common/Stores/Shortcuts.ts` (única fuente de verdad, 10 atajos, persistencia `localStorage sl:shortcuts:v1`): buscador `Ctrl+K`, configuración `Ctrl+,`, instancias `Ctrl+I`, capturas `Ctrl+P`, jugar `Ctrl+Enter`, versiones `Ctrl+L`, cuentas `Ctrl+U`, zoom `Ctrl+=`/`Ctrl+-`/`Ctrl+0`.
- `trySetCombo()` rechaza vacías y duplicadas (`——— ya la usa ———`); `App.vue` migró su `onKeydown` a `matchesShortcut()` (Escape fijo, resto inactivo escribiendo salvo el buscador).

##### 4. Versión 2.6.0

- `engineconfig.AppVersion`, fallback de `SystemService`, `User-Agent` de galería y Modrinth, `build/config.yml`, `info.json` y manifest de Windows, `nfpm.yaml`, `Info.plist`/`Info.dev.plist` de macOS: `2.5.0` → `2.6.0`. (La entrada 26 se creó por error en la carpeta de cambios de la 2.5.0 (versión ya publicada) y se movió aquí como el cambio 1 de la 2.6.0.)

#### Por qué

- A pedido del owner: buscar ajustes y configurarlos sin recorrer secciones; saltar a cualquier rincón con `Ctrl+K` por temas legible a cualquier zoom; ver y reconfigurar atajos sin colisiones; y pasar el desarrollo a la 2.6.0.

#### API afectada

- Sin cambios de bindings Go. Nuevos módulos frontend: `Common/Stores/Shortcuts.ts`, `Settings/searchIndex.ts`, `Settings/settingActions.ts`, `Settings/SearchResults.vue`, `Common/Components/GlobalSearch.vue`, `Settings/Sections/Shortcuts.vue`. Nuevos exports en `Common/Overlays/Store.ts`: `globalSearchOpen`, `requestedSettingsSection`/`openSettingsAt()`, `requestedInstanceOpen`/`openInstanceDetail()`.

#### Comportamiento anterior/nuevo

- Antes (2.5.0): sin buscadores; zoom hardcodeado `Ctrl+=/-/0`; versión 2.5.0.
- Ahora: configuración con búsqueda de resultados accionables en el contenido; paleta `Ctrl+K` por 6 temas responsive; dominio de atajos reconfigurable sin duplicados; versión 2.6.0.

#### Cómo verificar

- `go build ./...` en `launcher/` — pasa.
- `bun run build` en `launcher/frontend` — limpio (type-check + Vite).
- Manual: en Configuración buscar `ram` y mover el paso sin salir de resultados; `Ctrl+K` con zoom 50% y 200% (parrilla legible); en Atajos reasignar a combinación usada y ver el error; comprobar `Acerca de` muestra v2.6.0.

##### 5. Rediseño del selector de versión (adiós a la tarjeta dentro de tarjeta)

- El modal `MainMenu/Components/VersionPicker/` (trío `.vue` + `.ts` + `Styles/VersionPicker.scss`) deja de pintar tarjetas con borde: las filas son renglones sin tarjeta que se marcan con barra lateral animada (mismo lenguaje que `Downloads/Components/VersionList/`), la elegida lleva pastilla `En uso` (texto, no check de multiselección) y al pasar el puntero la fila se desplaza y revela su flecha.
- Encabezado editorial con antetítulo vivo (`Versión a jugar` / `Forma de jugar`) y subtítulo con la cuenta (`1 instalada — lista para jugar`); pestañas con subrayado e indicador deslizante + insignias con conteos; pie vivo que previsualiza la fila señalada (puntero o foco) sin elegir todavía.
- Nuevo orden por fecha con botón (`ArrowUpDown`, nuevas primero/antiguas primero), navegación por teclado en la lista (flechas, Inicio, Fin), entradas escalonadas con `UiMotion` y vacíos con icono.
- Icono `ArrowUpDown` registrado en `frontend/src/AnimatedIcons.d.ts` (módulo + bloque por archivo, como el resto).
- Sin cambios de comportamiento: mismos filtros, mismos bindings, elegir sigue guardando al toque y cerrando.

##### 6. Nuevo dominio Capturas: panel completo de screenshots del juego

- Nuevo dominio `frontend/src/Screenshots/` (patrón del dominio `News`): `ScreenshotsPanel.vue` + `ScreenshotsPanel.ts` (`useScreenshotsPanel`) + `Styles/ScreenshotsPanel.scss`, más `Types.ts` (`ScreenshotItem`, `ScreenshotsSort`, `ScreenshotsState`), `Index.ts` (barrel), `ScreenshotsFilters.ts` (buscador por nombre, orden recientes/antiguas/A–Z y paginación de 8 por página) y `Shots.ts` (normalización del backend, formato de tamaño/fecha y cache de imágenes en memoria compartida por rejilla y visor).
- Nuevo puente `Common/NativeWails/Screenshots.ts` (exportado en el barrel): `listScreenshots()`, `readScreenshotAsDataUrl(relPath)` (vía `ReadLocalFile` del `systemservice`) y `setScreenshotAsBackground(relPath)`; sin backend devuelven vacíos/nulos sin romper la UI.
- Visor `Screenshots/Components/ScreenshotViewer/` (trío + estilos): imagen grande, Anterior/Siguiente (botones laterales + flechas del teclado, con contador `3 de 15`), zoom 50–200 % en pasos de 25 (botones, `+`/`-`, `0` o botón Ajustar, rueda con Ctrl; al ampliar hay paneo por desplazamiento), metadatos (fecha — tamaño) y `Aplicar como fondo` (persiste con el backend y se aplica en vivo con `applyCustomBackground()` nuevo en `Common/Composables/Background.ts`, con avisos de Éxito/error).
- Rendimiento: la rejilla precarga solo su página en curso de forma secuencial (con sello de cancelación al cambiar de página) y el visor precarga las vecinas; sin miniaturas nativas en el backend se leen las imágenes completas como data URL (mejora futura posible en Go).
- Cableado al menú (`MainMenu.ts` + `MainMenu.vue`): estado `screenshotsOpen`, apertura desde el botón `Capturas` del Sidebar y del Dock, y cierre con Escape por la pila global (el visor abierto cierra primero).
- Iconos `ZoomIn`, `ZoomOut` y `Maximize` registrados en `AnimatedIcons.d.ts`.
- Verificación: `bun run type-check` y `bun run build-only` en `launcher/frontend` — limpios; manual: abrir Capturas desde el Sidebar, buscar/ordenar/paginar, entrar al visor, navegar con flechas, ampliar a 200 % y aplicar una captura como fondo.

##### 7. Visor de capturas: cromo flotante, imagen que siempre cabe y cantidad elegible

- El visor (`ScreenshotViewer`) deja de repetir las barras fijas de los paneles: ahora la imagen va a sangre y los controles flotan sobre ella (ficha superior con nombre + fecha/tamaño/contador y botón cerrar, muelle inferior con zoom + aplicar como fondo, flechas laterales). Se quitó el `Ajustar` duplicado (etiqueta + botón): el ajuste queda como botón solo-icono con título.
- La imagen ajustada siempre cabe: caja absoluta centrada con `object-fit: contain` (antes el mínimo automático del grid la desbordaba por abajo en 1080p); al ampliar, el escenario usa alineado seguro (`safe center`) para centrar sin recortar el inicio del desplazamiento.
- Cantidad elegible en la barra del panel: selector `8/12/16/24 por página` (`SHOTS_PAGE_SIZE_OPTIONS` + `setPageSize` en `ScreenshotsFilters.ts`, vuelve a la primera página y precarga su tanda).

##### 8. Jugar funciona sin cuentas y fuera el aviso técnico de ajustes

- `internal/App/Engine/Accounts.go` (`fillAccountCredentials`): si no hay cuentas configuradas ya no se bloquea el lanzamiento con `no hay cuentas configuradas`; se juega como invitado offline (`Jugador` + su UUID offline estable, igual que una cuenta offline real). Vale para `LaunchMinecraft` y `LaunchInstance`.
- `SettingsModal.vue/.ts` + `Styles/SettingsModal.scss`: eliminado el banner `Configuración cargada desde launcher_config.json` (más sus estados de carga/defectos, su estado `configSource` y sus estilos); el panel carga igual, sin texto técnico para el usuario.
- Verificación: `go build ./...` en `launcher/` y `bun run type-check` + `bun run build-only` en `launcher/frontend` — limpios.

##### 9. Nuevo dominio Cuentas: panel completo con offline, StepLauncher y externos

- Nuevo dominio `frontend/src/Accounts/` (patrón de `News`): `AccountsPanel.vue` + `AccountsPanel.ts` (`useAccountsPanel`) + `Styles/AccountsPanel.scss`, más `Types.ts` (tipos + URL oficial Yggdrasil + etiquetas de servidor), `Store.ts` (tienda compartida lista/elegida) e `Index.ts` (barrel). Sin tocar `api/` ni `yggdrasil/`: se reutiliza el login Yggdrasil genérico que ya trae el backend.
- Alta en `Accounts/Components/AccountForm/` (trío): Offline solo pide nombre (misma validación que el backend); StepLauncher entra contra el worker oficial fijo (email o usuario + contraseña, correo confirmado según `yggdrasil/docs/uso-launcher.md`); servidor externo pide su dirección + credenciales. El login espera el evento `account_login` (con estado Conectando y Cancelar), auto-selecciona la cuenta y avisa.
- Lista con buscador, avatares del backend (`account_assets`), insignias (Offline/Yggdrasil, StepLauncher/anfitrión), punto de sesión, selección al toque (pastilla `En uso`), borrado en dos toques y renovación manual de sesión (`account_refresh`).
- Puente `Common/NativeWails/Account.ts`: forwarders reales (`listAccounts`, `getSelectedAccount`, `selectAccount`, `createOfflineAccount`, `deleteAccount`, `startAuthlibLogin`, `cancelAuthlibLogin`, `refreshAccountSession`, `requestAccountAssets`) + `onAccountEvent` (`account_login/refresh/refresh_all/assets`, mismo patrón que descargas). Los stubs que rechazaban se sustituyen.
- `UserCard` enseña la cuenta elegida en vivo (clic abre el panel) y `MainMenu` monta `AccountsPanel` (`accountsOpen`).
- Icono `Trash2` registrado en `AnimatedIcons.d.ts`.
- Verificación: `bun run type-check` y `bun run build-only` en `launcher/frontend` — limpios; manual: añadir offline, entrar con StepLauncher, entrar contra un Yggdrasil externo, elegir/borrar/renovar y jugar con la elegida.

##### 10. Ojo propio en secretos y cabezas como avatar en panel y menú

- `Common/Components/Ui/UiTextInput/` (trío): los campos `secret` traen su propio mostrar/ocultar (iconos Eye/EyeOff, solo en secretos; el resto de campos queda intacto) y el scss esconde los ojos nativos del WebView (`::-ms-reveal`, `::-ms-clear` y el de autocompletado de Chromium) que se veían rotos.
- Sin librería nueva para las cabezas: el backend ya extrae la cabeza 64–64 (`FetchSkinWithHead` en `internal/Game/Accounts/Auth/Authlib.go`, cara + capa del gorro) y la sirve por `account_assets` con cache en disco; añadir `minecraft-skins` duplicaría eso en el cliente.
- `Accounts/Store.ts`: los avatares viven en la tienda compartida (una sola suscripción a `account_assets`, recarga al renovar sesión y pedido automático tras cada `refreshAccounts`), así el panel y la tarjeta del menú enseñan la misma cabeza; el panel deja de llevar su propia cache.
- `UserCard` (trío + estilos): enseña la cabeza de la elegida en la isla del menú (con `image-rendering: pixelated` para que no se emborrone) y mantiene el icono genérico sin avatar.
- Verificación: `bun run type-check` y `bun run build-only` en `launcher/frontend` — limpios; manual: mostrar/ocultar la contraseña del alta, abrir Cuentas con una cuenta con skin (cabeza en la fila) y comprobar la cabeza en la tarjeta del menú. Sin skin subida en la web no hay cabeza que enseñar (el backend no inventa) y queda la inicial.

##### 11. Correo tapado, edición de perfil y Jugar con bloqueo

- `Accounts/Types.ts`: el nombre de login con `@` se trata como contacto privado (`privateContactOf`); la fila enseña el jugador como título y el correo tapado (`sí———@dominio`) con ojo para revelarlo a mano (Eye/EyeOff, estado por fila que se pierde al cerrar).
- Edición en línea por fila (`AccountsPanel` + forwarder `updateAccount` en `NativeWails/Account.ts`): nombre visible siempre y jugador solo en offline (en Yggdrasil lo pone el servidor); valida antes de guardar y recarga la lista. Icono `Pencil` registrado en `AnimatedIcons.d.ts`.
- `Downloads/Downloads.ts`: `playVersion` ignora más clics mientras abre y bloquea 60 s tras lanzar (`playLocked`); etiquetas `Iniciando→`/`En juego` en `playLabel` y `usePlayStatus()` nuevo (exportado en el barrel). `MainDock` enseña la etiqueta y deshabilita el botón mientras dura (`:disabled` + estilo).
- Verificación: `bun run type-check` y `bun run build-only` en `launcher/frontend` — limpios; manual: revelar/ocultar un correo, editar nombre y jugador offline, lanzar y comprobar `Iniciando→` → `En juego` sin doble lanzamiento.

### 4. Buscador global rehecho estilo paleta de comandos (Raycast/Linear)

#### Qué cambió

##### 1. Adiós tarjetas: lista única compacta (`Common/Components/GlobalSearch.vue`)

- Las 6 tarjetas grandes en cuadrícula (que duplicaban la navegación: tarjetas + resultados a la vez) pasaron a una tira de filtros compacta (icono + nombre + conteo, con scroll horizontal). El chip activo alterna entre el tema y todo.
- Los resultados son una sola lista por secciones con cabecera tenue en mayúsculas, como Raycast: icono + título + subtítulo por fila y nada más.
- Diálogo más estrecho (36rem frente a 44rem) y overlay sin blur (capa mate, según la dirección actual).

##### 2. Cursor de teclado visible (era invisible)

- La navegación →→/Enter existía pero ninguna fila mostraba el cursor: se navegaba a ciegas. Cada fila pintada ahora equivale a su posición en `flatActions` (`flatIndex`: en tema es el Índice; sin tema, el desplazamiento acumulado de 4 por tema) y la fila activa se marca con fondo + pista `→`.
- El ratón y el teclado comparten el cursor (`hoverRow` sincroniza `activeDesc`) y la fila activa siempre queda a la vista (`scrollIntoView` en `nearest`).
- Detalles: botón de limpiar búsqueda (X) cuando hay texto, `Backspace` con campo vacío vuelve a todos los temas, pie con conteo de resultados a la derecha.

##### 3. Lógica intacta

- Mismos 6 temas, mismos filtros, mismos límites (30/4), mismas acciones (abrir detalle, ir a sección de ajustes, elegir perfil/versión/cuenta, abrir galería), mismos vacíos con sus botones (`Abrir versiones`, `Gestionar cuentas`) y mismo `SsBtn` global. Solo cambió la presentación + el cursor.

#### Por qué

- A pedido del owner: la paleta anterior se veía como un panel de 2018 (tarjetas pesadas + ruido). Referencias aplicadas: Raycast (lista única, superficies escalonadas, bordes hairline, hints con kbd) y Linear/cmdk (densidad compacta, atajos al borde, cursor siempre visible). Cero peso extra: CSS puro con tokens Ui.

#### API afectada

- Sin cambios de bindings Go. Sin firmas nuevas (funciones internas del componente).

#### Comportamiento anterior/nuevo

- Antes: tarjetas + todos los grupos mezclados, cursor de teclado invisible, sin conteo total.
- Ahora: tira de filtros, lista compacta con cursor visible y sincronizado con el ratón, pista `→` en la fila activa, conteo en el pie, `Backspace` para volver.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` — limpio.
- Manual: `Ctrl+K`, escribir, navegar solo con →→ (la fila marcada se ve y hace scroll), pasar el ratón (el cursor lo sigue), `Enter` abre, `Backspace` vacío vuelve, clic en un chip filtra y segundo clic vuelve.

### 61. Atajo F11 para la pantalla completa del launcher

#### Qué cambió

##### 1. F11 como hermano del interruptor de pantalla completa

- Nuevo atajo `fullscreen` en `Common/Composables/Shortcuts.ts`: entra en `ShortcutId`, en `SHORTCUT_DEFS` con `default: 'F11'` y su acción en `runShortcut` (que llama a `toggleLauncherFullscreen()`).
- Nuevo grupo **Ventana del launcher** en Ajustes > Atajos (`Sections/ShortcutsSection.ts`) para poder cambiar el combo como los del zoom.
- Los atajos de siempre exigen modificador (Ctrl/Alt/Cmd) para no chocar con la escritura normal, y F11 es tecla suelta: por eso las fichas llevan la bandera `allowPlain`. Solo las fichas marcadas aceptan un combo sin modificador, tanto al grabar uno nuevo (`trySetCombo`) como al leer el que venía guardado (`applySavedShortcuts`).

##### 2. Un solo estado para el atajo y el interruptor

- Nuevo `Common/Composables/Window.ts` con el estado a nivel de módulo `launcherFullscreen` y las funciones `setLauncherFullscreen`, `syncLauncherFullscreen` y `toggleLauncherFullscreen` (como la pila de Escape o el zoom: quien llama ve lo mismo).
- El interruptor de Ajustes > General > Sistema ahora guarda por `setLauncherFullscreen` y la foto de la config sincroniza el estado con `syncLauncherFullscreen` al abrir ajustes, así que F11 y el interruptor nunca se contradicen.

#### Por qué

A pedido del owner: la opción de pantalla completa del launcher necesitaba su atajo
hermano (F11), sin tener que ir a Ajustes a buscar el interruptor.

#### API afectada

Ninguna en Go: el ajuste sigue siendo `launcher.fullscreen` con
`SystemService.GetLauncherFullscreen/SetLauncherFullscreen`. Los combos viajan dentro de
`appearance.shortcuts` igual que los del zoom, así que no hacen falta bindings nuevos.

#### Comportamiento anterior/nuevo

Antes: la pantalla completa solo se podía cambiar con el interruptor de Ajustes >
General > Sistema. Ahora: F11 la pone y la quita desde cualquier sitio (también con el
cursor en un campo de texto, porque no lleva modificador) y el combo se puede cambiar en
Ajustes > Atajos.

#### Cómo verificar

`bun run type-check` y `bun run build` en `launcher/frontend` — limpios. Manual: pulsar
F11 con el launcher visible (entra y sale de pantalla completa); abrir Ajustes > General
> Sistema y ver que el interruptor refleja el estado; reiniciar y comprobar que el combo
sigue guardado; cambiarlo en Ajustes > Atajos y ver que F11 deja de responder (y que
entonces solo queda el interruptor).

### 62. Buscador de Google Fonts en el diálogo de tipografías (con aviso de internet)

#### Qué cambió

##### 1. Interruptor + buscador en el diálogo de Tipografías

- Nuevo interruptor «Buscar tipografías en Google Fonts» en `Settings/Components/FontList`. Al activarlo aparece el aviso de que **requiere internet** (la búsqueda y la descarga van a Google Fonts), un campo de texto que busca con Enter o con el botón «Buscar», el tipo con el que se importará lo elegido (Normal o Destacada) y los resultados: una fila por familia con su categoría y su botón «Importar».
- Apagado el interruptor se limpia lo escrito y los resultados. Sin resultados o sin conexión sale un aviso con `notify` («Sin resultados», «No se pudo importar…»), no un silencio.
- Lo importado de Google entra en la misma biblioteca que las del disco: con nombre, tipo, tamaño propio y sombra propia, y se puede elegir en los selectores «Fuente de interfaz» y «Fuente destacada».

##### 2. Backend nuevo: `internal/System/Fonts`

- `SearchFamilies` busca en el catálogo público que usa la propia web de Google Fonts (`fonts.google.com/metadata/fonts`, sin claves de API), filtra por subcadena, ordena primero lo que empieza por lo buscado y luego por popularidad, y limita a 16 resultados. El catálogo se cachea 30 minutos en memoria (`catalogTTL`) para no pedirlo en cada tecla.
- `ImportFamily` pide el CSS de la familia a `fonts.googleapis.com/css2` con el eje de peso completo (una sola fuente variable) y, si Google contesta 400 — las familias estáticas—, repite la petición simple; saca el woff2 del subconjunto `latin` (el que cubre el español) y lo guarda en `launcher/fonts` con el nombre saneado (`safeFileName`). Cliente HTTP propio de 15 s y descargas con tope de 8 MB.
- Se expone con `App.SearchGoogleFonts` y `App.ImportGoogleFont` (devuelve la ruta relativa `launcher/fonts/<archivo>`, igual que `ImportFont`, para que el frontend la registre tal cual) y lo reenvía `AppearanceService`. Bindings regenerados con `wails3 generate bindings -clean=true -ts -i`.
- Pruebas `internal/System/Fonts/GoogleFonts_test.go`: helpers puros siempre (`safeFileName`, `woff2URL` con preferencia por `latin`) y de red con `testing.Short()` (búsqueda real, descarga de una familia variable y de una estática; comprueba la cabecera `wOF2`).

##### 3. Puente y estado en el frontend

- `Common/NativeWails/Appearance.ts`: `searchGoogleFonts` e `importGoogleFont` más el tipo `GoogleFontFamily`. Todo el acceso a `@wailsjs` sigue dentro del dominio NativeWails.
- `SettingsBackend.ts`: `googleFontResults` (reactivo), `searchGoogleFontsInCatalog` e `importGoogleFontFamily` (descarga, registra el slot y recarga la biblioteca).
- Estilos nuevos en `Styles/FontList.scss` (`.font-list-note` del aviso, `.font-list-google`, `.font-list-google-kind` y `.font-list-google-results`), todo con tokens y variables de personalización.

#### Por qué

A pedido del owner: poder buscar tipografías en Google Fonts desde la propia
configuración escribiendo un texto, con un aviso claro de que hace falta internet.

#### API afectada

Bindings nuevos en `AppearanceService`: `SearchGoogleFonts` (devuelve `fonts.Family`) e
`ImportGoogleFont`. Motor y config sin cambios: el archivo acaba en `launcher/fonts` y
el registro en `launcher_assets.json`, los mismos sitios que usa la importación desde
disco.

#### Comportamiento anterior/nuevo

Antes: el diálogo de tipografías solo sabía mostrar fuentes y no había forma de buscar
nada fuera del equipo (el resto del sistema estaba sin conectar, ver [la corrección
5](#correccion-5-el-boton-importar-de-tipografias-no-hacia-nada)). Ahora: hay un interruptor
que enciende el buscador de Google Fonts con su aviso de internet, y lo que se elige se
descarga, se registra y se aplica como cualquier otra tipografía importada.

#### Cómo verificar

`go build ./...` y `go vet ./...` en `launcher/`, `go test ./internal/System/Fonts/`
(las de red necesitan internet) y `bun run build` en `launcher/frontend` — limpios.
Manual: Ajustes > Apariencia > Tipografías > «Importar tipografías» > activar «Buscar
tipografías en Google Fonts», escribir «roboto» y pulsar Enter (deben salir las familias
con su categoría); importar una y verla en la biblioteca y en los selectores de fuente;
comprobar que la búsqueda avisa si se corta internet.

## Descargas e instalación de Minecraft

### 13. Boceto del panel de descarga de Minecraft (simulado)

#### Qué cambió

- Nuevo dominio `Downloads/` (boceto visual con descarga simulada, sin backend Go todavía):
- `Types.ts`: tipos que espejan al downloader de Go (`VersionInfo`, `DownloadProgress`, `SectionProgress`, `FileProgress`, `DownloadState` de `internal/Core/Downloader`, más `Manifest/ManifestVersion` e `InstalledVersion`). Cuando se cablee el backend de verdad se sustituyen por los bindings sin tocar las plantillas.
- `Downloads.ts`: estado del panel + simulación por temporizador (200 ms): 13 versiones de mentira, avance por 5 secciones (cliente, librerías, nativos, recursos, java), velocidad, archivos activos, cola de mensajes y completado que marca la versión como instalada. Todo explícito, sin watchers; el temporizador se limpia al desmontar.
- `Components/VersionList/`: buscador + filtro por tipo (UiTextInput/UiSelect de la librería) y filas con chip de tipo e "Instalada".
- `Components/DownloadDetail/`: cabecera con chip de estado, barra grande con %/MB/velocidad, chips de secciones con avance, archivos activos con mini-barras, cola de mensajes monoespaciada y acciones según estado (Descargar/Pausar/Reanudar/Cancelar/Reintentar).
- `Downloads.vue` + `Styles/Downloads.scss` + `Index.ts` (barrel). Cabecera con chip "Boceto simulado" (se quita al cablear el backend).
- `MainMenu`: el botón Descargas del dock (antes no hacía nada) abre el panel (`downloadsOpen` + `closeDownloads`); cierra con X, clic fuera o Escape.
- `AnimatedIcons.d.ts`: declaración del icono `Pause.vue` (faltaba y rompía el type-check).

#### Por qué

- A pedido del owner: boceto del panel de descarga para validar la UI antes de cablear el backend. Se estudió el downloader de Go para que el boceto muestre exactamente lo que retorna: versiones del manifiesto, progreso global y por sección, archivos activos, velocidad, cola y estados.

#### API afectada

- Sin cambios de bindings Go (boceto 100 % frontend). Nuevas APIs del dominio: `useDownloads()`, `useVersionList()`, `useDownloadDetail()` y ayudantes `stateLabel/sectionLabel/typeLabel/formatMb`.

#### Comportamiento anterior/nuevo

- Antes: el botón Descargas del dock no hacía nada.
- Ahora: abre el panel con la lista de versiones y una descarga simulada completa (pausa, reanudación, cancelación y completado que instala).

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend` (compila, 223 módulos).
- Visual: dock → Descargas → elegir versión → Descargar → ver barra, secciones, archivos y mensajes; pausar/reanudar/cancelar; al 100 % queda "Instalada".

### 14. Panel de descargas con modloaders y sin "todas"

#### Qué cambió

##### 1. Modloaders con sus iconos (integrados, sin botón aparte)

- El resumen ("Versión 1.21.5 con Forge — unos 420 MB…") lleva el icono del modloader elegido y el tamaño estimado ya suma su peso.
- Nueva sección "Modloader" en el detalle: tarjetas elegibles con los iconos de `assets/icons` (Vanilla, Forge, Fabric, NeoForge, Quilt y LegacyFabric, los mismos proveedores del backend Go) + desplegable con la versión del cargador (vacío = la Última). La descarga simulada registra el modloader en su cola y lo muestra durante el progreso.
- Tipos: `ModLoaderOption` + campo `loader` en la descarga simulada; `LOADER_OPTIONS` y `estimateMb()` exportados en el barrel.

##### 2. Fuera "Boceto simulado" y fuera "Todas"

- Quitadas la chip de boceto y la constante de simulación: el panel se presenta como su pantalla final (la simulación se sustituye por bindings sin tocar plantillas).
- El filtro ahora es Estables (por defecto), Snapshots o Antiguas: sin opción "Todas" porque el manifiesto trae más de 700 versiones y cargarlas de golpe no tiene sentido.

##### 3. Solapes y pulido

- El título del detalle se recortaba contra el filtro ("21.5" encima de "Todas"): las columnas llevan `min-width: 0`, el título recorta con puntos suspensivos y los filtros ya no se pisan.
- Detalle sin descarga reordenado: resumen con icono, tarjetas de modloader en rejilla de 3, versión del cargador y botón de descarga a todo el ancho.
- `AnimatedIcons.d.ts` ya traía el resto de iconos usados.

#### Por qué

- A pedido del owner: quitar la mención a boceto, añadir modloaders con sus iconos, Estables por defecto, sin "Todas" (771 versiones) y pulir los solapes del boceto anterior.

#### API afectada

- `useDownloads()` suma `selectedLoader/loaderVersion/loaderVersions/selectLoader/loaderLabel`; `useDownloadDetail(props)` recibe el modloader y expone icono, nombre, opciones y tamaño estimado. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: chip "Boceto simulado", filtro "Todas", sin modloaders y título solapado con el filtro.
- Ahora: sin menciones a boceto, Estables por defecto, tarjetas de 6 modloaders con iconos y versión elegible, resumen con tamaño estimado y columnas sin solapes.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend` (compila, 229 módulos, iconos webp empaquetados).
- Visual: dock → Descargas → elegir modloader y versión del cargador → Descargar → ver el modloader en el progreso y la cola.

### 15. Descargas con vista dedicada, cola múltiple y Jugar

#### Qué cambió

##### 1. Tres vistas en vez de dos columnas apretadas

- El panel cambia entero según `mode`: `browser` (explorador), `setup` (configurar versión) y `download` (descarga dedicada a pantalla completa, con volver). Al pulsar Descargar el panel va a la vista dedicada con todo el detalle (barra, cifras + ETA, secciones, archivos, registro y acciones).
- Nuevo `Components/VersionSetup/`: héroe de la versión, banner de instalada, resumen con icono, tarjetas de modloader, versión del cargador y CTA a todo el ancho.
- `DownloadDetail` queda como vista dedicada (solo descarga + ETA calculado `etaText`, el backend no lo da).

##### 2. Adiós al detalle colgado (bug del reseteo)

- Causa: un solo `active` global; al cambiar de versión se seguía viendo la descarga anterior.
- Ahora la cola vive en un mapa por versión (`downloads: Record<versión, descarga>`, cada una con su ritmo y temporizador único compartido): elegir versión abre su vista propia (su descarga o su configurar). Imposible ver datos de otra versión.

##### 3. Cola múltiple con tira activa

- Varias descargas a la vez (el backend lo soporta, una por id): filas con mini-barra y porcentaje, y tira "Descargas activas (n)" abajo con velocidad y salto (Ver) a cada vista dedicada. Volver al explorador no pierde nada.

##### 4. Instaladas bien visibles + Jugar de verdad

- Filas con marca →, chip "Instalada" y botón Jugar rápido; filtro nuevo "Instaladas"; banner "Instalada — lista para jugar" con Jugar + Descargar de nuevo en el setup.
- Jugar llama al backend: cuenta activa (`GetSelectedAccount` → `ResolveAccountCredentials`) + `LaunchMinecraft` con su `LaunchConfig`. Sin cuenta muestra "Sin cuenta" en vez de romper. Es lo único del panel que ya toca Go; la descarga sigue simulada.

#### Por qué

- A pedido del owner (tras bocetos ASCII acordados): vista dedicada al descargar, instalada imposible de perder, detalle que no se reseteaba, cola múltiple y Jugar funcional.

#### API afectada

- `useDownloads()` ahora expone `mode/downloads/current/activeDownloads/viewDownload/goBrowser/playVersion/playLabel` (los controles por id aceptan la versión o usan la elegida). `VersionList` recibe la cola y `playLabel`, y avisa `select/play/view`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: dos columnas fijas, un `active` global que se quedaba colgado al cambiar de versión, instalada tímida y sin Jugar.
- Ahora: explorador → configurar → descarga dedicada con volver, cada versión con su estado, cola múltiple visible, instaladas marcadas/filtrables y Jugar que lanza con la cuenta activa.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend` (compila, 238 módulos).
- Visual: bajar 1.21.5, volver, bajar 1.21.4 (tira con 2), saltar entre vistas (cada una muestra lo suyo), pausar una sin parar la otra; instalada → Jugar (sin cuenta: "Sin cuenta").

### 16. Descargas: una sola, sin check y abrir explícito

#### Qué cambió

##### 1. Una sola descarga (fuera la cola múltiple)

- La cola vuelve a ser una única descarga (`download` en vez de mapa por versión): empezar otra sustituye a la anterior. Fuera la tira de "Descargas activas" y el mini-sistema multi-id.
- En su lugar, el explorador muestra un banner fino arriba cuando hay descarga en curso (versión, estado, %, velocidad + Ver): no se pierde aunque navegues.

##### 2. Fuera el check de instalada (parecía multiselección)

- Las filas ya no llevan círculo de check: la instalada se marca solo con el chip "Instalada" + botón Jugar. La versión marcada se distingue con una barra lateral que entra animada (opacidad + escala vertical, tiempos de los tokens).

##### 3. Marcar no es abrir (con animación)

- Un clic solo marca la fila (se ilumina con la animación); abrir su configurar o su descarga es explícito: doble clic o flecha — de la fila. `selectVersion` ya no navega; `openVersion` sí (a su descarga si tiene, si no a su configurar).
- Las vistas entran animadas (la key por vista re-dispara `sl-anim-section`).

#### Por qué

- A pedido del owner: nunca pidió descargas simultáneas, el check parecía selección múltiple, tocar una fila saltaba directo sin margen ni animación, y el conjunto se veía feo.

#### API afectada

- `useDownloads()` pierde el mapa (`downloads/current/activeDownloads/viewDownload(id)`) y gana `download/openVersion/viewDownload()` simple; `pause/resume/cancel` ya no llevan id. `VersionList` recibe la descarga única y avisa `select/open/play`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: varias descargas a la vez con tira de cola, checks que parecían multiselección y un clic que saltaba de vista sin animar.
- Ahora: una descarga, filas sin check (barra animada al marcar), doble clic o flecha para abrir, banner para volver a la descarga y animación entre vistas.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend` (compila, 240 módulos).
- Visual: un clic marca con animación sin navegar; doble clic/flecha abre; empezar otra descarga sustituye; el banner salta a la descarga en curso.

### 38. Descargas con versiones oficiales

#### Qué cambió

El panel de Descargas dejó las listas fijas y carga el catálogo oficial:

- Nuevo `frontend/src/Downloads/Versions.ts`: manifiesto de Mojang (`version_manifest_v2.json` → todas las versiones con su tipo y fecha) y versiones por modloader para el Minecraft marcado (Fabric/LegacyFabric/Quilt vía sus metas, Forge vía su `maven-metadata.json`, NeoForge vía su XML filtrado con el mismo mapeo a Minecraft del backend). URLs idénticas a las de Go (`internal/Game/Modloader/Provider`). Cada fuente falla por separado y cae a su respaldo fijo.
- `Downloads.ts`: carga el manifiesto al abrir y los loaders al abrir una versión o cambiar de modloader (sellos contra respuestas viejas, sin watchers: recarga desde los setters). Expone estados (`loading`/`ready`/`error`) y reintentos.
- `VersionList` y `VersionSetup`: avisan cargando / sin conexión con reintentar; la lista y el desplegable muestran lo oficial (o lo de respaldo).
- El sistema de descarga NO se toca: sigue simulado a propósito.

#### Por qué

Para ver cómo se comporta la interfaz con el catálogo real (cientos de versiones,
decenas de loaders por Minecraft) antes de cablear la descarga de verdad.

#### API afectada

Ninguna del backend. Nuevo módulo interno `Downloads/Versions.ts` (se sustituir por
bindings `@wailsjs` al cablear el backend, sin tocar plantillas).

#### Comportamiento anterior/nuevo

Antes: 13 versiones y 3 loaders fijos. Ahora: el manifiesto oficial con buscador y
filtros, y loaders oficiales por versión; sin red se ven los de respaldo con aviso y
reintento.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: abrir Descargas
(lista oficial con "Cargando»"), abrir una versión, cambiar de modloader (versiones
oficiales en el desplegable), cortar la red y reintentar (respaldo + aviso).

### 39. Catálogo declarativo con caducidad y configurar sin aire

#### Qué cambió

##### 1. Catálogo declarativo con caducidad (`internal/Game/Catalog/`)

Todo maven/manifiesto pasa por Go y se sirve desde `cache/json`, pero sin listas
quemadas en la lógica: la única tabla manual es `DefaultSources` (nombre, URL, tipo y
TTL por fila: manifiesto 24h, java-runtime 48h, forge 24h, neoforge 24h). Lo demás es
genérico: descarga atómica, validación JSON/XML, sello de caducidad por archivo (sidecar
`.meta.json`, datos en texto plano), precarga en paralelo limitado y lectura con
whitelist. Caducado se redescarga, vigente ni toca la red. `Engine/Catalog.go` queda
delgado (wrapper + `CatalogDir` + calentado en segundo plano al arrancar, limitado por
TTL). Los métodos `PrefetchCatalogJSONs`/`ReadCatalogJSON` del `DownloadService` no
cambian de firma. Se eliminó el Árbol `frontend/bindings/.../internal/App/` que había
creado un regen no autorizado (sin bindings generados, por orden del owner).

##### 2. Forge carga en el navegador (timeouts por fuente)

El fallo de Forge no era CORS (carga en el navegador): el timeout único de 15s abortaba
el JSON gigante a medias y el navegador solo dice "failed to fetch". `Versions.ts` ahora
espera por fuente (manifiesto y metas 30s, NeoForge 90s, Forge 120s).

##### 3. Configurar sin aire

La vista de configurar encoge el panel a su contenido (`.downloads-panel.is-setup {
height: auto }` según el modo): se acabó el vacío. Se revirtió el estirón de la parrilla
anterior. El explorador conserva sus 640px.

##### 4. Puentes sin bindings no rompen el build

`System.ts` y `Mojang.ts` ya preveían funcionar sin bindings generados (try/catch +
`.d.ts`), pero Vite resolvía sus imports dinámicos en build y petaba al faltar el Árbol.
Se marcaron con `/* @vite-ignore */`: sin bindings devuelven nulo en ejecución, con
bindings resuelven normal.

#### Por qué

El sistema anterior quemaba 4 archivos en el código sin caducidad y duplicaba la cache
compartida; el timeout único mataba al gigante; y el panel fijo de 640px dejaba medio
panel vacío en configurar.

#### API afectada

Ninguna nueva superficie de bindings (pendiente de autorización del owner para regenerar
y cablear el puente de catálogo).

#### Comportamiento anterior/nuevo

Antes: Forge fallaba siempre, no había cache en disco e ir a configurar mostraba aire.
Ahora: Forge tiene margen para bajar, Go calienta `cache/json` con caducidad por
archivo, y configurar se ve compacto.

#### Cómo verificar

`go build ./...` y `go vet` en `launcher/` (ok), `bun run build` en `launcher/frontend`
(ok). Manual: abrir Descargas, configurar una versión con Forge (desplegable oficial), y
revisar `<workDir>/cache/json` con sus `.meta.json` tras arrancar con backend.

### 40. Descargas: archivos con barra completa y modloaders en fila

#### Qué cambió

Rediseño de las dos vistas feas del panel de Descargas (solo presentación, sin tocar
lógica):

- Vista de descarga: cada archivo activo ahora es nombre + % arriba y barra a todo el ancho debajo, dentro de una caja común (antes: nombre a la izquierda y barrita suelta de 6rem a la derecha, descolgada). Con rol `progressbar` y etiqueta por archivo.
- Vista de configurar: las 6 tarjetas de modloader en una sola fila, todas con la misma caja (antes: solo la elegida tenía caja y las demás flotaban) y la elegida marcada con borde de acento.
- El panel compacto (`height: auto`) vale también para la descarga, no solo configurar: se acabó el vacío bajo Pausar/Cancelar. El explorador conserva sus 640px.

#### Por qué

Las barras sueltas parecían rotas y las tarjetas sin caja parecían sin terminar; y el
alto fijo dejaba medio panel vacío en ambas vistas cortas.

#### API afectada

Ninguna (solo `.vue` cableado + `.scss`, sin cambios de lógica ni props).

#### Comportamiento anterior/nuevo

Mismo comportamiento, presentación compacta y consistente.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: abrir una
versión (tarjetas en fila, todas con caja), descargar (archivos con % y barra completa
en caja) y comprobar que el panel se ajusta sin huecos.

### 41. Descargas simple por defecto y fila que abre

#### Qué cambió

La vista de descarga dejaba todos los tecnicismos a la vista y abrir una versión exigía
la flecha:

- Grupos por sección: Cliente, Librerías, Nativos, Recursos y Java ahora son tarjetas con su avance propio (nombre + hechos/totales + mini-barra), en vez de píldoras de texto.
- Detalles plegables: archivos activos y registro van tras el botón "Ver detalles" (plegados por defecto, con chevron que gira). El usuario promedio ve barra, cifras y grupos; quien quiere, despliega.
- La fila entera abre: un clic en la versión abre su configurar/descarga (se eliminó el marcar con un clic + doble clic/flecha, y el `selectVersion` huérfano).

#### Por qué

Todo a lo bruto asusta al que solo quiere descargar Minecraft; los detalles siguen a un
toque para quien los quiera. Y exigir la flecha para lo principal era fricción
innecesaria.

#### API afectada

Ninguna (solo presentación del dominio Descargas).

#### Comportamiento anterior/nuevo

Antes: tecnicismos siempre visibles y apertura solo con flecha/doble clic. Ahora: vista
simple con grupos, detalles a demanda y apertura con un toque en la fila.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar una
versión (grupos con avance, "Ver detalles" pliega/despliega) y tocar cualquier fila del
explorador (abre directo).

### 42. Descargas sin grupos y configurar con carácter

#### Qué cambió

Otra vuelta a las dos vistas del panel de Descargas (solo presentación):

- Descarga: fuera las tarjetas de grupo (Cliente/Librerías/…). La vista queda en barra, cifras, archivos y registro tras "Ver detalles", y acciones. Se retiró su ayudante `sectionPercent`.
- Configurar: cabecera con baldosa del icono del modloader + versión y meta en una línea (incluye el loader, sin título duplicado); resumen solo del peso; tarjetas de modloader en horizontal (icono + nombre, 3 por fila) con la elegida en tinte de acento.

#### Por qué

Las tarjetas de grupo sobraban y la vista de configurar funcionaba pero sin gracia:
título duplicado, resumen redundante y tarjetas verticales sosas.

#### API afectada

Ninguna (plantillas + SCSS del dominio Descargas).

#### Comportamiento anterior/nuevo

Mismo comportamiento, vistas más directas.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: configurar una
versión (cabecera con icono, loaders horizontales) y descargar (sin tarjetas de grupo,
detalles plegables).

### 43. Descargas: panel de instalación a nivel premium

#### Qué cambió

La vista de descarga dedicada (`DownloadDetail`) sube al nivel de la referencia del
owner (anillo central, tarjetas de cifras, archivo en curso y progreso por elemento),
sin clonar tal cual y respetando el sistema de diseño:

- Cabecera de instalación: icono del bloque + "Instalar {versión}" y "Descargando {versión} — {modloader}", con el chip de estado a la derecha.
- Héroe con anillo de progreso SVG (porcentaje centrado, `progressbar` con `aria-valuenow`), píldora de estado con punto, resumen "Descargado X de Y — velocidad — ETA" y pliegue "Mostrar/Ocultar detalles" (desplegado por defecto).
- Tarjetas de cifras (4): archivos, megabytes, en cola y velocidad; en paneles estrechos van de dos en dos.
- Con detalles visibles: tarjeta "Descargando" (archivo en curso monoespaciado con su barra, sección y %), lista "Progreso por elemento x/y" (tarjeta por sección con nombre, %, barra y "hechos/totales archivos — MB/MB") y registro con las Últimas 8 líneas.
- `formatMb` pasa a coma española (`73,2 MB`) y la velocidad se expone igual (`speedText`); el truncado con `…` evita que hashes o rutas largas rompan el panel (regla del widget de descargas, que ya venía de la 2.5.0).
- Entradas escalonadas con `UiMotion` y foco visible con `var(--ui-focus-ring)`; superficies planas con `var(--color-*)` y `var(--ui-*)`, sin gradientes ni brillos.

#### Por qué

La vista se había quedado mínima (barra lineal + cifras + archivos tras "Ver detalles")
tras retirar las tarjetas de grupo en el [cambio 42](#42-descargas-sin-grupos-y-configurar-con-caracter); la referencia del owner pide el
panel completo con anillo y progreso por elemento.

#### API afectada

Ninguna (solo presentación del dominio Descargas: `DownloadDetail.vue/.ts` + su `.scss`,
más formato de `formatMb` en `Downloads.ts`). Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Mismo comportamiento y simulación; vista más completa: antes barra y detalles plegados,
ahora anillo, cifras, archivo en curso y elementos visibles con pliegue.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok) y `go build ./...` en
`launcher/` (ok). Manual: abrir Descargas, descargar una versión y comprobar anillo,
cifras, archivo en curso, elementos, registro y Pausar/Cancelar.

### 44. Descargas en dos columnas con pie fijo

#### Qué cambió

Reestructura del panel de descarga (`DownloadDetail`) según el esquema del owner
(círculo | datos):

- Principal en dos columnas: anillo a la izquierda y datos a la derecha (resumen, tarjetas de cifras y progreso por elemento reducido a porcentaje, siempre visible).
- Los detalles completos (archivo en curso, detalle por elemento y registro) siguen tras el pliegue "Mostrar/Ocultar detalles".
- Acciones fijadas al pie: el contenido desplaza en `.detail-scroll` y Pausar/Reanudar/Cancelar quedan fuera del scroll con borde superior, siempre a mano.
- Nueva variante `danger` en la librería Ui (`UiButton`): Pausar/Reanudar en `primary`, Cancelar en `danger`. El estilo vive en la librería, no como override externo.

#### Por qué

Con todo en un solo contenedor con scroll, los botones se iban al fondo y obligaban a
bajar para pausar o cancelar; además iban en `ghost` y parecían sin estilo.

#### API afectada

`UiButtonVariant` suma `&#x27;danger&#x27;` (librería compartida, sin cambios de
bindings Go). `DownloadDetail` mantiene sus avisos.

#### Comportamiento anterior/nuevo

Mismo flujo; layout en dos columnas y controles siempre visibles y con estilo.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar una
versión con detalles abiertos y comprobar que Pausar/Cancelar no se mueven al hacer
scroll.

### 45. Descargas: sin duplicados, fase de verificación y pantalla de terminado

#### Qué cambió

El panel de descarga deja de ser una sola vista y pasa por tres fases con cabecera
única:

- Sin duplicados: la versión y el estado salen una sola vez en la cabecera (`headTitle`/`headMeta` según estado); se retiró el bloque lateral que repetía ambos.
- Verificando: al llegar al 100 % la descarga pasa a `verifying` (estado que ya existía en `MockDownloadState`): bloque compacto con spinner (keyframes `sl-spin` en `_motion.scss`, respeta `[data-anim=&#x27;off&#x27;]`), "Verificando archivos»", verificados x/y, % y archivo en curso. El modal se encoge solo (panel compacto).
- Terminado: anillo al 100 % con check, versión instalada, opciones (Iniciar versión en `primary`, Descargar de nuevo y Volver atrás en `ghost`) y datos técnicos plegables (descargados, no descargados, verificados). Sin pie de acciones: las opciones viven en el cuerpo.
- Respeta la config: `verifyAfterDownload` refleja Ajustes → Descargas → Integridad ("Verificar cada descarga" / "Omitir verificación"); apagada, la descarga pasa directo a completada. Sin backend es local; al cablear Go leer» la config real. `Downloads.vue` cablea los nuevos avisos `play` (lanza la versión) y `back` (vuelve al explorador).

#### Por qué

Al terminar la descarga no había verificación visible ni pantalla de cierre: el panel se
quedaba en 100 % con "Descargar de nuevo" y la versión y el estado salían dos veces.

#### API afectada

`MockDownload` suma `verifyPercent`, `verifyCurrent`, `verifiedFiles` y `failedFiles`;
`useDownloads` expone `verifyAfterDownload`; `DownloadDetail` emite `play` y `back`. Sin
cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: al 100 % pasaba directo a completada. Ahora: 100 % → verificando (unos segundos)
→ terminada con opciones; con la verificación desactivada, directo a terminada.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar una
versión (ver fase de verificación y pantalla de terminado con Iniciar/Descargar de
nuevo/Volver), y con `verifyAfterDownload` en `false` comprobar que salta la
verificación.

### 46. Descargas con transiciones y motion decente

#### Qué cambió

Pasada de pulido al panel de descarga (`DownloadDetail`), solo presentación y motion con
el sistema del repo:

- Transición entre fases: el contenido vive en `.detail-phase` con `key` por fase (`progress`/`verifying`/`completed`) y entra con `var(--sl-anim-section)`, igual que `.downloads-view`: al pasar de 100 % a verificando y a terminado se nota el cambio.
- Check con aparición con escala (`sl-pop-in`, nuevo keyframe global en `_motion.scss`) y título de verificación con pulso tenue (`sl-pulse-soft`, ya existía).
- Entradas escalonadas con el mecanismo global `data-enter` + `--index`: tarjetas de cifras, filas por elemento, opciones de terminado y datos técnicos.
- Números tabulares (`tabular-nums`) en anillo, cifras, porcentajes y datos: las cifras que cambian cada 200 ms ya no bailan de ancho.
- Transiciones suaves en chip de estado y puntos de elemento al completarse.

#### Por qué

El panel funcionaba pero se veía vago: los cambios de fase eran instantáneos y las
cifras saltaban.

#### API afectada

Ninguna (solo `.vue` cableado + `.scss` + un keyframe global reutilizable; `phaseKey` es
interno de la vista). Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Mismo flujo y datos; fases con entrada animada, stagger y números estables. Todo respeta
`[data-anim=&#x27;off&#x27;]` y la curva/tiempos de los tokens.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar una
versión y ver la transición a verificando y a terminado; con animaciones desactivadas no
hay movimiento.

### 47. Descargas sin scroll parásito y verificación en dos columnas

#### Qué cambió

Pulido del panel de descarga (`DownloadDetail`), solo presentación:

- Sin scroll parásito: las entradas animadas desplazan -10px dentro del contenedor con scroll y eso abría barras y movía el contenido. Ahora `.detail-scroll` oculta el eje X y reserva la barra vertical (`scrollbar-gutter: stable`), y `.detail-phase` contiene su propio desborde: las animaciones ya no provocan scroll ni saltos.
- Verificación en dos columnas según el esquema del owner: progreso a la izquierda (spinner + %) y card en vivo a la derecha que imprime lo que se verifica (archivo actual con `>` más las Últimas líneas del registro y el conteo). La card tiene altura mínima para no vibrar al cambiar el texto.
- Detalles: números tabulares también en el resumen y el archivo en curso, y la verificación se apila en paneles estrechos.

#### Por qué

Las animaciones de entrada generaban scroll dentro del modal y la verificación era un
bloque centrado vago en vez de las dos columnas pedidas.

#### API afectada

Ninguna (solo `.vue` cableado + `.scss` del dominio). Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Mismo flujo y datos; sin barras de scroll fantasma y con la verificación en progreso +
card en vivo.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar una
versión con detalles abiertos (sin scroll horizontal ni saltos al entrar bloques) y ver
la fase de verificación en dos columnas.

### 48. Descargas con scroll devuelto y verificación decente

#### Qué cambió

Dos correcciones al panel de descarga (`DownloadDetail`), solo presentación:

- Scroll devuelto: `.detail-phase` llevaba `overflow: hidden` sin `flex-shrink: 0` y, como hijo flexible, se encogía recortando el contenido en vez de dejar desplazar al padre. Con `flex-shrink: 0` conserva su altura y el scroll vuelve; se mantiene el contenedor del desborde para que las animaciones no generen scroll parásito.
- Verificación decente: el spinner suelto con % debajo se sustituye por un mini-anillo determinado (reutiliza pista, relleno y centro del anillo grande) con el % dentro y rol `progressbar`; la card terminal suma barra fina de avance y el título usa puntos suspensivos animados (`sl-dots`, keyframe global nuevo, respeta `[data-anim=&#x27;off&#x27;]`).
- Se conservan los cambios del owner en la hoja (`margin` del anillo y columna lateral delimitada), adaptados: el `margin-left` inválido se retiró (el grid ya da el aire) y el `linear-gradient` se cambió por regla lateral plana, ya que los gradientes estén vetados en el repo.

#### Por qué

Sin scroll no se veían las tarjetas de detalle, y la verificación con spinner pobre
desentonaba con el resto del panel.

#### API afectada

`useDownloadDetail` expone `verifyRingOffset` (interno de la vista). Sin cambios de
bindings Go.

#### Comportamiento anterior/nuevo

Mismo flujo y datos; con detalles abiertos se vuelve a desplazar, y la verificación
muestra mini-anillo + card con barra.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar con
detalles abiertos (scroll hasta el final) y ver la fase de verificación completa.

### 49. Descargas con retroceso animado y vistas con vida

#### Qué cambió

Otra pasada al panel de Descargas (mismo dominio, sin backend):

- Volver atrás con animación: el panel lleva sentido de navegación (`navDirection` adelante/atrás + `navToken` que sella cada cambio para re-montar la vista aunque se vuelva a la misma). Ir adelante entra desde la derecha y volver entra desde la izquierda (`sl-section-in-back`, keyframe global nuevo).
- Selección de modloader con vida: tarjetas escalonadas, icono de cabecera que se re-anima al cambiar de loader y check con pop en la tarjeta elegida.
- Descarga: chip de estado con punto vivo que pulsa mientras hay actividad.
- Verificación: cursor de terminal parpadeante tras el archivo en curso.
- Finalización con más datos: fila de cifras (tamaño, archivos, verificados, duración calculada de los pasos de simulación) además de las opciones y los datos técnicos.

#### Por qué

Faltaba feedback de movimiento en ir/volver y en la elección de modloader, y la pantalla
de terminado contaba poco para lo que ya se sabe de la descarga.

#### API afectada

`useDownloads` expone `navDirection`/`navToken`; `useDownloadDetail` expone
`durationText`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Mismo flujo; transiciones direccionales entre vistas y más datos al terminar.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: navegar
explorador → configurar (animación según sentido), elegir modloaders, descargar hasta el
terminado y ver las cifras.

### 50. Descargas reales con el backend Go

#### Qué cambió

El panel de Descargas baja Minecraft de verdad (cola global, `ver-`, equivalente a un
`.minecraft`: sin instancias ni `shared`):

- Puente nuevo `Common/NativeWails/Download.ts` (primer puente real: `StartFullDownload`, `GetDownloadStatus`, `Pause/Resume/Cancel`, `ListDownloadedVersions`, versiones y resolución de modloaders, `InstallModLoader` e interruptor de eventos `download_*`/`modloader_*`). Todo `@wailsjs`/`@wailsio` vive ahí; `tryNative` vuelve a intentar de verdad y cae al respaldo sin backend.
- `Downloads.ts` arranca con `StartFullDownload` (usa la config real: reintentos, Java, verificación) y sigue por sondeo cada segundo + eventos en vivo; pausar, reanudar y cancelar pegan al backend. Sin backend cae a la simulación con la misma forma. Si el estado desaparece (el backend purga los terminales a los 30 s) se cierra el flujo sin romper la UI.
- Instaladas de verdad (`ListDownloadedVersions`) y versiones de modloaders primero del backend, luego las metas directas.
- Modloaders con paso extra: tras la versión base se resuelve la versión (`recommended` si es "Última") y se instala con `InstallModLoader`, seguido por eventos de su sesión (resolviendo → bajando → instalando → instalado o error). La UI muestra la fase con su anillo y terminal propios; el fallo del loader deja la base instalada y avisa. `verifyAfterDownload` queda solo para la simulación (lo real lo decide la config).
- Sin cambios de Go: los bindings y eventos ya existían y llegan al frontend.

#### Por qué

El panel era 100 % simulado; la documentación
(`website/web/public/docs/jugar/descargas.md`) describe cola global con pausa,
reanudación, verificación y modloaders con instalación propia, y el panel ya tenía que
hablar con ella.

#### API afectada

`MockDownload` suma `backendId`, `loaderInstall`, `errorMessage` y `elapsedSeconds` (+
tipo `MockLoaderInstall`); `useDownloads` expone lo mismo de antes; `DownloadDetail`
emite igual y suma la fase del loader. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: todo simulado y `Jugar` avisaba sin backend. Ahora: con backend descarga, pausa,
reanuda, cancela, verifica e instala modloaders de verdad; sin backend todo sigue igual
que antes. El lanzamiento sigue en memoria (necesita cuentas: otra tarea).

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual en el launcher
real: descargar una versión (progreso, pausa, reanudación y cancelación reales), una con
Forge (paso extra visible) y comprobar la versión instalada en disco.

### 51. Descargas que sobreviven al panel + widget flotante

#### Qué cambió

- Estado compartido: todo el estado de `useDownloads` vive en el módulo en vez de en el montaje del panel, y al desmontar ya no se paran temporizadores ni eventos (solo se refresca el catálogo al abrir). Salir del panel a media descarga y volver muestra la misma descarga viva en su punto real, no un "ya descargado" fantasma. `useDownloads` acepta cierre opcional y hay cableado ligero `useActiveDownload` para lectores sin efectos de panel.
- Widget flotante `Widgets/Components/DownloadWidget/` (trío `.vue` + `.ts` + `Styles/`, registrado en el barrel): vive en el menú principal abajo a la derecha aunque el panel está cerrado y muestra versión y fase, barra, `% — velocidad — ETA` (o paso del modloader) y controles Ver (abre el panel en su descarga), Pausar/Reanudar y Cancelar. Solo aparece con algo en curso.

#### Por qué

El estado moría con el panel (temporizadores y eventos se paraban al desmontar): al
volver, el panel no sabía de la descarga que seguía corriendo en el backend y enseñaba
otra cosa. Además no había forma de ver ni controlar la descarga sin tener el panel
abierto.

#### API afectada

`useDownloads(emitClose→)` y `useActiveDownload()` nuevo; `MainMenu` suma
`openDownloadsPanel`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: cerrar el panel mataba el seguimiento y reabrir desinformaba. Ahora: la descarga
sigue viva al cerrar, el widget la muestra y Ver devuelve al punto exacto.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: descargar,
cerrar el panel (el widget sigue con % y ETA), pausar/cancelar desde el widget y pulsar
Ver para volver a la descarga.

## Juego, instancias y modloaders

### 52. Versión a jugar real y modloaders compatibles

#### Qué cambió

Se acabó el preset `1.21.4` fijo del Dock:

- Selección real (`MainMenu/Components/VersionSelector/VersionSelection.ts`, módulo compartido): la elegida es la marcada si sigue instalada, si no la primera instalada, si no hay instaladas no hay nada. Sin selección se ocultan el selector de versión y el botón Jugar (con animación de entrada al aparecer).
- Mini-modal `VersionPicker` (trío + Escape + atajo a descargas): lista las instaladas con su tipo, marca la elegida y avisa con estado vacío; se abre desde el selector, el Dock y el sidebar.
- Modloaders con compatibilidad: al entrar a configurar se comprueba qué loaders traen versiones para ese Minecraft (backend primero, metas directas después). Sin versiones confirmadas la tarjeta se apaga con "Sin compatible" y aviso ("Sin versión compatible para X: …"); sin dato no se apaga nada. Si la elegida pierde soporte se vuelve a Vanilla con aviso.
- Más vida en modloaders: cada tarjeta muestra su cuenta ("N versiones", "Comprobando»"), los requisitos crecen (Java, versión con tipo y fecha, peso y modloader elegido) y Descargar se deshabilita sin loader válido. Jugar del Dock avisa en memoria (el lanzamiento real necesita cuentas: otra tarea).

#### Por qué

El Dock enseñaba una versión de ejemplo que ni siquiera existía, Jugar aparecía sin nada
que jugar, no había forma de elegir versión y cualquier modloader parecía valer para
cualquier Minecraft.

#### API afectada

`useVersionSelection` y `checkLoaderAvailability` nuevos; `Downloads/Index` expone
`useDownloads` y `LoaderAvailability`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: `1.21.4` fijo y Jugar siempre visible. Ahora: sin instaladas no hay ni selector
ni Jugar; con instaladas se elige en el modal y los loaders imposibles se apagan solos.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: sin versiones
(Dock limpio) → descargar una (aparecen selector y Jugar animados) → abrir el modal y
elegir → configurar una antigua con Forge (tarjetas apagadas + aviso) y ver requisitos
completos.

### 54. Ajustes que cargan, Jugar de verdad y picker con filtros

#### Qué cambió

- Ajustes que cargan y guardan: puente real `Common/NativeWails/Config.ts` (`GetConfig`, `GetMinecraftConfig`, `TotalRAMGB`, `DetectJavaInstallations`, `ApplyDownloadPreset`, `SetProxy` completo y setters directos) + presencia en `Account.ts`. `SettingsBackend` mapea la config a la foto del panel (interruptores, números y textos con sus valores reales, proxy agrupado, `javaMode` traducido en ambos sentidos, puerto y dimensiones saneados) y persiste cada cambio al toque; lo sin ajuste (apariencia, música, `hideLauncher`, `startWithSystem`) sigue en memoria como antes.
- Jugar ejecuta Minecraft: `NativeWails/Game.ts` con `launchVersion` (el motor rellena cuenta, config base y rutas: al frontend le basta la versión) y `playVersion` real con estados y avisos; el Jugar del Dock lanza la elegida. Sin backend todo avisa como antes.
- Mini-modal con filtros: buscador + filtro por tipo (todas, estables, snapshots, antiguas), contador de instaladas, fecha por fila y estado de sin resultados.

#### Por qué

Los Ajustes enseñaban defectos e ignoraban los cambios al salir, Jugar no hacía nada y
el modal solo listaba.

#### API afectada

`useVersionPicker` suma `query/typeFilter/filtered`; `Downloads/Index` expone
`playVersion`; `SettingsBackend` mantiene firma. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: ajustes de adorno, Jugar mudo y modal plano. Ahora: la config carga/guarda de
verdad, Jugar abre el juego y el modal filtra y busca.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual en el launcher
real: abrir Ajustes (valores reales), tocar un ajuste y reabrir (persiste); Jugar desde
el Dock (abre el juego); modal con buscador y filtros.

### 55. Selector con pestañas, config que carga y fase modloader honesta

#### Qué cambió

##### 1. Selector de versiones con 2 pestañas (menú principal)

- `MainMenu/Components/VersionPicker/`: pestaña **Versiones** (juego directo con las instaladas: buscador + filtro por tipo) y pestaña **Perfiles** (perfiles creados de antemano: buscador + filtro por modloader + botón "Crear perfil" aún sin función).
- Los filtros **no van a mano**: los de versiones se leen de los `type` reales de las instaladas y los de perfiles de los `modLoader` reales de los perfiles.
- Modal más grande (36rem, filas con más aire) porque el compacto no se leía.

##### 2. Perfiles jugables y selección que persiste

- `Common/NativeWails/Account.ts`: puente nuevo `listGameProfiles`, `get/setSelectedGameProfile` y `get/setSelectedGameVersion` (usa los bindings ya generados de `AccountService`, sin Go nuevo) + tipo `GameProfile`.
- `VersionSelector/VersionSelection.ts`: elegir versión o perfil se guarda al toque en `launcher_profiles.json` y se restaura al arrancar (salir y entrar ya no vuelve a la primera).

##### 3. La config carga de verdad y se ve en la UI

- `Common/NativeWails/Appearance.ts`: puente real (`Get/UpdateAppearance`, `Get/UpdatePersonalization`, `Get/SetUIScale`, `Get/SetHideLauncher`) en vez de stubs; `System.ts` suma `Get/SetStartWithSystem`.
- `Common/Composables/Appearance.ts`: `loadAppearanceFromBackend()` aplica lo guardado (colores, fuentes, bordes, menú, escala) y `commitAppearance()` persiste al toque.
- `SettingsBackend`: carga y guarda `hideLauncher`, `startWithSystem` y `uiScale` (antes volvían a defecto al reabrir); la foto avisa si vino del backend (`fromBackend`).
- `SettingsModal`: banner visible ("Cargando configuración» / "Configuración cargada desde launcher_config.json" / "Sin backend: valores por defecto") y se quitó el doble `resetAll()` que repintaba defectos.

##### 4. Modloaders sin soporte: botón apagado y aviso

- `Downloads.ts` (`checkLoaderAvailability`): si al menos un modloader respondió para ese Minecraft (hay red y la versión existe), el que falló pasa a `empty` en vez de `unknown`: su tarjeta se deshabilita con "Sin compatible" y sale en el aviso "Sin versión compatible para X: …". Sin red todo queda en `unknown` y se sigue pudiendo intentar con el respaldo.

##### 5. Las instaladas con modloader ya salen en el picker y el explorador

- Causa: `refreshInstalled()` solo marcaba las del manifiesto de Mojang; los directorios de modloaders (`26.3-forge-66.0.9`, `legacyfabric-1.12.2-0.19.5`) nunca coincidían y se perdía aunque el backend las reportaba con su tipo.
- `Download.ts`: `listDownloadedVersions()` devuelve `{id, type}`; `refreshInstalled()` suma las que faltan como entradas propias con su tipo real.
- Nuevo `versionMeta()` (tipo + fecha si hay) usado en picker y explorador.

##### 6. Fase del modloader honesta (detalle, widget y explorador)

- El instalador oficial (Forge) solo manda mensajes, sin avance: ya no se miente con "Paso 0 de 0", "0 %" ni "100 %".
- `DownloadDetail`: chip "Instalando modloader" (antes ponía "Completada" a mitad de fase).
- La fase modloader tiene **consola propia** (otra estática que la descarga): titular cuidado en español + registro en vivo del instalador con bajada sola (ref de función + `onUpdated`), sin anillos, sin barras y sin cifras inventadas. Las líneas crudas del jar oficial viven en la consola, no en el titular.
- `MockLoaderInstall` suma `log[]` (tope 40); los eventos `resolving/downloading/installing` alimentan titular + registro (`friendlyLoaderMessage`, `pushLoaderLine`).
- `MockDownload` suma `loaderPending`: entre la base lista y la sesión del instalador la UI ya enseña fase modloader ("Preparando …") y no se cuela la pantalla de finalizado en medio.
- `DownloadWidget`: título "Instalando X", meta con el mensaje cuidado y barra ocupada en vez del 100 % falso.
- `VersionList`: al volver atrás la fila enseña la actividad (descargando, verificando o instalando modloader, ocupada si no hay avance).

#### Por qué

El picker perdía 2 de 5 instaladas, la config de apariencia se reseteaba al reabrir
Ajustes, y la fase del modloader mentía en cifras y estados en los tres sitios donde se
ve.

#### API afectada

`listDownloadedVersions` ahora devuelve `InstalledVersion[]`; `useVersionSelection` suma
`selectProfile/selectedProfileName`; `useVersionPicker` suma pestañas y perfiles
(`VersionPickerTab`); `useVersionList` suma `activityFor/activityText`;
`loadAppearanceFromBackend` devuelve `Promise<boolean>`; `BackendSnapshot` suma
`fromBackend`; `useSettingsModal` expone `configSource`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: picker con 3 de 5 instaladas, ajustes que volvían a defecto, tarjetas de
modloader clicables sin soporte, y "Completada — 100 % — paso 0 de 0" durante la
instalación. Ahora: todo lo instalado se ve y se juega, la config persiste y lo dice, lo
incompatible se apaga con aviso, y la fase del instalador cuenta lo que sabe sin
inventar cifras.

#### Cómo verificar

`bun run type-check` y `bun run build-only` en `launcher/frontend` (ok). Manual en el
launcher real: picker con 5 instaladas y 2 pestañas; elegir perfil y reabrir (persiste);
Ajustes con banner "cargada desde launcher_config.json"; descargar 26.3 con Forge (chip
instalando, mensaje real, widget ocupado) y volver atrás (la fila lo dice).

### 56. Loader mínimo premium (meta arriba, barra abajo del todo a todo el ancho)

#### Qué cambió

- `Bootstrap/Bootstrap.vue`: el feedback pasa de pila centrada (estado grande + barra gruesa + % debajo) a texto mínimo arriba (estado a la izquierda, % a la derecha) + barra suelta pegada abajo del todo. La intro (`BootstrapIntro`) queda intacta.
- `Bootstrap/Styles/Bootstrap.scss`: texto en 11 px en mayúsculas con interletreado (no compite con las letras de la intro), estado y % juntos y centrados con hueco fijo justo encima de la barra (`bottom: 2.5rem`, sin hueco enorme entre extremos); barra absoluta abajo (`bottom: 0; left: 0; width: 100%; height: 1rem`), sin bordes ni radios, pista en `var(--color-surface-3)` con relleno `var(--color-primary)`; % con cifras tabulares. Entrada escalonada: el texto sube suave (`--sl-anim-field`) y la barra entra con fundido puro y retardo (`--sl-anim-overlay` + 3 pasos de `--ui-stagger`), con relleno hacia atrás para que nada parpadee. Sin gradientes, sin blur ni brillos (plano minimalista con tokens).

#### Por qué

A pedido del owner: la intro está bien, pero el bloque inferior (texto grande + barra
gruesa con borde + % suelto) no le gustaba nada. Ahora es una línea fina sobria con el
estado en pequeño arriba.

#### API afectada

Sin cambios de bindings Go. Misma lógica (`useBootstrap`: fases, textos y progreso
intactos); solo plantilla y estilos.

#### Comportamiento anterior/nuevo

Antes: título de 17 px + barra de 8 px con borde + % centrado debajo, a 34 rem de ancho
y flotando a media altura. Ahora: meta de 11 px en mayúsculas (estado y % juntos y
centrados) + barra de 1 rem pegada abajo del todo a todo el ancho, sin bordes ni radios.

#### Cómo verificar

`bun run type-check` en `launcher/frontend` — limpio. Manual: abrir el launcher, esperar
a que termine la intro y comprobar que el texto queda en pequeño arriba mientras la
barra de 1 rem avanza pegada al borde inferior a todo el ancho.

## Ajustes, juego y análisis de caídas

### 65. Los ajustes de Ajustes sí llegan al juego y el informe de crash explica la causa

#### Qué cambió

Tres cosas que el usuarioistory dejó a medias:

#### 1. Las instancias ignoraban la config global

**Síntoma**: en Ajustes > Juego se activaba el JavaAgent, la pantalla completa, la RAM,
el proxy o los logs detallados y **nada de eso llegaba al juego** al lanzar desde una
instancia. El launcher global sí los aplicaba.

**Causa raíz**: `internal/Game/Instance/Launch.go` construía la configuración de
lanzamiento desde cero (`var adv game.AdvancedConfig`, o sea un `AdvancedConfig`
**vacío**) y solo rellenaba los campos propios de la instancia. La config global del
launcher (la que vive en `launcher_config.json` y baja al motor por
`buildBaseLaunchConfig`) **nunca se copiaba a la instancia**: el motor no se la pasaba,
y la instancia tampoco la pedía.

**Arreglo**:

- `internal/App/Engine/Instance.go`: `LaunchInstance` ahora llama a
  `buildBaseLaunchConfig(cfg)` antes de lanzar, así que la base es la config
  global del launcher.
- `internal/Game/Instance/Launch.go`: la base es esa config global; encima van
  los ajustes propios de la instancia, que son **triestado** (nulo = heredar el
  global). Antes el bloque de herencia solo se ejecutaba si la instancia no
  tenía config avanzada propia, y con ella se perdía todo lo global.
- `internal/Game/Advconfig.go`: `MergeAdvancedConfig` superpone una capa sobre
  la base. Un valor "vacío" (false, 0, "") **no** pisa la base: en Go un bool
  plano no distingue "no informado" de "informado en falso".

Con esto, al jugar desde una instancia se aplican el JavaAgent, la pantalla completa, la
RAM, el proxy, los logs detallados, la verificación previa, la aceleración por hardware,
los argumentos de Java y del juego, el modo de Java, la desofuscación del cliente y la
carpeta `game` separada.

#### 2. La pantalla completa del juego nunca se guardaba

**Síntoma**: el interruptor "Abrir en pantalla completa" de Ajustes > Juego > Ventana no
hacía nada, y el de General > "Pantalla completa" (el del launcher) se movía solo.

**Causa raíz**: las dos secciones usaban la **misma clave** (`fullscreen`) en el mapa de
interruptores del panel. En `SettingsBackend.persistSetting` había **dos `case
'fullscreen'`** en el mismo `switch` y ganaba el primero (`setLauncherFullscreen`): el
`case` que escribía `updateMinecraftConfig({ fullscreen })` era **código muerto**. Al
leer, la línea del launcher se escribía primero y la del juego la pisaba encima.

**Arreglo**: la del launcher pasa a llamarse `launcherFullscreen` y la del juego se
queda con `fullscreen`. Ahora cada una va a su sitio.

#### 3. Ajustes que no se guardaban o no hacían nada

- **Caducidad de la caché (5 deslizadores)** — los valores no se guardaban en ningún sitio: el motor leía una config propia que nunca se persistía — se guardan en `launcher_config.json` (`launcher.cacheTTL*`) y se aplican **en caliente** al gestor de caché
- **"Actualizar ahora" / "Eliminar caché"** — eran **stubs vacíos**: los botones no hacían nada — borran la caché (todas las categorías, o las que caducan)
- **Modo de almacenamiento y carpeta personalizada** — no se guardaban (el backend ya tenía `SetDirectoryMode`) — se guardan en el bootstrap del backend (se aplican al reiniciar, como avisa el panel)

**Causa raíz**: el panel declaraba ajustes que no tenían puente hasta el backend, y el
backend tenía puentes que el panel no llamaba.

**Arreglo**: `internal/Config/v1/Config.go` gana `cacheTTL*`; `cache.Manager` gana
`SetTTLs`; `internal/App/Engine/Config.go` gana `SetCacheTTLs`; `internal/App/App.go` y
el servicio de config los exponen; y el frontend (palabras clave `ttlManifest`,
`ttlAssets`, `ttlVersions`, `ttlModloader`, `ttlJava`, `dirMode`, `customDir`) los lee y
los guarda.

**Detalle**: `frontend/src/Common/NativeWails/MojangBindings.d.ts` declara a mano el
módulo `@wailsjs/internal/App/Services/systemservice` y **hace sombra a los bindings
reales** (solo declara 7 funciones). Por eso `GetDirectorySettings` y `SetDirectoryMode`
no se veían en el type-check: se han añadido a esa declaración. (El fichero dice que lo
ideal sería borrarlo, pero eso pide permiso del owner.)

#### 4. El informe de crash explicaba "Error genérico"

**Síntoma**: al caerse el juego, el informe ponía "Error genérico" y la "causa probable"
enseña las últimas líneas del log **del launcher** (que solo dicen "Game crashed with
exit code 1"), no el error de verdad.

**Causa raíz**: el motivo se sacaba solo del **código de salida** y de una lista de 14
patrones. Un mod que no compila, un mixin roto, una versión de Java inadequate o dos
mods que no se llevan bien **no entran en esa lista**: todo acaba en "error genérico".

**Arreglo**: nuevo `internal/Game/History/CrashAnalysis.go` que **lee el reporte de
crash de verdad** y saca:

- la excepción y su mensaje (gana el "Caused by" si lo hay);
- el **culpable**: la primera clase de la traza que no es de Minecraft, Mojang
  ni la JDK (o sea, la de un mod);
- la **causa** contra diez firmas conocidas (mod que no compiló, mixin que no
  se aplicó, mod que no cargó, versiones de mods que no encajan, Java
  inadequate, memoria, clase principal perdida, caída de la JVM,
  desbordamiento de pila, error genérico con código de salida);
- un **consejo accionable** (pasos concretos) y la confianza de la detección.

El análisis viaja en el evento `game_crashed` (`crashAnalysis`) y se guarda con cada
entrada del historial, así que el informe sigue siendo útil aunque el registro ya no
esté en disco. El panel lo enseña: titular de la causa, la frase que la explica, la
excepción, el culpable, los pasos y la traza.

#### 5. Panel de registros del juego (nuevo)

Nuevo dominio `frontend/src/Logs/` con un panel a pantalla completa (botón "Registros"
en la barra lateral) que:

- **maneja los Minecraft ya abiertos**: lista las partidas en marcha
  (versión, PID) con su log **en vivo** y un botón para detenerlas;
- lista los **registros guardados** (los del launcher y los de cada
  instancia) y permite abrir cualquiera;
- trae ajustes que se guardan en `launcher_config.json` (bloque `gameLogs`):
  autoscroll, mostrar las líneas del launcher, tamaño de letra, cuántas
  líneas se guardan en memoria y si se abre al caerse un juego.

**El log en vivo ya se emitía y nadie lo escuchaba**: el backend difunde el evento
`game_log` (una línea por línea del juego) desde hace tiempo, pero el frontend no estaba
suscrito. Ahora el panel lo consume. Para poder saber de qué partida es cada línea, el
evento lleva la versión y la instancia (`GameLogBroadcastFn` pasó a `func(version,
instance, stream, line string)`).

Botones nuevos: `ListGameLogs`, `ReadGameLog` y `GetLiveGameLog` en el servicio del
juego; `SetGameLogsConfig` en el de configuración. El informe de crash gana un botón
**"Ver registro completo"** que abre el panel con el log de la partida que se cayó.

#### Archivos

- `internal/Game/Instance/Launch.go` + `internal/Game/Advconfig.go`:
  `MergeAdvancedConfig` y la base global del lanzamiento de instancias.
- `internal/App/Engine/Instance.go`: la instancia parte de la config global.
- `internal/Game/History/CrashAnalysis.go` (nuevo) + `internal/Game/Types.go`,
  `internal/Game/Events.go`, `internal/Game/Launcher.go`,
  `internal/Game/History/CrashHistory.go`: el análisis de la causa.
- `internal/Game/Logs.go` (nuevo) + `internal/App/Engine/Logs.go` (nuevo) +
  `internal/App/Services/game.go`: los registros del juego.
- `internal/Config/v1/Config.go`, `internal/Config/Defaults.go`,
  `internal/Config/Launcher.go`, `internal/System/Cache/Cache.go`: los ajustes
  nuevos (caducidad de caché y bloque `gameLogs`).
- `frontend/src/Logs/` (nuevo), `frontend/src/Crash/` (informe nuevo),
  `frontend/src/Settings/SettingsBackend.ts`, `frontend/src/MainMenu/` (el
  botón nuevo) y `frontend/src/Common/NativeWails/` (los puentes).

#### API afectada

- **Bindings nuevos**: `ListGameLogs`, `ReadGameLog`, `GetLiveGameLog` (servicio
  del juego) y `SetCacheTTLs`, `SetGameLogsConfig` (servicio de config).
- **Claves nuevas en `launcher_config.json`**: `launcher.cacheTTLManifest`,
  `launcher.cacheTTLAssets`, `launcher.cacheTTLVersions`,
  `launcher.cacheTTLModloader`, `launcher.cacheTTLJava` y el bloque `gameLogs`
  (`autoScroll`, `showLauncherLines`, `fontSize`, `maxLines`, `openOnCrash`).
  Una config vieja sin esas claves cae en los defectos: no cambia de aspecto.
- **Evento nuevo**: `game_log` pasa a traer `version` e `instance` (además de
  `level` y `message`).

#### Cómo verificar

- `go build ./...` y `go vet ./internal/...` en `launcher` — pasan.
- `bunx vue-tsc --build --force` y `bun run build` en `launcher/frontend` —
  pasan.

## Registros del launcher y del juego

### 67. Panel de registros maestro: pestañas de procesos, juego y launcher, con PID y log plano

#### Qué cambió

El panel de registros (el dominio `frontend/src/Logs/`) se rehízo como **panel maestro**
con **tres pestañas** que **nunca se mezclan**:

1. **Procesos** — los Minecraft **en marcha**: su versión, su **PID**, su
   hora de arranque y su estado, con un botón **«Forzar cierre»**. Al elegir
   uno se ve **el log que está escribiendo el proceso** (su salida real, en
   vivo).
2. **Logs del Juego** — el historial de los registros de las partidas (los de
   `logs/game/` y los de cada instancia).
3. **Logs del Launcher** — los registros del propio launcher (uno por día);
   el que se está escribiendo ahora se marca **«en vivo»** y se actualiza en
   vivo.

Antes todo vivía en la misma lista (el log del launcher y el de las partidas salían
mezclados) y el área del log era una "burbuja" (marco redondeado flotando sobre el
fondo).

**1. El log en vivo es el del proceso, no el del launcher**

El registro de una partida lo escriben **dos manos**: el launcher (sus líneas
`[LAUNCHER]` y el bloque de arranque) y el **proceso de Minecraft** (su salida por
stdout/stderr, que va directo al fichero). El evento `game_log` solo recogía las líneas
del launcher, así que el panel en vivo se quedaba con el arranque y **nunca teach la
salida del juego**.

Ahora el panel lee **el registro del proceso** (el fichero, que es la fuente de verdad)
y **empieza en la marca `GAME OUTPUT FOLLOWS`**: lo que sale es la salida del juego, no
el bloque de arranque del launcher. La lectura es incremental (`ReadLiveGameLogChunk`):
el backend devuelve **solo lo nuevo** desde la posición anterior y el frontend lo va
pegando.

**2. La salida del juego sale con los acentos correctos**

La JVM escribe su salida en la **página de códigos del sistema** (cp1252 en Windows): un
"ú" llega como un solo byte `0xFA`. Al leer el registro como UTF-8, esos bytes salían
como **"todav�a"** (el carácter de reemplazo).

Ahora los registros se decodifican **con cp1252 como alternativa**: los bytes sueltos
que no forman UTF-8 se interpretan en cp1252 y el texto sale bien
(`internal/Game/Gamelog/Decode.go`).

**3. El log ya no es una burbuja**

El visor es una **superficie plana a sangre**: sin marco, sin esquinas redondeadas y sin
marco flotante, con el monoespaciado a **13 px fijos** (ya no se personaliza).

**4. Los dos ajustes de siempre, encendidos**

**Autoscroll** y **Líneas del launcher** arrancan **encendidos** y se pueden apagar en
caliente. Ya no se guardan en `launcher_config.json`: son preferencias de la sesión del
panel (guardarlas solo servía para que una config vieja los dejara apagados para
siempre). «Abrir al caerse» sigue siendo un ajuste guardado.

**5. El tamaño de la letra deja de ser un ajuste**

Desaparecen el deslizador de «Tamaño de letra» y las claves `autoScroll`,
`showLauncherLines` y `fontSize` del bloque `gameLogs` de la config. La letra del log es
**13 px fijos** (estilo del visor, sin ajuste).

#### El bug de la letra a 0 px

**Síntoma**: al abrir el panel por primera vez, el texto del log salía a **0 px** (no se
leía nada) hasta tocar el deslizador.

**Causa raíz**: `getGameLogsSettings()` leía `raw.fontSize ?? 12`. El `??` solo salta
con `null`/`undefined`: una config con `fontSize: 0` (o sin el bloque `gameLogs` ya
escrito) traía **0**, y `0 ?? 12` es **0**. El deslizador iba a 0 y el `pre` se quedaba
sin texto.

**Arreglo**: el tamaño deja de ser un ajuste (13 px fijos en el SCSS del visor), así que
el valor guardado ya no puede caer en 0. Además `maxLines` se normaliza en el backend
(`GameLogsConfigValue`) y el frontend vuelve al defecto cuando el valor no es un número
positivo.

#### Archivos

- **Backend**: `internal/Game/Config.go` (`GameID` en la configuración de
  lanzamiento), `internal/Game/Manager.go` (el id de la partida se reserva
  **antes** de arrancar y viaja en el log en vivo), `internal/Game/Launcher.go`
  (la partida nace con su id y el log se difunde con él),
  `internal/App/Engine/Engine.go` (el evento `game_log` lleva `gameId`),
  `internal/App/Engine/Logs.go` (`ListLauncherLogs`, `ReadLauncherLog`,
  `CurrentLauncherLog`, `ReadLiveGameLogChunk`),
  `internal/App/Services/game.go` (los bindings nuevos),
  `internal/Game/Livelog.go` (nuevo: la lectura incremental del registro del
  proceso y el punto donde empieza la salida del juego),
  `internal/Game/Gamelog/Decode.go` (nuevo: la lectura con cp1252 como
  alternativa), `internal/Game/Logs.go` (los registros se decodifican),
  `internal/Game/Gamelog/Game_log.go` (el registro del launcher se abre con
  `O_APPEND`: sin eso sus líneas pisaban la salida del proceso),
  `internal/System/Logger/Logger.go` (`LogDir`),
  `internal/Config/v1/Config.go`, `internal/Config/Defaults.go` e
  `internal/Config/Launcher.go` (el bloque `gameLogs` se queda con `maxLines`
  y `openOnCrash`).
- **Frontend**: `frontend/src/Logs/` reescrito (vista, lógica, estilos,
  formatos, tienda y **cuatro componentes nuevos**: `LogsTabs`, `LogsProcesses`,
  `LogsFiles` y `LogsViewer`), `frontend/src/Common/NativeWails/{Game,Config,Download}.ts`
  (los puentes nuevos, el `engine_log` en la lista de eventos y los ajustes
  simplificados).

#### API afectada

- **Bindings nuevos**: `ListLauncherLogs`, `ReadLauncherLog`,
  `CurrentLauncherLog` y `ReadLiveGameLogChunk` (servicio del juego). Los
  bindings se regeneraron con `wails3 generate bindings -clean=true -ts -i`
  (la tarea del proyecto).
- **`game_log`**: ahora trae también `gameId` (además de `version`,
  `instance`, `level` y `message`).
- **`engine_log`**: el frontend ya lo escucha (trae `level` y `message`); es
  el log en vivo del launcher.
- **`launcher_config.json`**: el bloque `gameLogs` se queda con `maxLines` y
  `openOnCrash`. Las claves `autoScroll`, `showLauncherLines` y `fontSize` de
  una config vieja se **ignoran** (no rompen la carga: el JSON ignora las
  claves desconocidas) y se reescriben al guardar.
- **`LaunchConfig`**: el campo nuevo `GameID` (lo rellena el motor; el
  frontend lo manda vacío).

#### Comportamiento anterior/nuevo

- **Antes**: una sola lista con los registros del launcher y los de las
  partidas mezclados; el log en vivo solo enseñaba las líneas del launcher
  (la salida del juego nunca salía) y con los acentos rotos ("todav�a"); el
  log se pintaba en una burbuja; el tamaño de letra salía a 0 px la primera
  vez; el autoscroll y las líneas del launcher arrancaban apagados; los
  procesos en marcha vivían dentro de la lista de registros del juego.
- **Ahora**: tres pestañas (procesos / logs del juego / logs del launcher);
  cada partida en marcha con su PID y su log **real del proceso** en vivo,
  leído del registro y con los acentos correctos; superficie plana a 13 px
  fijos; autoscroll y líneas del launcher encendidos de salida.

#### Cómo verificar

- `go build ./...` y `go vet ./internal/...` en `launcher` — pasan.
- `go test ./internal/Game/... ./internal/App/Engine/` — pasa (tests nuevos: la
  lectura de los registros con cp1252 como alternativa, el punto donde
  empieza la salida del juego y la lectura incremental del registro de una
  partida en marcha; y que los registros del launcher se listan, se leen y no
  se puede leer un fichero fuera de su carpeta).
- `wails3 generate bindings -clean=true -ts -i` — regenera los bindings con
  los métodos nuevos (`ListLauncherLogs`, `ReadLauncherLog`,
  `CurrentLauncherLog`, `ReadLiveGameLogChunk`).
- `bun run build` en `launcher/frontend` (type-check + Vite) — pasa, sin
  avisos de `INEFFECTIVE_DYNAMIC_IMPORT` (el panel sale en su propio chunk:
  `dist/backend/LogsPanel-*.js`).
- `wails3 build` en `launcher` — pasa (binario en `bin/steplauncher.exe`).
- **En la app compilada, con un 1.7.10 de verdad en marcha**: la pestaña
  **Procesos** (con su contador) sale sola, con la partida **1.7.10**, su
  **PID 4996**, su hora de arranque y el botón de forzar cierre; a la derecha
  se ve **la salida del proceso** (no el bloque de arranque del launcher):
  `Starting up SoundSystem...`, `[Client thread/INFO]: LWJGL Version: 2.9.1`,
  `[22:32:10] [Client thread/INFO]: Created: 256x256 textures/items-atlas`…;
  al subir se ven las líneas con tilde **bien** («Menú amigos», «Menú
  Realms», «Modelo del jugador», «Redirección de sesión», «Iniciando capa
  Minecraft») y la línea del launcher que va después de la marca
  (`[LAUNCHER] Minecraft launched (PID: 4996)`). Las otras dos pestañas
  enseñan su historial (21 registros del juego, 14 del launcher) sin mezclar
  nada con los procesos.

### 70. Panel de registros: accesibilidad, foco y seguridad al borrar

#### Qué cambió

Mejoras del panel siguiendo las Web Interface Guidelines, sin cambiar su
funcionamiento: el visor anuncia las líneas nuevas como región viva
(`role="log"` con `aria-live="polite"`), las listas de registros y procesos
ganan anillo de foco visible al tabular, las pestañas se recorren con las
flechas del teclado y el botón de «Borrar todos los registros» pide
confirmación antes de actuar. Las superficies de scroll contienen el
rebote (`overscroll-behavior: contain`) y las animaciones se apagan bajo
`prefers-reduced-motion`. El botón de la librería Ui también gana su anillo
de foco visible.

#### Por qué

El panel estaba completo funcionalmente pero le faltaban los detalles de
accesibilidad y seguridad que piden las guías de interfaz: foco visible en
todos los interactivos, navegación por teclado entre pestañas, confirmación
en la acción destructiva y respeto a la preferencia de movimiento reducido.

#### API afectada

- Sin cambios de bindings Go. Solo frontend: `Logs/Components/LogsViewer/LogsViewer.vue`,
  `Logs/Components/LogsFiles/Styles/LogsFiles.scss`,
  `Logs/Components/LogsTabs/LogsTabs.ts` y `.vue`,
  `Logs/LogsPanel.ts`, `Logs/Styles/LogsPanel.scss`,
  `Logs/Components/LogsViewer/Styles/LogsViewer.scss` y
  `Common/Components/Ui/UiButton/Styles/UiButton.scss`.

#### Comportamiento anterior/nuevo

- **Antes**: borrar todos los registros era inmediato; las filas de la lista
  no mostraban foco al tabular; las pestañas solo se cambiaban con el ratón;
  el visor no anunciaba las líneas nuevas.
- **Ahora**: confirmación antes de borrar; foco visible en las filas y en
  los botones; flechas izquierda/derecha cambian de pestaña; el visor es
  región viva para lectores de pantalla.

#### Cómo verificar

- `bun run build` en `launcher/frontend` — pasa (type-check + Vite), sin
  avisos de `INEFFECTIVE_DYNAMIC_IMPORT`.

### 71. Panel de registros: rediseño visual y corrección de «Abrir registro»

#### Qué cambió

Rediseño visual del panel de registros (mismo funcionamiento, mejor aspecto y
layout): tarjetas con sombra y elevación al pasar el ratón para las filas de
registros y procesos, pestañas con fondo activo, barra superior y toolbar con
más aire, visor enmarcado con sombra y mejor padding, y columna lateral más
ancha. El botón «Abrir registro» (que antes no hacía nada en Windows) ahora
abre el archivo con la aplicación por defecto: `OpenFileDefault` espera a que
el comando termine (`cmd.Run()` en vez de `cmd.Start()`) y devuelve el error
real en vez de perderlo.

#### Por qué

El usuario pedía mejorar tanto los estilos como el layout del panel: las filas
eran planas y el visor flotaba sin marco, lo que daba sensación de interfaz
inacabada. Además «Abrir registro» no funcionaba porque `cmd.Start()` no
esperaba a que el sistema intentara abrir el archivo y el fallo se perdía.

#### API afectada

- Sin cambios de bindings Go. Backend: `internal/Game/Process/Open.go`
  (`OpenFileDefault` y `OpenInExplorer` pasan a `cmd.Run()`).
- Frontend: `Logs/Styles/LogsPanel.scss`, `Logs/Components/LogsFiles/Styles/LogsFiles.scss`,
  `Logs/Components/LogsProcesses/Styles/LogsProcesses.scss`,
  `Logs/Components/LogsViewer/Styles/LogsViewer.scss`,
  `Logs/Components/LogsTabs/Styles/LogsTabs.scss`.

#### Comportamiento anterior/nuevo

- **Antes**: filas planas sin elevación, visor a sangre sin marco, botón
  «Abrir registro» sin efecto en Windows.
- **Ahora**: filas en tarjeta con elevación al hover, visor enmarcado, y
  «Abrir registro» abre el archivo en el visor por defecto del sistema.

#### Cómo verificar

- `go build ./...` en `launcher` — pasa.
- `bun run build` en `launcher/frontend` — pasa (type-check + Vite).

### 72. Visor de registros con niveles coloreados: errores en rojo, avisos en ámbar

#### Qué cambió

El visor del panel de registros pinta ahora cada línea por separado y colorea
su texto según la severidad detectada: los errores (ERROR, SEVERE, FATAL, la
salida `stderr` del proceso) en rojo plano, los avisos (WARN, WARNING) en
ámbar y el ruido de depuración (DEBUG, TRACE, VERBOSE) en gris tenue. Las
líneas del informe de arranque del launcher dentro del log de una partida van
en tono apagado para distinguirlas de la salida del juego. La salida normal
(INFO) no cambia de color a propósito: solo se destacan los puntos donde hay
que mirar. Sin gradientes ni glows: colores planos del sistema de diseño.

#### Por qué

El usuario pedía que el panel «no se viese tan soso». El visor anterior
mostraba el log como un bloque de texto uniforme en un solo color, y rastrear
un fallo dentro de cientos de líneas iguales obligaba a leerlo todo. Con la
severidad coloreada se localiza de un vistazo dónde empezó el problema.

#### API afectada

- Sin cambios de bindings Go ni de backend.
- Frontend: `Logs/Types.ts` (tipo `GameLogSeverity` nuevo y campo `severity`
  en `LogLine`), `Logs/LogsPanel.ts` (detección de severidad y líneas del
  visor), `Logs/LogsPanel.vue`, `Logs/Components/LogsViewer/LogsViewer.ts`,
  `Logs/Components/LogsViewer/LogsViewer.vue` y su hoja `Styles/LogsViewer.scss`.

#### Comportamiento anterior/nuevo

- **Antes**: el visor recibía el log como un solo texto plano (un `<pre>` con
  todas las líneas juntas) y lo pintaba entero en el color del texto.
- **Ahora**: el panel envía las líneas ya parseadas (nivel + severidad) y el
  visor pinta una por una, coloreando solo avisos, errores, depuración y el
  bloque del launcher; el autoscroll, el corte al usuario leyendo arriba y el
  límite de líneas funcionan igual que antes.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` — pasa.
- Abrir el panel de registros con partidas antiguas que tengan errores: las
  líneas de ERROR aparecen en rojo, las de WARN en ámbar y las de DEBUG en
  gris tenue; la lista, el autoscroll y «Abrir registro» se comportan igual.

## Desofuscación del cliente

### 64. Desofuscación del cliente (experimental): el juego arranca con el jar remapeado

#### Qué cambió

El interruptor **"Desofuscación del cliente"** de Ajustes > Experimental
(`minecraftConfig.deobfuscateClient`) ya no es decorativo: antes se guardaba en la
config y se escribía en el log, pero **ningún camino de código lo leía**. Ahora, al
arrancar, el launcher genera una copia con los nombres legibles del jar del cliente y
**usa esa copia en el classpath en lugar del original**.

El **jar original de Mojang no se borra ni se modifica nunca**: la copia vive al lado,
con el nombre `<versionId>-remapped.jar` (por ejemplo
`versions/1.8.9/1.8.9-remapped.jar`), y ambos conviven en disco. La copia se genera
**una sola vez por versión**: si ya existe, se reutiliza tal cual.

El intercambio ocurre en el classpath, no en el disco:
`internal/Game/Launch/Classpath.go` gana `BuildClasspathWithClient(...)`, que es
`BuildClasspath(...)` con la libertad de elegir qué jar del cliente entra.
`internal/Game/Launcher.go` construye el classpath con la ruta normal y, si la
desofuscación está activa, la sustituye por la copia remapeada justo antes.

#### Cómo se desofusca

Nuevo paquete `internal/Game/Deobfuscate/` (todo en Go, sin dependencias nuevas),
portado del pipeline de **Minecraft-CodeDecompiler** (NovaStepStudios, MIT) que es el
que ya tenía la machinery:

- **26.1+** — el jar ya viene sin ofuscar — copia directa
- **1.14.4 – 1.21.11** — mappings oficiales de Mojang (`downloads.client_mappings` del `version.json`) — tiny-remapper
- **1.0 – 1.13** — mappings MCP (ModCoderPack / MCPConfig) — SpecialSource

- La **detección de ofuscación es por contenido, no por número de versión**:
  500+ clases bajo `net/minecraft/` = jar limpio; si no, pero hay clases en el
  paquete raíz (`ave.class`…) = ofuscado. Un marcador suelto no basta (la 1.0
  trae `net/minecraft/client/Minecraft` sin ofuscar pero el resto sí).
- Los motores Java (tiny-remapper 0.15.0 y SpecialSource 1.11.0) se **autodescargan**
  a `<workDir>/tools` la primera vez, con espejos alternos y verificación de la
  firma zip (una descarga fallida deja HTML y el motor moriría con un error
  incomprensible).
- En las versiones antiguas, el `.srg` MCP se **valida contra el jar antes de
  aplicarse**: se muestrean 60 miembros y si menos del 70 % existe en el cliente
  se aborta sin tocar nada (un `.srg` de otra versión genera clases mal nombradas
  en silencio).
- El remapeo se escribe en un temporal y se renombra al final: si el proceso se
  corta, no queda un jar remapeado a medias.

#### El detalle que costó encontrar: tiny-remapper no escribe un jar

El CLI de tiny-remapper (0.12 en adelante) **siempre escribe un directorio** con las
clases sueltas: su paquete ya no trae `OutputConsumerJar`, solo `OutputConsumerPath`.
Apuntar la salida a `client-remapped.jar` no da un jar, sino una **carpeta** con ese
nombre (y el `zip.OpenReader` posterior falla con `Incorrect function`).

La solución: el launcher apunta tiny-remapper a un directorio temporal y **empaqueta ese
directorio en el jar** con `archive/zip` (`zipDirectory` en `Remapper.go`). Las lecturas
van **en paralelo** a propósito: el cliente de 1.20.1 son 20 951 ficheros pequeños y en
Windows cada lectura la paga el antivirus. Medido sobre la 1.20.1 real (empaquetado de
los 20 951 ficheros):

- en serie: **6 m 36 s**
- en paralelo (con los ficheros ya en caché del sistema): **6,8 s**
- en paralelo, en el arranque real (ficheros recién escritos, con el antivirus
  de Windows en medio): **~2-3 min**

Con eso, el primer arranque de una versión moderna se va a ~1 min (remapeo) + ~2 min
(empaquetado) + unos segundos (borrado del directorio temporal); a partir del segundo
arranque es instantáneo, porque la copia ya está. Las versiones antiguas (vía MCP +
SpecialSource, que escribe el jar de una sola pasada) tardan ~20 s en total.

La firma de Mojang (`META-INF/MOJANGCS.SF` / `.RSA`) **no se puede conservar** en la
copia (el contenido cambia, luego la firma ya no valdría). La copia sale con un
manifiesto limpio, así que la JVM no verifica nada y las clases cargan bien.

#### Archivos

- **Nuevos**: `internal/Game/Deobfuscate/` (`Deobfuscate.go`, `Detect.go`,
  `Remapper.go`, `Mcp.go`, `McpProbe.go`, `Deobfuscate_test.go`).
- `internal/Game/Launch/Classpath.go`: `BuildClasspathWithClient`.
- `internal/Game/Launcher.go`: el intercambio, `ensureDeobfuscatedClient`,
  `downloadClientJar` (baja el original si falta) y el salto en
  `downloadMissingLibraries` de la copia local (nunca se descarga de Mojang una
  ruta `-remapped.jar`: se regeneraría en el próximo arranque).
- `internal/Game/Launcher.go` + `internal/Game/Downloads/Types.go`: el
  `version.json` trae ahora `downloads.client_mappings` (los mappings oficiales)
  y `mergeVersions` conserva los de la versión padre si la hija no los trae.
- `internal/Game/Advconfig.go`, `internal/Game/Manager.go`: `DeobfuscateClient` y
  `ToolsDir` en la config de lanzamiento.
- `internal/Game/Instance/{Launch,Manager}.go` + `internal/App/Engine/Engine.go`:
  las instancias heredan el ajuste global (`SetGlobalDeobfuscateConfig`).
- `internal/Config/Engine/Config.go`, `internal/App/Engine/Java.go`,
  `internal/App/Engine/Launch.go`, `internal/App/App.go`: el interruptor travels
  desde `launcher_config.json` hasta la config de arranque.

#### API afectada

- **Bindings nuevos: ninguno.** El interruptor ya existía en la UI y en el
  esquema v1 (`minecraftConfig.deobfuscateClient`); lo que faltaba era el
  backend que lo obedeciera.
- **Claves nuevas en la config**: ninguna en `launcher_config.json` (se reutiliza
  `deobfuscateClient`). `ToolsDir` es un campo de la config de lanzamiento
  (`AdvancedConfig`), no de la del usuario.

#### Comportamiento anterior/nuevo

- **Antes**: el interruptor se guardaba y no hacía nada. El juego siempre
  arrancaba con el jar ofuscado de Mojang.
- **Ahora**: con el interruptor activo, el primer arranque de cada versión
  desofusca el cliente (una sola vez) y el juego arranca con la copia legible.
  Si la desofuscación falla (sin mappings, sin red, un jar corrupto…), **no es
  fatal**: se avisa en el log y el juego arranca igual con el jar original. Con
  un modloader instalado se avisa también en el log: el modloader busca el
  código ofuscado y el juego no arrancará.

#### Cómo verificar

- `go build ./...` y `go vet ./internal/...` en `launcher` — pasan.
- `go test ./internal/Game/Deobfuscate/` — pasa (detección de ofuscación con
  jars sintéticos, empaquetado del directorio a jar y nombre del fichero).
- `bun run build` en `launcher/frontend` — pasa (type-check + Vite).
- **1.8.9 de extremo a extremo** (vía MCP + SpecialSource): 2 507 clases con
  nombres legibles y **lista de clases idéntica a la de referencia** del
  `client-remapped.jar` de Minecraft-CodeDecompiler para la misma versión
  (0 diferencias).
- **1.20.1 de extremo a extremo** (vía mappings oficiales + tiny-remapper): 7 103
  clases legibles; el jar tiene 20 951 entradas, el manifiesto va primero, las
  clases ofuscadas (`ave.class`, `a.class`…) desaparecen y los recursos
  (`data/`, `assets/`) se conservan.

## Tipografías, desenfoque y velo del fondo

### 66. Gestor de tipografías rediseñado y arreglo del desenfoque y del velo del fondo

#### A. El sub-panel «Gestionar tipografías» se rehízo por completo

**Síntoma**: el panel era confuso y difícil de usar. Dentro del sub-panel aparecían
«Tipo de tipografía», «Tamaño de tipografía» y «Tipografía con sombra», que parecían
duplicar exactamente lo que el panel principal de Apariencia ya enseñaba («Tamaño de
títulos»/«Tamaño de textos» y «Sombra en títulos»/«Sombra en textos»). No se entendía
qué mandaba sobre qué, y no había forma de saber qué fuente estaba en uso ni de aplicar
una fuente importada sin buscar el desplegable del panel principal.

**Causa raíz**: los ajustes por fuente son **herencias**, no duplicados: el tamaño y la
sombra propios de una fuente solo cuentan cuando esa fuente está en uso, y si no los
tiene manda el ajuste general (`applyVisualPrefs` resuelve `slot.sizePx ?? titleSize` y
`slot.shadow ?? titleShadow`). El panel no lo decía en ningún sitio, así que las dos
listas parecían la misma cosa. Además el sub-panel amontonaba en un solo scroll la
importación, el buscador de Google Fonts y la biblioteca, y cada fuente gastaba cinco
controles abiertos.

**Arreglo** — el gestor pasa a tener tres pestañas (`Biblioteca`, `Importar`, `Google
Fonts`) y una ficha por fuente, plegada por defecto:

- **Cabecera del sub-modal** con una frase que explica la regla de las
  herencias, y el grupo de Apariencia con pistas por control («Manda si la
  fuente destacada no tiene tamaño propio»).
- **Pestaña Biblioteca**: una ficha por fuente con el nombre dibujado con esa
  misma fuente, su tipo, un distintivo **«Fuente de interfaz»/«Fuente
  destacada»** cuando está en uso, y un desplegable con sus ajustes.
- **Ajustes por fuente, ahora explícitos**: dos interruptores, «Tamaño propio»
  y «Sombra propia». Encendidos, salen el deslizador y los controles de
  sombra; apagados, el panel dice qué ajuste general manda en su lugar
  («Sin tamaño propio: manda «Tamaño de títulos» de Apariencia»). Con esto ya
  no hay dos sitio donde ajustar lo mismo.
- **Uso directo**: cada ficha tiene «Usar como fuente de interfaz» (fuentes
  «Normal») o «Usar como fuente destacada» (fuentes «Destacada»). Aplicar una
  fuente importada deja de obligar a ir al desplegable del panel principal.
- **Importar** y **Google Fonts** quedan en su propia pestaña, sin el
  interruptor que había que activar para verlas; hay filtro por nombre en la
  biblioteca y la importación salta a la biblioteca al terminar.

**Ficheros**:
`Settings/Components/FontList/{FontList.vue,FontList.ts,Styles/FontList.scss}`
(reescritos), `Settings/SettingsModal.{vue,ts}` (cabecera del sub-modal y
`applyFontFamily`, que refleja en el panel la familia elegida desde el gestor),
`Settings/Sections/AppearanceSection.ts` (orden y pistas del grupo).

**API afectada**: ninguna nueva. El modelo de datos no cambia: `sizePx` a 0 sigue
significando «hereda el general» y `shadow` a null «hereda la sombra general» (lo que el
backend ya guardaba con `omitempty`). El botón de borrar una fuente pasa a ser
`variant="danger"`.

#### B. «Desenfoque del fondo → Detrás del modal» no se aplicaba en la app compilada

**Síntoma**: en desarrollo el desenfoque detrás del modal funcionaba; en la app
compilada no se veía nada detrás del modal y solo se desenfocaba el fondo del launcher.

**Causa raíz**: no era Vite ni el CSS del panel, sino el **minificador de producción**.
Vite 8 minifica el CSS con LightningCSS, que trata `backdrop-filter` y
`-webkit-backdrop-filter` como la misma propiedad y **se queda con la última**. El
fuente traía el prefijo después de la propiedad estándar, así que el build se quedaba
solo con `-webkit-backdrop-filter`: Chromium y el WebView2 de Windows no entienden ese
prefijo (es de los Safari antiguos) y el `backdrop-filter` estándar desaparecía del CSS
compilado. En desarrollo no hay minificación, por eso allí sí se veía.

**Arreglo**: quitar el alias `-webkit-backdrop-filter` y dejar solo la propiedad
estándar (Chromium/Edge 111 y WebView2 la soportan de sobra). Se toca en
`Settings/Styles/SettingsModal.scss` (overlay y sub-overlay) y en
`Downloads/Styles/Downloads.scss` (el panel de descargas tenía el mismo defecto). El CSS
compilado vuelve a llevar `backdrop-filter:blur(14px)`.

#### C. «Oscurecer fondo» no oscurecía el fondo animado

**Síntoma**: el deslizador «Oscurecer fondo» (Apariencia > Paneles) no hacía nada cuando
el fondo era un **video animado**; con una imagen sí funcionaba.

**Causa raíz**: el velo se pintaba dentro de `.main-menu::before`, la capa de la
**imagen** de fondo, como un `linear-gradient` sobre ella. El `<video>` de fondo es un
hermano con el mismo `z-index: -1` pero **va después** en el DOM, así que se pintaba
encima del velo y el video se veía sin oscurecer. El `::before` no pinta nada cuando hay
video.

**Arreglo**: el velo pasa a su propia capa, `.main-menu-veil`, un `<div>` que va
**después** del `<video>` en `MainMenu.vue` y con el mismo `z-index: -1`, de modo que
tapa la imagen y el video por igual. `::before` se queda solo con la imagen.

#### Comportamiento anterior/nuevo

- **Antes**: el gestor de tipografías era un scroll largo con controles
  duplicados y sin forma de ver qué fuente estaba en uso; el desenfoque
  detrás del modal solo funcionaba en desarrollo; el velo de fondo no
  alcanzaba al video de fondo.
- **Ahora**: el gestor son tres pestañas y fichas plegadas que dicen qué manda
  en cada caso y aplican la fuente con un clic; el desenfoque detrás del modal
  funciona igual en desarrollo y en la app compilada; el velo oscurece la
  imagen y el video por igual.

#### Cómo verificar

- `bun run build-only` en `launcher/frontend` — pasa. En el CSS compilado se
  comprueba que las reglas de desenfoque salen como
  `backdrop-filter:blur(14px)` (ya sin el alias `-webkit-`, que es lo que
  Rompía el build) y que existe la capa `.main-menu-veil`.
- `bun run type-check` en `launcher/frontend` — sin errores en los archivos
  tocados (los de `Common/NativeWails/Instance.ts` y `Common/NativeWails/System.ts`
  son previos: bindings de Wails sin regenerar).
- En el navegador de desarrollo: el gestor enseña las tres pestañas, la ficha
  de una fuente muestra su nombre con esa fuente, el distintivo «Fuente de
  interfaz»/«Fuente destacada» aparece en la fuente en uso, «Sin tamaño
  propio» y «Sin sombra propia» indican qué ajuste general manda, y el
  overlay de Ajustes tiene `backdrop-filter: blur(14px)` calculado con
  `data-blur="on"` y `data-blur-target="modal"`.

## Librería de interfaz y sistema de diseño

### 2. Librería Ui propia, sistema de diseño con tokens y migración del menú + configuración

#### Qué cambió

##### 1. Librería Ui propia (`Common/Components/Ui/`)

- 8 componentes cerrados con estilos propios, sin nada nativo sin estilo: `UiButton` (normal/primary/success/warning/danger + carga), `UiIconButton` (solo-icono con tooltip propio, tamaños sm/md/lg, formas circle/rounded, variantes ghost/primary/danger), `UiInput` (texto/número/contraseña + ayuda/error), `UiSlider` (un valor, con prefijo/decimales/unidad/formato), `UiRange` (intervalo doble), `UiCheckbox` (con indeterminado), `UiSwitch` (interruptor con `role="switch"`), `UiSelect` (desplegable 100% propio con teclado completo: flechas/Enter/Escape/Home/End, cierre al pulsar fuera).
- Cada componente tiene su hoja en `Common/Styles/Components/Ui*.scss`, importada con `@use` como `ColorField`. Barrel `Ui/Index.ts` para importar desde `@/Common/Components/Ui/Index`.
- Identificadores en inglés, comentarios y textos en español; archivos en `PascalCase`.

##### 2. Sistema de diseño con tokens y movimiento global

- `Common/Styles/base/_tokens.scss`: radios, superficies, sombras, duraciones, curvas (`ease-out`, `spring` sutil) y anillo de foco como variables CSS. Todo lo visual compartido sale de ahí.
- `Common/Styles/base/_motion.scss`: transiciones globales `UiFade`, `UiPop`, `UiSlideUp`, `UiSlideDown`, `UiSlideRight` + montaje escalonado `UiMount` (`--ui-stagger`). Se respeta `[data-anim="off"]`.
- Reglas en `AGENTS.md`: la librería manda, las secciones no le agregan estilos, **prohibidos los gradientes** (planos con `color-mix`), todo entra/sale animado con la app visible, `select` nativo vetado.

##### 3. Menú principal rehecho completo como dominio `Menu/`

- Nuevo dominio `frontend/web/src/Menu/` con 3 componentes cerrados (cada uno con su hoja): `Sidebar.vue` (carril mate de ancho fijo a toda la altura: logo, navegación, noticias y configuración al pie), `Topbar.vue` (pastilla de búsqueda estilo barra de comandos con atajo visible + tarjeta de cuenta con su menú) y `PlayDock.vue` (dock centrado: versión + divisor + Jugar + burbuja de estado).
- `App.vue` solo los monta (`<Sidebar/>`, `<Topbar/>`, `<PlayDock/>` con prop `entered`): toda la lógica del menú (navegación, cuenta, lanzamiento, capturas) se mudó a los componentes. Se eliminó código muerto (`closeAllPanels`, bloques viejos de SCSS del menú en `App.scss`).
- Entrada direccional por componente tras el bootstrap (carril desde la izquierda, barra desde arriba, dock desde abajo) + keyframes `UiEnterLeft`/`UiEnterTop` en la librería de movimiento.
- Dirección visual: plano minimalista mate (sin blur ni brillos), variante `solid` nueva en `UiIconButton`.

##### 4. Configuración migrada a la librería

- `Settings.vue`: buscador con `UiInput`, items laterales y cierre suavizados, cambio de sección con subida suave.
- Secciones migradas: General, Personalización, Minecraft, Red, Descargas, Integridad, Almacenamiento, Cuentas, Música, Atajos de Teclado, Acerca de + `SearchResults.vue` (toggles→`UiSwitch`, pasos→`UiSlider`, selects→`UiSelect`, botones→`UiButton`, rangos nativos→`UiSlider`).
- `UiSlider` ganó `prefix`/`decimals`/`format`; `UiSwitch` ganó `title`; `UiInput` ganó `spellcheck`.

##### 5. Atajo de zoom corregido a Ctrl++

- `zoomIn` pasó de `ctrl+=` a `ctrl++`: `normalizeCombo` entiende la tecla `+` final, `comboOfEvent` ignora el Shift implícito al teclear `+` (vale para `+` latino y `+` numérico) y `formatCombo` muestra `Ctrl + +`.
- Store de atajos subido a `sl:shortcuts:v2` para que el nuevo defecto llegue a todos (la 2.6.0 sigue en desarrollo).

#### Por qué

- A pedido del owner: librería propia que manda (tocar `Ui` actualiza todo), sin nativos feos, sin gradientes, con animaciones suaves de entrada/salida, y migración progresiva empezando por menú y configuración. Verificación solo con type-check en cambios de frontend.

#### API afectada

- Sin cambios de bindings Go. Nuevos módulos frontend: `Common/Components/Ui/*` (8 componentes + `Index.ts`), `Common/Styles/base/_tokens.scss`, `Common/Styles/base/_motion.scss`, `Common/Styles/Components/Ui*.scss` (+ `UiIconButton.scss`). Nuevos exports en `Common/Stores/Shortcuts.ts`: sin firmas nuevas (cambia el defecto de `zoomIn` y el manejo de `+`).

#### Comportamiento anterior/nuevo

- Antes: controles nativos (`select`, `checkbox`, `range`) con estilos sueltos por sección; zoom con `Ctrl+=`; menú sin entrada visible; botón Jugar asimétrico con gradiente.
- Ahora: controles propios con diseño cerrado y tokens; zoom con `Ctrl++`; menú con entrada escalonada tras el splash; botón Jugar en pastilla plana.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` — limpio.
- Manual: abrir el launcher y ver la entrada escalonada (lateral → superior → inferior); hover en Jugar (elevación + brillo, sin gradiente); `Ctrl++`/`Ctrl+-`/`Ctrl+0` cambian el zoom; en Configuración, desplegables propios con teclado y sliders con insignia.

### 5. Ola del UiSlider: de svg a procedural en canvas

#### Qué cambió

La línea de los deslizadores es una ola viva que fluye en reposo, muere recta en el
cabezal y se pausa fuera de vista. Llegué ahí en tres intentos dentro de esta misma
versión (los dos primeros se descartaron en desarrollo y no queda código de ellos):

##### 1. Intento svg con enderezado por ticks (descartado)

- La ola era un `path` fijo en el `.vue` y se aplanaba al acercarse a los puntitos de los pasos (`straightFactor` + `--straight`). El owner aclaré que el "puntito" es el cabezal, no los ticks: todo ese mecanismo se eliminó. Los ticks quedaron como simples marcas.

##### 2. Intento svg con punta recta (descartado)

- Se probé tapar el corte de la ola con un tramo recto (`ui-slider-wave-tip` + máscara de fundido). Se notaba el empalme y quedaba feo: eliminado.

##### 3. Final: ola procedural en canvas (lo que queda)

- `UiSlider.ts`: la ola se pinta punto por punto en un `<canvas>` (`y = medio + Aún(2px/L - fase) envolvente`). La envolvente (`smoothstep`) la hace nacer recta a la izquierda y morir con amplitud 0 justo en el cabezal: línea → punto sin palos ni empalmes. Ojo: el primer envío llevaba el signo invertido (`1 - smoothStep`) y la ola salía al revés (ondulada solo junto al cabezal); corregido a `smoothStep` directo.
- Forma editable en 5 constantes (`WAVE_LENGTH`, `WAVE_AMPLITUDE`, `WAVE_WIDTH`, `WAVE_SPEED`, `TIP_TAPER`).
- Sin svg, sin keyframes: se borró `sl-wave-flow` de `_motion.scss` y el token `--sl-wave-duration`.
- Rendimiento: un `requestAnimationFrame` por slider que solo corre visible (`IntersectionObserver` + `visibilitychange`); fuera de vista se cancela y no gasta nada. quieta pinta una recta estática (ola o animaciones apagadas, `disabled`, movimiento reducido). DPR tenido en cuenta, color heredado del contenedor.
- Archivos: `Common/Components/Ui/UiSlider/` (trío) y `_motion.scss` (borrado de keyframes huérfanos).

#### Por qué

- A pedido del owner: ola viva en reposo, que llegue recta al cabezal, editable sin entender svg y pausada fuera de vista.

#### API afectada

- Sin cambios de bindings Go. `useUiSlider` retorna `setTrackRef`/`setCanvasRef` (callbacks, mismo patrón que `setFileRef`) en vez de refs crudas; eso además eliminó su error `TS6133`.

#### Comportamiento anterior/nuevo

- Antes: línea recta estática recortada al valor.
- Ahora: ola procedural animada que desemboca recta en el cabezal y se pausa sola fuera de vista.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` (cero errores) y `bun run build-only` (compila).
- Visual: mover un slider (la ola llega recta al cabezal), cambiar de pestaña o hacer scroll (se pausa), apagar la ola desde Apariencia (recta total).

### 7. UiColorInput (fila + popup en canvas) y todos los colores en Estilos + dock fijo

#### Qué cambió

##### 1. Nuevo `UiColorInput`: fila compacta + popup (trío + barrel)

- En la lista de ajustes es una fila (`etiqueta ---- muestra`); solo la muestra abre. La primera versión abría con toda la fila y era un bloque a ancho completo: cambiado a pedido del owner.
- El popup (fijo, 15rem, medido y volteado si no entra) trae Área saturación/brillo + Tono a todo ancho + Transparencia + HEX editable + paleta de hasta 10. Cierra con clic afuera, scroll, resize y Escape (pila global: cierra antes que el modal).
- Área y tiras pintadas en canvas a resolución fija (inéditas sin observadores): el Área solo se repinta si cambia el tono (con throttle por `requestAnimationFrame`), la tira alfa si cambia el rgb, el arcoíris una vez. Collateral detectado: el primer envío pintaba al montar, pero los canvas viven en el `v-if` del popup y salían negros; ahora se pintan al abrir.
- HEX con validación en vivo (borde rojo si no vale, se aplica al completarse), punto arrastrable con teclado (flechas), tiras con entradas nativas invisibles (arrastre + teclado + foco gratis, patrón del `UiSlider`).
- Nota de diseño: los arcoíris/dameros son funcionales (sin ellos el selector no sirve), no decoración; la interfaz sigue plana.

##### 2. Todos los colores configurables (auditoría completa de `var(--color-*)`)

- Acento (botones, controles, foco) y superficie (paneles, sidebar, dock, modal) con derivados automáticos (contraste de texto por luminancia, velo, contraste sobre primario). La superficie translúcida deja paneles translúcidos; la clara oscurece el texto sola.
- Nuevos planos (uno por variable, tabla `PLAIN_VARS` en `Appearance.ts`): fondo, superficie secundaria (grupos/listas/tarjetas), controles (campos/interruptores/barras), bordes, bordes marcados, texto tenue y peligro. 11 filas de color en total en Estilos.
- `warning` e `info` existen como tokens pero nada los usa: no se exponen (un interruptor que no hace nada es mentira; se cablean cuando algo los use).
- Bug real corregido: `PLAIN_DEFAULTS` se usaba antes de declararse (`ReferenceError` en consola); las tablas ahora viven arriba de los refs.

##### 3. Dock con zonas fijas (`MainDock`)

- Versión a la izquierda, Jugar al centro (zonas elásticas `flex: 1` que lo clavan mida lo que mida cada lado, aun con zonas vacías) y resto a la derecha. El orden del usuario sigue valiendo dentro de cada zona y para mostrar/ocultar.

##### 4. Type-check en cero (arregla el "NO COMPILA")

- `bun run build` fallaba en el type-check por 3 errores viejos de la misma clase (refs de plantilla desestructuradas): `UiMotion` y `UiSelect` pasaron al patrón callback-ref (como el slider) y el alias sin uso de `SettingsModal` pasó a `_row`. Cero cambios visuales o de comportamiento en esos archivos. Ahora `bun run build` completo pasa.

#### Por qué

- A pedido del owner: selector de color profesional reutilizable, toda la personalización de color posible en la config y dock con el Jugar al centro.

#### API afectada

- Sin cambios de bindings Go. Nuevo `UiColorInput` (+ `UiColorInputProps`, tipo `ColorField` en ajustes); `useAppearance()` suma `surface` y `plain` (migra lo guardado); `useMainDock` retorna zonas (`versionItem`, `playItem`, `otherItems`).

#### Comportamiento anterior/nuevo

- Antes: sin selector de color, 2 colores fijos por presets, dock en orden libre, build roto por type-check.
- Ahora: popup de color completo, 11 colores vivos y persistidos, Jugar siempre al centro, `bun run build` verde.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build` en `launcher/frontend`.
- Visual: Estilos → cambiar cada color (todo se aplica en vivo y persiste); abrir el popup de un color (cierra con Escape/afuera); dock con Jugar centrado.

### 8. Paneles separados (sidebar/modales/dock), hints en colores y zona de peligro

#### Qué cambió

##### 1. Color de paneles partido en tres (ya no va todo junto)

- Antes un solo `surface` pintaba sidebar, modales y dock a la vez. Ahora cada zona tiene su variable (`--sl-sidebar-bg`, `--sl-modal-bg`, `--sl-dock-bg`, con los valores de siempre por defecto) y su campo en Estilos: Color del sidebar, Color de modales y Color del dock.
- Cambios mínimos por zona: `MainSidebar.scss`, `MainDock.scss` y el panel de `SettingsModal.scss` usan su variable; la isla de cuenta sigue el panel genérico. Sin tocar estilos de nadie más.
- El texto global sigue al modal (la zona con más texto; se ve en vivo). Migración: si se había personalizado el panel único, se hereda a las tres zonas.

##### 2. Cada color dice qué afecta

- Todos los campos de color llevan `hint`: acento (botones/interruptores/controles), sidebar, modales, dock, fondo, secundaria, controles, bordes, marcados, tenue y peligro. El `hint` ya se mostraba bajo cada campo; solo faltaba escribirlos.

##### 3. Zona de peligro en General (restablecidos)

- Nuevo grupo con 10 botones: Colores, una por sección (General, Juego, Descargas, Red, Almacenamiento, Apariencia, Música, Cuenta) y Todo.
- `Appearance` expone `resetColors()` y `resetAllAppearance()`; el modal resetea secciones a sus `default` de campo (`resetSection`) y re-sincroniza la tienda. Los botones usan el `kind: &#x27;button&#x27;` existente con claves `reset:*` (más la confirmación visual de siempre).

#### Por qué

- A pedido del owner: paneles separados por zona, colores autodocumentados y forma de volver a fábrica sin borrar a mano.

#### API afectada

- Sin cambios de bindings Go. `useAppearance()` cambia `surface` por `sidebar`/`modal`/`dock` (+ reseteos); `useSettingsModal` suma `onFieldButton` (los botones viejos de cache/biblioteca siguen con la misma visual).

#### Comportamiento anterior/nuevo

- Antes: un color para sidebar+modales+dock juntos, colores sin explicación y sin forma de restablecer.
- Ahora: cada zona con su color, cada color con su qué-afecta y zona de peligro con 10 restablecidos (persisten solos los de apariencia).

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend`.
- Visual: pintar cada zona de un color distinto; General → Zona de peligro → restablecer por sección y todo.

### 18. UiNotifications, NativeWails, autoguardado y config única

#### Qué cambió

##### 1. Sistema de notificaciones modernas (`UiNotifications`, solo infraestructura)

- Nuevo componente de la librería Ui (trío `UiNotifications.vue` + `UiNotifications.ts` + `Styles/UiNotifications.scss`, barrel en `Index.ts`): pila apilada con 4 tipos (`success`, `info`, `warning`, `danger`), auto-salida con barra de vida, cierre por clic o cruz, tope de 5 visibles + cola de espera y API global `notify({ title, message→, type→, durationMs→ })`.
- Personalizable con posición (`top-center`, `bottom-center`, `top-left`) y duración (2..10 s): grupo nuevo `Notificaciones` en Apariencia → Estilos, persistido en `launcher_config.json` (`notificationPosition`, `notificationDuration`).
- Keyframes `sl-toast-*` en `_motion.scss` + variables `--sl-anim-toast-in/out` en `_tokens.scss` (respetan `[data-anim="off"]`); host montado una sola vez en `App.vue` (z-index 100).
- Sin eventos cableados todavía: es la infraestructura + API para usar después.

##### 2. Dominio `Common/NativeWails` (puente nativo único)

- Nueva carpeta `Common/NativeWails/` con un forwarder por servicio (`Config`, `Appearance`, `Music`, `Account`, `Game`, `System`, `Runtime` con `Events`), `Calls.ts` (`tryNative`), `Models.ts` (tipos) y barrel `Index.ts`.
- Migración completa: los 8 archivos que importaban `@wailsjs/@wailsio` directo (`SettingsBackend`, `Downloads`, `FontList`, `Background`, `BackgroundMusic`, `Appearance`, `Bootstrap`) ahora importan desde `@/Common/NativeWails/Index`.
- Regla nueva en `launcher/AGENTS.md` (puente único + autoguardado + sin localStorage + avisos).

##### 3. Autoguardado al toque (vista-previa + confirmación)

- Fuera todos los retardos de 400 ms (`saveBackendSetting`, `saveMusicFolders`, `saveBgImages`, `scheduleBackendSave`): cada confirmación escribe al backend.
- `UiSlider`, `UiTextInput` y `UiColorInput` emiten `change` (soltar, salir/Enter, cerrar popup); el panel previsualiza en vivo (`applyAppearance`) y guarda al confirmar. Interruptores, selects y archivos guardan al tocar.

##### 4. `launcher_config.json` como única fuente + layout del menú persistido

- `Appearance.ts` ya no usa `localStorage`: defectos al importar, carga real en el bootstrap antes de montar el menú; migración única de la cache vieja (se sube al archivo y se borra la llave).
- El orden del sidebar/dock vive en Apariencia (`menuSidebar`/`menuDock`, nuevos campos de `AppearanceConfig` en Go con saneado) y cada movimiento se guarda al toque; `MainMenu/Layout.ts` lee de ahí (valida contra catálogos, novedades al final).

#### Por qué

- A pedido del owner: avisos modernos y personalizables, un solo sitio para hablar con lo nativo, que todo lo que se toque se guarde al momento, nada en localStorage y que el orden del menú sobreviva al reinicio.

#### API afectada

- `AppearanceConfig` (Go): `notificationPosition`, `notificationDuration`, `menuSidebar`, `menuDock` (el frontend los envía con cast hasta regenerar bindings con `wails3 build`).
- `UiSlider/UiTextInput/UiColorInput`: nuevo evento `change`.
- `useUiNotifications()` + `notify/dismissNotification/clearNotifications` en la librería Ui.

#### Comportamiento anterior/nuevo

- Antes: sin avisos, `@wailsjs` disperso en 8 archivos, guardado con retardo, apariencia duplicada en localStorage y orden del menú solo en memoria.
- Ahora: infraestructura de avisos con posición/duración configurables, todo lo nativo por NativeWails, guardado inmediato, backend como única fuente y menú persistido.

#### Cómo verificar

- `go build ./...` en `launcher/` (cero errores) y `bun run build` en `launcher/frontend` (type-check + Vite, 260 módulos).
- Visual: mover botones en Menú principal → Ajustes persiste tras reiniciar; cambiar cualquier ajuste lo guarda sin retardo.

### 19. Decimales, controles decorativos fuera y limpieza del JSON

#### Qué cambió

##### 1. RAM entera: fuera el paso 0.5

- El deslizador `Memoria RAM` permitía 2.5 GB (`step: 0.5`) pero el backend guarda enteros (`SetMaxRAM` redondea) y el lanzador construye `-Xmx%dM` (la JVM no acepta fracciones de GB): la UI mostraba 2.5 y el JSON 3. Ahora `step: 1`: lo que se ve es lo que se guarda.
- Verificado el resto de deslizadores: todos son enteros salvo `animSpeed` (paso 0.25, float legítimo que viaja exacto al JSON). No hay más fugas de decimales.

##### 2. Controles decorativos eliminados (mostraban, no hacían nada)

- Música: fuera `Girar el disco` (`spinDisc`) y `Tamaño de carátula` (`coverSize`) — sin persistencia ni carga ni consumidor.
- Música: fuera `Vigilar carpetas` (`watchFolders`) — sin campo en el backend.
- Juego: fuera `Java a usar` (`javaDetected`) — opciones fijas escritas a mano, nada lo consumía (el lanzamiento usa `javaMode` + `javaCustomPath`).
- Cuenta: fuera la sección entera (`playerName`, `recordar sesión`, `autoRefresh` + botón `reset:account`): ningún binding los leía ni escribía. Se eliminó `AccountSection.ts` y su registro (`Index`, `Types`, `SettingsModal`). La gestión real de cuentas vive fuera de Ajustes (vía `AccountService`).
- Se mantienen los 5 sliders de TTL de cache: el backend los soporta (engineconfig) pero falta cablearlos; queda pendiente con explicación al owner, no se tocan.

##### 3. Opciones que faltaban para ida y vuelta con el backend

- `coverStyle` gana `Enorme` (`huge`) y `colorMode` gana `Sutil` (`least`): el backend los acepta en su saneado pero la UI no los ofrecía (un valor así dejaba el desplegable sin etiqueta).

##### 4. Limpieza del bloque `personalization` heredado

- Fuera del struct `Personalization` (Go) 15 claves muertas del sistema de temas viejo: `colors` (+ tipo `ThemeColors`), `recentColors`, `fontPrimaryColor/SecondaryColor`, `fontPrimarySize/SecondarySize`, `animations`, `blur`, `shadows`, `textShadow`, `textShadowIntensity`, `borderStyle`, `borderWidth`, `radiusScale`, `modalGradient`. Solo queda lo que la UI usa: `uiScale`, `background`, `backgroundMusic`, `fontPrimary`, `fontSecondary`.
- Ajustados defectos, saneado y `UpdatePersonalization` (fuera el historial de colores; se conserva que la escala la manda su propio setter). El JSON se encoge al próximo guardado; archivos viejos cargan igual (claves desconocidas se ignoran).

##### 5. Iconos de avisos registrados

- `AnimatedIcons.d.ts` declara `CheckCircle2`, `Info`, `TriangleAlert` y `CircleX` (existen en el paquete, faltaba el registro; el `type-check` fallaba por eso).

#### Por qué

- Reporte del owner con su JSON: RAM 2.5 en UI vs 3 en archivo, y un bloque `personalization` lleno de claves que la config ya no muestra. Regla: lo que se ve se guarda exacto, y lo que no hace nada no se muestra.

#### API afectada

- `Personalization` (Go): pierde los 15 campos (los bindings TS se regeneran con `wails3 build`; el frontend no los referenciaba).
- Secciones de Ajustes: menos campos (música, juego) y una sección menos (cuenta).

#### Comportamiento anterior/nuevo

- Antes: RAM con decimales que el JSON redondeaba; 8 controles que no persistían ni cargaban; JSON con theming muerto.
- Ahora: RAM entera 1..32 GB exacta; cada control visible persiste y carga; `personalization` con 5 claves vivas.

#### Cómo verificar

- `go build ./...` en `launcher/` y `bun run build` en `launcher/frontend` (type-check + Vite, 260 módulos, cero errores).
- Visual: RAM solo ofrece enteros; Música/Juego sin los controles quitados; sin sección Cuenta; `huge`/`least` seleccionables; tras guardar, el JSON trae `personalization` mínimo.

### 34. Iconos de Ajustes sin warnings de reactividad

#### Qué cambió

Archivo: `frontend/src/Settings/SettingsModal.ts`. Los iconos de secciones y grupos se
marcan con `markRaw` antes de meterlos en el `reactive()` de `sections`. Antes, el
`reactive()` convertía cada componente de icono en un proxy reactivo y Vue soltaba un
aviso por cada uno al pintarlo en `<component :is>` (SlidersHorizontal, Gamepad2,
Download, HardDrive, Palette, Music, Power, RotateCcw→).

#### Por qué

Al abrir Ajustes la consola se llenaba de avisos —Vue received a Component that was made
a reactive object—. Solo era ruido (rendimiento innecesario), pero tapaba avisos reales.

#### API afectada

Ninguna: `useSettingsModal` expone lo mismo; solo cambia cómo se guardan los iconos.

#### Comportamiento anterior/nuevo

Antes: abrir Ajustes emitía un aviso por icono en consola. Ahora: cero avisos; los
iconos y el panel se ven igual.

#### Cómo verificar

`bun run type-check` en `launcher/frontend` (ok). Manual: abrir Ajustes con la consola
abierta y comprobar que no hay avisos de componentes reactivos.

## Menú, docks y movimiento

### 3. Menú a docks flotantes: navegación colapsable, cluster sin buscador y widget de música reubicado

#### Qué cambió

##### 1. Navegación: de carril fijo a dock flotante colapsable (`Menu/Sidebar.vue`, `Menu/Styles/Sidebar.scss`)

- El carril lateral de ancho fijo a toda la altura pasó a dock flotante centrado verticalmente (superficie sólida, borde suave, sombra media, radio grande): sin logo ni texto de marca, el centro queda libre para el fondo del usuario.
- Filas con icono + etiqueta (Instancias, Música, Mods, Descargas, Fotos si hay capturas; Noticias y Ajustes al pie con divisor) + fila de estado activo con pastilla de acento.
- Colapsable a rail de iconos con botón Contraer/Expandir al pie: el ancho y las etiquetas animan (`width`, `gap`, `max-width` + fundido, curvas de los tokens) y el estado persiste en `localStorage` (`stl_menu_collapsed`). En rail, cada icono muestra su nombre en etiqueta flotante mate al pasar el cursor (`data-label`, sin `title` nativo duplicado). En ventanas de menos de 900px colapsa solo.
- Badges offline por entrada: Mods y Descargas mantienen insignia + deshabilitado sin red; Noticias ganó insignia informativa (abre igual porque el centro de noticias sirve cache sin red — verificado en `internal/Core/News/News.go`: `loadIndex` lee cache primero); Fotos, Instancias, Música y Ajustes no llevan (funcionan sin red).
- Se respeta `[data-anim="off"]` (sin animación ni transiciones).
- Ajuste final a pedido del owner: dock más compacto (relleno 0.3rem, filas 0.5rem, ancho expandido 8rem para que el salto al abrir sea menor) y rail colapsado fino y simétrico (2.2rem de ancho, iconos centrados con `justify-content: center`, iconos de 1rem, radio y sombra reducidos, huecos mínimos); puntito del avatar reducido a 0.55rem.

##### 2. Barra superior: cluster sin buscador + puntito en el avatar (`Menu/Topbar.vue`, `Menu/Styles/Topbar.scss`)

- Fuera la pastilla de búsqueda visible: la búsqueda global sigue disponible con su atajo de teclado. El Topbar quedó como cluster arriba-derecha con solo la tarjeta de cuenta.
- El estado de red es un puntito sobre el avatar (estilo Discord, abajo-derecha): verde `var(--color-success)` en línea, rojo `var(--color-error)` sin conexión, con `title` explicativo. Los colores salen del sistema de personalización, así van con el tema del usuario.
- Corrección de ruta rota: la imagen de reserva del avatar apuntaba a `src/assets/` (inexistente; los assets viven en `web/assets/`) y el fallback nunca cargaba. Ahora es import en script (`../../assets/not_found/avatar_not_found.webp`), igual que el icono de Minecraft del dock (`../../assets/icons/minecraft.webp`) y el gif de carga del fondo en `App.vue` (`../../assets/gif/chicken_jockey_run.gif`).

##### 3. Widget de música reubicado (`Common/Widgets/Styles/BackgroundMusic.scss`)

- El contenedor `.Bgm` estaba centrado abajo (`justify-content: center`), justo donde vive el dock de Jugar. Pasé abajo-izquierda (simétrico al widget de descargas, que vive abajo-derecha) y su panel de cola se anclé a la izquierda (`left: 0.6rem`, sin centrado). El selector de fuente sigue al `.Bgm_Card` (relativo) y el menú de volumen se calcula por rectángulo: ambos se adaptaron solos.

##### 4. Línea de estado central creada y retirada

- Se creó `Menu/StatusLine.vue` (versión — perfil — cuenta sobre el dock) y se eliminó en la misma sesión a pedido del owner: el centro queda vacío para el fondo. No quedan rastros (ni archivos ni montaje en `App.vue`).

#### Por qué

- A pedido del owner: menú que refleja calidad sin glassmorphism ni peso extra (solo layout + tipografía + espaciado, CSS puro), dock con identidad propia (etiquetas, activo marcado, tooltips en rail), sin buscador visible en el menú, estado de red discreto en el avatar, centro libre y widget de música sin chocar con Jugar.

#### API afectada

- Sin cambios de bindings Go. Nuevo estado local `stl_menu_collapsed` en `localStorage` (solo frontend).

#### Comportamiento anterior/nuevo

- Antes: carril fijo con logo, Topbar con buscador, widget de música centrado abajo (encima del dock de Jugar), fallback de avatar roto.
- Ahora: dock flotante colapsable con etiquetas y tooltips, cluster superior solo con cuenta + puntito en avatar, música abajo-izquierda, imágenes por import.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` — limpio.
- Manual: contraer/expandir el dock (anima y persiste al reiniciar); pasar el cursor en rail (etiqueta flotante con el nombre); desconectar la red (puntito rojo en avatar + insignias en Mods/Descargas/Noticias); reproducir música de fondo (widget abajo-izquierda, cola sobre la tarjeta).

### 9. Bootstrap sin textos aburridos (solo lo interesante)

#### Qué cambió

- `frontend/src/Bootstrap/Bootstrap.ts`: el arranque solo muestra 4 mensajes interesantes (apariencia, fondo, ajustes y aplicado). La música de fondo y las tipografías se siguen cargando igual, pero en silencio: solo mueven la barra sin cambiar el texto.
- Eliminados los textos técnicos que a nadie le importan: "Preparando música de fondo»", "Música X preparada", "Música desactivada o sin pista", "Afinando audio»", "Subiendo X suavemente", "Cacheando elementos»", "N tipografías registradas", "Biblioteca lista", "N ajustes leídos" y el tipo de fondo ("con imagen/video/dinámico").
- Detalles nuevos, cortos y genéricos: "Aplicando tus colores y estilo", "Preparando tu fondo", "Dejando todo a punto", "Dejando el menú listo". El fade-in de la música sigue ocurriendo antes de entregar el menú, pero sin anunciarlo.
- Limpieza: se eliminó `backgroundLabel()`, el ref `musicTrack` (ya no se muestra la pista) y `markStep(mensaje)` ahora es solo progreso; `useBackground().bgType` ya no se lee en el bootstrap.

#### Por qué

- A pedido del owner: textos como "Verificando música de fondo" no le importan a nadie; el bootstrap solo debe contar lo interesante.

#### API afectada

- `useBootstrap()` ya no devuelve `musicTrack` (nadie lo consumía: `Bootstrap.vue` solo usa `phase/status/detail/progress`). Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: 6-7 mensajes con conteos técnicos (pista de música, número de ajustes, número de tipografías, tipo de fondo, "Afinando audio»").
- Ahora: 4 mensajes visibles (apariencia → fondo → ajustes → aplicando); música y fuentes cargan en silencio y la barra sigue avanzando (30 → 55 → 70 → 85 → 100).

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` (cero errores).
- Visual: reiniciar el launcher y comprobar que durante el arranque nunca aparecen menciones a música, tipografías ni conteos; la música sigue sonando con fade-in al entrar al menú.

### 10. Entrada escalonada del menú con movimiento real

#### Qué cambió

- `Common/Styles/base/_motion.scss`: dos keyframes nuevos para la entrada del menú, con desplazamiento + opacidad (nunca solo opacidad): `sl-menu-left-in` (entra desde la izquierda, -22px) y `sl-menu-up-in` (entra subiendo desde abajo, +22px). Usan la propiedad `translate` en vez de `transform` para no romper el centrado del dock (`translateX(-50%)`).
- `MainMenu/Styles/MainMenu.scss`: sistema de entrada escalonada con `data-menu-enter` + `--index`. La puerta `menu-entered` sigue mandando (nada anima detrás del bootstrap); al quitarse el panel cada pieza entra una tras otra con retardo `120ms + --ui-stagger * --index * 2` y tiempos/curva de los tokens (`--ui-duration-normal`, `--ui-ease`).
- `MainMenu/MainMenu.vue`: solo plantilla (sin lógica ni CSS, según el trío obligatorio). El sidebar entra desde la izquierda (`--index: 0`), la isla de cuenta sube desde abajo (`--index: 1`) y el dock sube el Último (`--index: 2`).

#### Por qué

- A pedido del owner: al quitarse el bootstrap el menú aparecía de golpe, estático. Ahora cada elemento entra con movimiento visible, uno en uno, sin ser un simple fade de opacidad.

#### API afectada

- Sin cambios de bindings Go ni de props: `data-menu-enter` es solo atributo CSS y `--index` es la variable de escalonado ya usada por `UiMotion`. El interruptor global `[data-anim=&#x27;off&#x27;]` apaga la entrada solo (los elementos quedan visibles al instante).

#### Comportamiento anterior/nuevo

- Antes: al terminar el bootstrap el sidebar, la isla de cuenta y el dock aparecían de golpe, sin animación.
- Ahora: el sidebar se desliza desde la izquierda, luego la isla de cuenta sube desde abajo y por Último el dock sube desde abajo (~500 ms en total, con la app ya visible).

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` (cero errores).
- Visual: reiniciar el launcher y mirar el menú al quitarse el bootstrap (sidebar →, cuenta →, dock →, escalonados). Con animaciones apagadas (Apariencia) todo aparece al instante, sin movimiento.

### 11. Bootstrap sin línea secundaria (solo la acción)

#### Qué cambió

- `Bootstrap/Bootstrap.vue`: se quitó la línea secundaria bajo el texto principal (el `bootstrap-detail` con textos como "Dejando todo a punto"). Ahora el feedback muestra solo la acción en curso + barra + porcentaje.
- `Bootstrap/Bootstrap.ts`: eliminado el ref `detail` y todas sus asignaciones (`useBootstrap` devuelve solo `phase/status/progress/onIntroFinished`). La secuencia de carga no cambia: solo se dejó de publicar texto secundario.
- `Bootstrap/Styles/Bootstrap.scss`: eliminada la regla `.bootstrap-detail` (era la única que le daba estilo).

#### Por qué

- A pedido del owner: el texto de abajo ("Dejando todo a punto" y similares) no aporta nada; basta con decir la acción.

#### API afectada

- `useBootstrap()` ya no expone `detail` (su único consumidor era `Bootstrap.vue`, ya actualizado). Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: "Cargando ajustes»" + debajo "Dejando todo a punto" + barra + %.
- Ahora: "Cargando ajustes»" + barra + %. Solo la acción, sin adornos.

#### Cómo verificar

- `bun run type-check` en `launcher/frontend` (cero errores).
- Visual: reiniciar el launcher y comprobar que bajo el texto principal no aparece ninguna línea secundaria en ningún paso del arranque.

### 12. Config sin watchers, secciones partidas, dock que sí se mueve y fuera opacidad global

#### Qué cambió

##### 1. Cero watchers en la config (eran más de 30)

- `Settings/SettingsModal.ts`: fuera los ~28 watchers (puente con apariencia, guardado profundo con `diffAndSave`, `customFonts`→). La plantilla ya no usa `v-model` directo: cada campo llama a su setter (`setSwitch/setNumber/setText/setListItem`) y este notifica una sola vez a la apariencia (`applyFieldToAppearance` + `commitAppearance`) y al backend (`saveBackendSetting`, que ya filtra repetidos y escribe con 400 ms de retardo). Sin `backendLoading`, sin `lastApplied`, sin `diffAndSave`.
- Las opciones de fuente se calculan al pintar (`fieldOptions`, reactivo a `customFonts`) en vez de mutar definiciones con watcher.
- `Common/Composables/Appearance.ts`: fuera sus 2 watchers (matriz + profundo). Nuevo `commitAppearance()` explícito (guarda + publica + programa envío); lo llaman el puente del panel y `resetColors/resetAllAppearance`.
- `UiSelect`: fuera su watcher (pila de Escape ahora entra/sale en `toggle/close`).
- Quedan 3 watchers internos de componentes (no de estado): repintado del canvas de `UiSlider` (2) y sync de prop de `UiColorInput` (1, necesario para que los restablecidos actualicen el picker). Documentados en su sitio.

##### 2. UiMotion sin IntersectionObserver

- `UiMotion` creaba un observer por elemento (cada campo del panel, el suyo): con listas largas degradaba el rendimiento. Ahora la entrada corre al montar con doble `requestAnimationFrame` y el escalonado por `--index` da el efecto uno en uno. Misma API (`index` + `is-visible`); `[data-anim=&#x27;off&#x27;]` la sigue matando.

##### 3. Archivos gigantes subdivididos

- `Settings/SettingsModal.ts` (1611 líneas) → `Settings/Sections/` con 8 archivos de datos (`GeneralSection`, `GameSection`, `DownloadsSection`, `NetworkSection`, `StorageSection`, `AppearanceSection`, `MusicSection`, `AccountSection` + barrel `Index`) y el modal queda en ~700 líneas de solo estado y acciones.
- No se creó el dominio `Global`: lo compartido ya vive en `Common/` (composables con estado a nivel de módulo = la cache global de acceso rápido) y la arquitectura manda dominios por funcionalidad. Crear `Global/` duplicaría ese rol y rompería la regla de aislamiento.
- `SettingsBackend.ts` (718) se deja entero: es una capa de API plana sin watchers ni estado enredado; partirlo por partir solo dispersaría.

##### 4. El dock sí se mueve al reordenar

- Causa: `MainDock` partía por id fijo (versión izquierda, Jugar centro, resto derecha), así que con solo 3 botones del dock reordenar no cambiaba nada visible.
- Ahora las zonas salen del orden real: Jugar al centro, lo anterior a la izquierda (`leftItems`) y lo posterior a la derecha (`rightItems`); la versión viaja al lado que le toque (`versionAfterPlay`). Mover botones (flechas o arrastre) cambia el dock de verdad.

##### 5. Fuera "Opacidad de paneles"

- El selector de color ya trae alfa por color, así que la opacidad global no pintaba nada. Eliminado el campo del panel, el ref `panelOpacity`, su variable CSS dinámica y su lectura/escritura; `--sl-panel-alpha` queda fijo a `100%` en los tokens. Al backend se sigue enviando `100` fijo para no corromper el `launcher_config.json` existente.

##### 6. Zona de peligro en filas

- Antes: lista vertical de botones fantasma sueltos. Ahora: tarjeta con filas (etiqueta a la izquierda, "Restablecer" a la derecha, divisores sutiles) y la fila "Todo" destacada con el tinte de peligro del tema.

#### Por qué

- A pedido del owner: quitar watchers y observers por rendimiento, partir gigantes, dock que no obedeciera, opción de opacidad sin sentido y zona de peligro fea.

#### API afectada

- `useSettingsModal()` suma `setSwitch/setNumber/setText/setListItem/fieldOptions` (la plantilla los usa en vez de `v-model`); `useAppearance()` pierde `panelOpacity` y suma `commitAppearance()`; `useMainDock()` cambia `otherItems` por `leftItems/rightItems/versionAfterPlay`. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

- Antes: 30+ watchers reaccionando en cadena, un observer por campo animado, modal de 1611 líneas, dock fijo aunque se reordenara, slider de opacidad global y zona de peligro en lista suelta.
- Ahora: cambios explícitos por evento, cero observers en UiMotion, secciones en 8 archivos, el dock obedece al orden (Jugar centro, resto según posición), sin opacidad global y peligro en filas compactas. Todo se ve y se guarda igual que antes.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend` (compila, 208 módulos).
- Visual: mover botones del dock (Apariencia → Menú principal) y ver que cambian de lado del Jugar; abrir ajustes y comprobar que todo aplica y persiste igual; zona de peligro en filas; sin slider de opacidad en Paneles.

### 37. Botones del menú libres entre sidebar y dock

#### Qué cambió

El botón de Noticias (y cualquier otro) ya se puede mover entre el sidebar y el dock.
Antes cada zona solo aceptaba sus botones de fábrica y el de Noticias no podía pasar al
sidebar. Archivos:

- `internal/Config/v1/Defaults.go`: nuevo `MenuAllKnown` (unión de ambos catálogos).
- `internal/Config/Config.go` + `Sanitize.go`: `sanitizeMenu` valida contra la unión (cada zona conserva su fábrica al restablecer) y `dedupeMenu` evita que un botón viva en las dos zonas (manda el sidebar).
- `frontend/src/MainMenu/Layout.ts`: nuevo `menuCatalog` (unión); `visibleOrder` conserva los botones de la otra zona, `moveAcross` y `setItemVisible` aceptan cualquier botón conocido.
- `frontend/src/MainMenu/Index.ts`: reexporta `menuCatalog`.
- `UiMenuOrder.ts`: las ocultas de cada zona excluyen lo visible en la otra (no se duplican).
- `MainMenu.ts`: el sidebar también abre Descargas y Noticias (antes solo Ajustes).
- `MainSidebar.ts`: el botón de noticias respeta su interruptor, igual que en el dock.

#### Por qué

Tres filtros encadenados ataban cada botón a su zona de fábrica: `moveAcross` rechazaba
el movimiento, `visibleOrder` lo recortaba al pintar y `sanitizeMenu` lo borraba al
guardar. El render ya soportaba cualquier botón en cualquier zona (ambos catálogos salen
del registro único), así que solo había que levantar los filtros.

#### API afectada

Ninguna firma nueva en el backend (mismo `AppearanceConfig`); el `launcher_config.json`
ahora puede traer p. ej. `news` dentro de `menuSidebar` y se conserva al guardar.

#### Comportamiento anterior/nuevo

Antes: arrastrar Noticias al sidebar se ignoraba en silencio y, si se editaba el JSON a
mano, el saneado lo borraba. Ahora: se arrastra, se guarda al toque, abre su panel desde
el sidebar y se oculta con su interruptor; el restablecido vuelve a las zonas de
fábrica.

#### Cómo verificar

`go build ./...` en `launcher/` (ok) y `bun run build` en `launcher/frontend`
(type-check + Vite, ok). Manual: Ajustes > Apariencia > Menú, arrastrar Noticias a la
zona del sidebar y comprobar que aparece, abre el panel y persiste al reabrir.

### 53. Dock sin parpadeo del Jugar y la versión

#### Qué cambió

El Jugar y el selector aparecían y desaparecían cada segundo: cada montaje (panel,
widget, Dock) recargaba el manifiesto y reasignaba la lista con `installed` en falso
hasta que volvía el backend, tumbando la selección una y otra vez.

- La lista solo se reasigna vacía: con versiones ya cargadas solo se refrescan las instaladas (mutación, sin ventana en falso).
- El vuelo del manifiesto se comparte: los montajes esperan al mismo en vez de disparar tres descargas.
- `retryManifest` fuerza la recarga (antes lo hacía siempre).

#### Por qué

La selección del Dock depende de `installed`: reasignar la lista es resetearla, y con
tres montajes compitiendo el parpadeo era continuo.

#### API afectada

`loadManifest(force→)` nuevo parámetro. Sin cambios de bindings Go.

#### Comportamiento anterior/nuevo

Antes: Jugar y versión parpadeaban. Ahora: aparecen una vez con su animación y solo
cambian de verdad.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: abrir el
launcher con versiones instaladas (sin parpadeo) y reabrir el panel de descargas (sin
parpadeo).

## Personalización y apariencia

### 6. Sistema de apariencia: Movimiento y Efectos + Estilos base

#### Qué cambió

##### 1. Preferencias globales persistidas (`Common/Composables/Appearance.ts`)

- Nuevo `useAppearance()`: estado compartido a nivel de módulo (patrón de `Escape.ts`), guardado en `localStorage` (`steplauncher:appearance`, con migración de las llaves viejas) y aplicado con atributos `data-*` en la raíz + variables directas. Sin backend. Lo que guarda: ola, sombras, blur, animaciones, redondeado, velocidad, acento, superficie y colores planos.
- Es la primera preferencia del panel que persiste de verdad (el resto de ajustes siguen siendo locales sin guardado).

##### 2. Grupo Movimiento y Efectos (Apariencia)

- Ola animada (enciende/apaga la ola de los sliders), Sombras (mata `--ui-shadow-*` por tokens, el foco visible no se toca), Desenfoque del fondo (capa `::before` en `MainMenu.scss` para poder blurear la imagen sin tocar el contenido) y Animaciones (pone `data-anim="off"`, el interruptor global que ya existía pero nadie activaba).
- Collateral detectado y arreglado: la primera versión de la capa `::before` pintaba encima del contenido no posicionado y tapaba el sidebar (se veía roto sin haber tocado sus estilos). Ahora el menú usa `isolation: isolate` y el fondo `z-index: -1`: imposible que tape nada.

##### 3. Grupo Estilos (base: forma, velocidad y color)

- Esquinas (Suaves/Redondeadas/Cuadradas → overrides de `--ui-radius-*` en `_tokens.scss`), Velocidad de animación (0–2, escribe `--sl-anim-speed` directo; 0 = instantánea) y los primeros colores (acento y paneles; el resto llegué en el cambio 7).

#### Por qué

- A pedido del owner: ola activable desde Personalización y un centro real de personalización visual.

#### API afectada

- Sin cambios de bindings Go. Nuevo `useAppearance()`; `SettingsModal.ts` sincroniza sus campos con él por `watch`.

#### Comportamiento anterior/nuevo

- Antes: Apariencia era solo maqueta local sin efecto ni persistencia.
- Ahora: ola, sombras, blur, animaciones, esquinas, velocidad y colores se aplican en toda la app y sobreviven al reinicio.

#### Cómo verificar

- `bun run type-check` (cero errores) y `bun run build-only` en `launcher/frontend`.
- Visual: cambiar cada interruptor y ver el efecto global; recargar y comprobar que persiste.

### 17. Apariencia: esquinas Personalizado con bordes ajustables

#### Qué cambió

##### 1. Opción Personalizado en Esquinas con ajustes finos de bordes

- El desplegable `Esquinas` (Apariencia → Estilos) gana la opción `Personalizado`. Al elegirla aparecen tres campos condicionales (`visibleWhen: rounded == custom`): `Grosor de bordes` (deslizador 0..4 px, 0 = sin borde visible), `Tipo de borde` (Sílido, Rayado, Punteado, Doble, Sin borde) y `Redondeado personalizado` (deslizador 0..28 px).
- El color no necesitó campo nuevo: lo cubren los ya existentes `Color de bordes` y `Bordes marcados` del mismo grupo (el redondeado personalizado lo indica en su ayuda).
- Archivos: `frontend/src/Settings/Sections/AppearanceSection.ts` (opción + 3 campos), `frontend/src/Settings/SettingsModal.ts` (puente a la tienda global y sincronizado al abrir).

##### 2. Tienda de apariencia: estado, variables CSS y persistencia

- `Common/Composables/Appearance.ts`: tipos `RoundedStyle` (+ `custom`) y `BorderStyle`, refs `borderWidth`/`borderStyle`/`borderRadius` (defectos 1/solid/10), publicación de `--sl-border-width`, `--sl-border-style` y `--sl-border-radius`, guardado en `localStorage`, foto/comparación/aplicado contra el backend (con cast hasta regenerar bindings) y reseteo en `resetAllAppearance` (los expone `useAppearance`).
- `Common/Styles/base/_tokens.scss`: valores por defecto de las tres variables + bloque `[data-rounded=&#x27;custom&#x27;]` que deriva los radios de `--sl-border-radius` (las píldoras siguen en 999px para no romper interruptores ni deslizadores).

##### 3. Bordes fijos refactorizados a las variables

- Los `1px solid var(--color-border[-strong])` de `Bootstrap`, `SettingsModal`, `Downloads`, `DownloadDetail` y `UiColorInput` ahora usan `var(--sl-border-width) var(--sl-border-style) var(--color-border[-strong])`: con presets el resultado es idéntico (1px sólido) y en modo Custom el grosor y el tipo se aplican en toda la app.

##### 4. Backend: persistencia en `launcher_config.json`

- `internal/Config/Config.go`: `AppearanceConfig` gana `BorderWidth` (0..4), `BorderStyle` (enum, `solid` por defecto) y `BorderRadius` (0..28), con defectos en `DefaultAppearance` y saneado en `sanitizeAppearance` (incluido `custom` como valor válido de `Rounded`).

#### Por qué

- A pedido del owner: poder modificar aún más los bordes (grosor, color, tipo y redondeado) desde la personalización, con un modo `Custom` en el selector que despliega esos ajustes.

#### API afectada

- `AppearanceConfig` (Go + bindings): tres campos nuevos (`borderWidth`, `borderStyle`, `borderRadius`); `UpdateAppearance`/`GetAppearance` los transportan sin cambiar firma. `saveBackendSetting` los ignora por diseño (van por `UpdateAppearance`); los bindings se regeneran con el próximo `wails3 build` (el frontend usa cast temporal compatible).

#### Comportamiento anterior/nuevo

- Antes: esquinas solo Suaves/Redondeadas/Cuadradas, bordes siempre de 1px sólidos.
- Ahora: con Personalizado se elige grosor (0..4 px), tipo de línea (5 estilos) y redondeado (0..28 px); el color sigue en los dos campos de color de bordes. Todo persiste en local y en `launcher_config.json`.

#### Cómo verificar

- `go build ./...` en `launcher/` (cero errores) y `bun run build` en `launcher/frontend` (type-check + Vite, 240 módulos).
- Visual: Apariencia → Estilos → Esquinas → Personalizado: aparecen los tres campos; moverlos cambia bordes y radios en vivo; recargar conserva lo elegido.

### 27. Autostart, música fiel, almacenamiento y zoom

#### Qué cambió

##### 1. Opción General: "Iniciar con el sistema"

- Nuevo paquete `App/Startup/` (hoja, sin dependencias internas): Windows escribe `HKCU\...\Run` (requiere `golang.org/x/sys`, ya dependido), Linux crea `~/.config/autostart/steplauncher.desktop` y macOS `~/Library/LaunchAgents/com.steplauncher.plist`. Comparación de ejecutable tolerante (comillas, argumentos, enlaces, mayúsculas).
- Nueva clave `launcher.startWithSystem` (defecto false) + `Manager.SetStartWithSystem`; `App.Get/SetStartWithSystem` (manda el SO, la config es respaldo; solo guarda si el sistema aplicó) y `SystemService.Get/SetStartWithSystem` (binding con error).
- UI: interruptor en General (tras "Ocultar el launcher al jugar"). Renderiza con defecto hasta reconectar el frontend.

##### 2. `backgroundMusic` fiel a la UI (enabled + volume)

- `MusicConfig` pierde `position/coverStyle/discRotation`: nadie los leía (solo el sanitize los forzaba) y la UI solo expone música/archivo/volumen. Migración automática: al leer se ignoran y al guardar desaparecen.
- Queda `{enabled, volume 0..1}` con su saneado. Sin cambios de firmas que lo usen.

##### 3. Almacenamiento con los 4 modos en la UI

- El backend ya los tenía (`normal/minecraft/portable/custom` en `Config/Engine`, con `.minecraft` oficial por SO, portable junto al exe y custom libre; `SetDirectory` exige reinicio y bloquea con sesiones activas).
- UI: grupo "Ubicación" en Almacenamiento con desplegable (`Normal (.StepLauncher)`, `Minecraft oficial (.minecraft)`, `Portátil (junto al ejecutable)`, `Personalizada`) + ruta personalizada (visible solo en personalizada, aviso de reinicio). `SetDirectoryMode/PickDirectory` ya existían como bindings.

##### 4. Zoom: el layout vuelve a llenar la ventana a cualquier escala

- Causa raíz: `#app` lleva `zoom` global y `.app-shell`/`.main-menu` medían `100vh`; en Chromium las unidades de viewport dentro de un ancestro con zoom se encogen → menú más bajo que la ventana y bandas negras (captura del reporte).
- `.app-shell` y `.main-menu` miden ahora `100%` (cadena `html/body/#app` ya era 100 %, inmune al zoom). El zoom sigue escalando textos y controles; solo el llenado deja de depender del viewport.

#### Por qué

- A pedido del owner (4 puntos): autostart nuevo, fidelidad UI→JSON, modos de carpeta visibles y zoom utilizable.

#### API afectada

- Nuevos bindings: `GetStartWithSystem/SetStartWithSystem` (System). `MusicConfig` pierde 3 campos (regenerar bindings al reconectar). Sin cambios de firmas existentes.

#### Comportamiento anterior/nuevo

- Antes: sin autostart; `backgroundMusic` con 3 claves muertas; modos de carpeta solo por backend; zoom con bandas negras.
- Ahora: autostart por SO + clave; música `{enabled, volume}` y autolimpieza; modos elegibles en UI (aplican al reiniciar); ventana llena a 50–200 %.

#### Cómo verificar

- `go build ./...` en `launcher/` (exit 0), `go vet` y `gofmt` limpios.
- `go test -count=1 ./internal/Config/` (pasa, incluye preservación de bloques).
- `bun run build` en `launcher/frontend` (exit 0).
- Manual Windows: activar autostart crea el valor Run; cambiar a `custom` + reiniciar mueve el workDir; escalar la interfaz a 150 % llena la ventana.

## Notificaciones, presencia y avisos

### 29. Notificaciones: tarjeta del launcher, una sola posición y vista previa

#### Qué cambió

##### 1. Vuelta a la tarjeta del launcher (fuera la píldora)

Archivos: `frontend/src/Common/Components/Ui/UiNotifications/UiNotifications.vue`,
`Styles/UiNotifications.scss`, `UiNotifications.ts`. Se revierte el experimento de
píldora estilo Sileo: la animación con curva muelle se veía rara y no pegaba con la
estática (radios `md`, superficies planas, curva `--ui-ease`). El aviso vuelve a ser la
tarjeta del launcher a ancho completo (22rem): insignia circular tintada por estado,
título en color de texto, mensaje tenue siempre visible, cruz de cierre y barra de vida.
Se elimina el autopilot de expandir/recoger (`expandedIds`, `pilotTimers`, `collapseAt`)
y el token `--ui-ease-spring`, que solo usaban los avisos.

##### 2. Entrada y salida por transición

Archivos: `Styles/UiNotifications.scss`, `base/_motion.scss`, `base/_tokens.scss`. La
entrada/salida pasa de `animation` a `transition` (opacidad + desplazamiento leve +
escala 0.98 con la curva del repo), que es el patrón fiable con `TransitionGroup` y el
mismo que usan el resto de movimientos. Los keyframes con escala marcada (0.92) vuelven
a un desplazamiento sutil de 10px.

##### 3. Solo arriba en el centro

Archivo: `UiNotifications.ts`, `frontend/src/Settings/Sections/AppearanceSection.ts`.
`useUiNotifications` devuelve la posición fija `top-center` y se elimina el desplegable
de posición del panel: los avisos solo salen arriba en el centro. Se mantiene duración
configurable, pausa al cursor (con tiempo restante real) y barra de vida que se congela.

##### 4. Vista previa rehecha: un desplegable + un botón

Archivos: `AppearanceSection.ts`, `frontend/src/Settings/SettingsModal.ts`. Los cinco
botones sueltos se sustituyen por el desplegable "Vista previa"
(Éxito/Info/Advertencia/Error/Todos a la vez) + un único botón primario "Probar". La
rama `testNotifyPreview` lee `notifPreviewType` y dispara el aviso tal cual sale arriba;
el modo "all" apila los cuatro con escalonado de 200ms. Se elimina el import de
`FlaskConical.vue`, que rompía el type-check (el paquete no trae declaraciones de
tipos).

#### Por qué

La píldora con muelle no encajaba con el diseño del launcher y su animación se veía
extraña; los botones de prueba ocupaban cinco filas sin aportar claridad; y había tres
posiciones cuando solo se usa una.

#### API afectada

Sin cambios para quien avisa: `notify({ title, message→, type→, durationMs→ })` sigue
igual. Internas eliminadas del módulo (nadie más las usaba): `expandedIds`, autopilot y
`collapseAt`.

#### Comportamiento anterior/nuevo

Antes: píldora que se expandía/recogía sola con curva muelle, tres posiciones elegibles,
cinco botones de prueba. Ahora: tarjeta fija del launcher, entrada/salida con la curva
del repo, solo arriba-centro, y vista previa con desplegable + un botón.

#### Cómo verificar

`bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: Ajustes →
Apariencia → Notificaciones → Vista previa → Probar (cada estado y "Todos a la vez");
pasar el cursor congela el aviso y la barra de vida.

### 57. Pantalla completa en General > Sistema y widget de reloj en el menú (12/24 h, tipografía, color y ubicación)

#### Qué cambió

##### 1. Pantalla completa del launcher (Ajustes > General > Sistema)

- Nuevo interruptor `fullscreen` («Pantalla completa», defecto apagado) en el grupo Sistema. Se guarda al toque en `launcher_config.json` (`launcher.fullscreen`) y se aplica en vivo a la ventana principal (`Fullscreen`/`UnFullscreen` de Wails); al arrancar se aplica lo guardado.
- Backend: campo `Fullscreen` en `LauncherConfig` + `Manager.SetLauncherFullscreen` + `App.Get/SetLauncherFullscreen` + `SystemService.Get/SetLauncherFullscreen` (aplica la ventana y lo repone en `ServiceStartup`). Frontend: `Get/SetLauncherFullscreen` en `NativeWails/System.ts` con imports estáticos de los bindings + carga y guardado en `SettingsBackend`.

##### 2. Widget de reloj en el menú principal

- Nuevo `Widgets/Components/ClockWidget/` (trío `.vue` + `.ts` + `Styles/ClockWidget.scss`): pastilla plana arriba a la derecha con la hora viva (tictac de 1 s, cifras tabulares), fecha larga en el título y entrada bajando desde arriba (`sl-menu-down-in` nuevo en `_motion.scss`, tras el bootstrap como el resto).
- Nuevo grupo Reloj en Ajustes > General: mostrar/ocultar, formato (24/12 h), tipografía (Lexend/Inter/Sistema + 7 del sistema: Segoe UI, Georgia, Verdana, Tahoma, Trebuchet MS, Consolas y Courier New), color (vacío = texto del tema) y ubicación (las cuatro esquinas; abajo flota encima de la isla de cuenta y del widget de descargas). Todo se aplica en vivo al widget y se guarda al toque en `launcher_config.json` (`personalization.clock`).
- Backend: `ClockConfig` en `Config/v1` (visible nil = true para configs viejas, formato/fuente/posición/color saneados) + `Manager.SetClockConfig` + `App.Get/SetClockConfig` + `AppearanceService.Get/UpdateClockConfig`. Frontend: puente nuevo `NativeWails/Clock.ts` + estado compartido en el composable (patrón de noticias).

##### 3. Los ajustes del reloj y la pantalla completa sí se aplican al abrir

- Causa: los puentes nuevos llamaban por `import()` dinámico con `@vite-ignore`, que en la app construida no resuelve y devolvía nulo siempre (el panel enseñaba los defectos al abrir). Ahora usan imports estáticos de los bindings generados, como el resto de puentes.
- Además `MojangBindings.d.ts` declaraba el módulo de sistema con solo 5 funciones y le hacía sombra al binding real en el type-check: se amplió con los dos métodos nuevos (su borrado, que es lo ideal, queda pendiente de permiso explícito).

#### Por qué

A pedido del owner: poder poner el launcher a pantalla completa desde General > Sistema,
y ver la hora en el menú con formato, tipografía, color y ubicación a gusto (inspirado
en widgets de reloj mínimos: digital con fecha al pasar el puntero).

#### API afectada

Nuevos métodos de servicio Go: `SystemService.Get/SetLauncherFullscreen` y
`AppearanceService.Get/UpdateClockConfig` (imports estáticos desde el frontend; la
posición viaja como clave extra hasta regenerar bindings). Nuevos exports en
`Widgets/Index` (`ClockWidget`, `useClockWidget`, `ensureClockLoaded`, `clockVisible`,
`applyClockVisible/Text`) y en `NativeWails/Index` (`Clock.ts`).

#### Comportamiento anterior/nuevo

Antes: sin pantalla completa del launcher y sin reloj en el menú. Ahora: interruptor en
Sistema que ocupa toda la pantalla (persiste entre arranques) y reloj en la esquina
elegida con su grupo de ajustes (formato, tipografía, color y ubicación, todo
persistente).

#### Cómo verificar

`go build ./...` en `launcher/` y `bun run type-check` + `bun run build-only` en
`launcher/frontend` — limpios. Manual: activar Pantalla completa (la ventana ocupa todo,
se guarda y al reabrir sigue); en General > Reloj cambiar a 12 h, otra tipografía, un
color y otra esquina (el widget cambia al toque); cerrar y reabrir Ajustes (todo sigue
como se dejó); ocultar el reloj (desaparece del menú).

### 58. Rich Presence: botones oficiales, iconos de modloader y reloj sin reinicios

#### Qué cambió

##### 1. Botones en la tarjeta de presencia

- Toda actividad enviada a Discord (`internal/System/Presence/RichPresence.go`) lleva ahora el campo `buttons` con la **Página Oficial** (`https://steplauncher.pages.dev/`) y el **GitHub** del proyecto (`https://github.com/NovaStepStudio/StepLauncher`): el máximo de 2 botones que admite Discord. Las direcciones viven en constantes (`officialSiteURL`, `githubURL`).

##### 2. Icono pequeño por modloader (small image)

- `Activity` gana `SmallImage` y `SmallText`; `buildSetActivity` envía `assets.small_image` + `assets.small_text` cuando hay icono (con su tooltip).
- `presenceLoaderIcon(version)` (en `internal/App/App.go`, con `presenceVersionMentions`) busca el modloader por token dentro del id de versión, sin distinguir mayúsculas y como segmento (al principio o tras un guion), en este orden: `legacyfabric` → `fabric` → `quilt` → `neoforge` → `forge` → `optifine`, con `minecraft` como defecto. El orden importa porque «legacyfabric» contiene «fabric» y «neoforge» contiene «forge».
- Cubre los ids que genera el launcher (`forge-47.2.0`, `fabric-1.21-0.16.0`, `legacyfabric-…`, `quilt-…`, `neoforge-21.1.209`) y los que llegan de perfiles o instaladores antiguos (`1.7.10-Forge10.13.4.1614-1.7.10`, `1.12.2-forge-14.23.5.2860`, `OptiFine_1.8.9_HD_U_M5`): sin esto un Forge clásico caía siempre en el icono de Minecraft.
- No se reutiliza `modloader.DetectLoaderFromID` a propósito: ese clasificador decide el plan de ejecución del juego y solo acepta los ids que genera el propio launcher.
- Se aplica a →Lanzando Minecraft:, →Jugando Minecraft: y al saltar a otra partida en marcha. El menú (→Navegando por el menú») se queda sin icono pequeño: no hay juego cargado.

##### 3. El reloj es el del launcher y no se reinicia

- `App.presenceStart` fija el arranque del launcher (ms) y **toda** actividad lo lleva: lanzar Minecraft, jugar, cerrarlo o cambiar de sección no ponen el contador a cero. Al salir de Minecraft la presencia vuelve a la sección de la interfaz con el tiempo acumulado del launcher.
- Con varias partidas en marcha manda la que sigue corriendo: al terminar una, la presencia vuelve a la otra sin tocar su tiempo (antes se reiniciaba a 0).
- El registro de partidas se queda como estaba (`activeGames map[string]struct{}` con `markGameActive`): ya no guarda instantes porque el reloj es único.

##### 4. API interna de la presencia

- `presence.Manager.SetActivity` pasa de `(details, state string, start int64)` a recibir la `Activity` completa; su único consumidor es `internal/App/App.go`.

#### Por qué

A pedido del owner: accesos directos desde la tarjeta de presencia a la web oficial y al
repositorio, un icono pequeño que diga con qué modloader se está jugando (los recursos
ya estaban subidos a la app de Discord: fabric, forge, legacyfabric, minecraft,
neoforge, optifine y quilt) y un reloj que no se reinicie cada vez que se ejecuta una
versión.

#### API afectada

Sin cambios de bindings Go: la presencia no se expone al frontend. Cambios internos:
campos `SmallImage`/`SmallText` y nueva firma `presence.SetActivity(Activity)`,
constantes `officialSiteURL`/`githubURL`; y en `internal/App/App.go` los helpers
`presenceLoaderIcon`/`presenceVersionMentions` más el reloj único de la presencia
(`presenceStart`).

#### Comportamiento anterior/nuevo

Antes: la actividad solo llevaba details/state/tiempo, sin botones ni icono; y cada
`game_started` (o al volver a una partida en marcha) ponía el reloj a cero, así que
ejecutar una versión reiniciaba el tiempo. Ahora: toda actividad muestra los botones
«Página Oficial» y «GitHub», aparece el icono del modloader (o el de Minecraft si es
vanilla) y el contador es el tiempo del launcher desde su arranque: no se reinicia al
lanzar ni al cerrar Minecraft.

#### Cómo verificar

`go build ./...` y `go vet ./internal/App ./internal/System/Presence` en `launcher/` y
`bun run type-check` en `launcher/frontend` — limpios. Manual: con Discord abierto y la
presencia activada, ver los dos botones en el menú; lanzar una versión vanilla (icono de
Minecraft) y una de Fabric/Quilt/Forge/NeoForge/Legacy Fabric (su icono y su tooltip);
comprobar que al pasar de →Lanzando Minecraft: a →Jugando Minecraft: el contador no
vuelve a 0; y con dos partidas en marcha, cerrar una y ver que la otra conserva su
tiempo.

### 59. Fuera el widget del reloj y Rich Presence con estado por sección y por elemento

#### Qué cambió

##### 1. Eliminado el widget del reloj, de punta a punta

- Frontend borrado: `Widgets/Components/ClockWidget/` (el trío `ClockWidget.vue` + `ClockWidget.ts` + `Styles/ClockWidget.scss`), el puente `Common/NativeWails/Clock.ts` y su línea del barrel `NativeWails/Index`. Fuera también el `<ClockWidget />` de `MainMenu.vue`, el `ensureClockLoaded()` de `MainMenu.ts`, los exports de `Widgets/Index`, el grupo «Reloj» de Ajustes > General (icono `Clock` y sus cinco campos), los manejadores `applyClockVisible/applyClockText` de `SettingsModal.ts` y la lectura `getClockConfig()` de `SettingsBackend.ts`.
- Estilos del reloj: fuera el keyframe `sl-menu-down-in` de `_motion.scss` y la regla `[data-menu-enter='down']` de `MainMenu.scss` (solo los usaba el reloj; `left` y `up` siguen igual), más la declaración del icono `Clock` en `AnimatedIcons.d.ts`.
- Backend: fuera `ClockConfig` de `Config/v1` (tipo, `DefaultClockConfig`, `Effective`, `ClockVisible` y los validadores de tipografía/esquina/color), el campo `personalization.clock`, el alias `config.ClockConfig`, `DefaultClock`, `Manager.SetClockConfig`, el saneado de `Sanitize.go`, `App.Get/SetClockConfig` y `AppearanceService.Get/UpdateClockConfig`. La `clock` vieja de `launcher_config.json` se ignora al leer y desaparece al guardar (no hay lista blanca de sub-claves de `personalization`).
- Bindings regenerados con `wails3 generate bindings -clean=true -ts -i` (los mismos 54 ficheros que antes): sin `ClockConfig` en `Config/v1/models.ts` y sin `GetClockConfig`/`UpdateClockConfig` en `appearanceservice.ts`.
- Sin tocar nada más del menú: la pantalla completa sigue en el mismo grupo Sistema, y siguen el widget de descargas, el de noticias y las entradas del sidebar/dock.

##### 2. La presencia dice en qué sección estás y en qué elemento

- Nuevo `App.SetRichPresenceState(section, target string)` y su binding `AccountService.SetRichPresenceState`. El frontend manda **claves** más el elemento abierto y el backend pone el texto visible: `menu` → «Navegando por el menú», `instances` → «Navegando por Instancias» o «Visualizando {instancia}», `versions` → «Eligiendo versión», `downloads` → «Descargando Minecraft», `accounts` → «Gestionando cuentas», `news` → «Viendo las Noticias» o «Viendo {noticia}», `settings` → «Ajustando el launcher» y `screenshots` → «Viendo capturas». Clave vacía o desconocida → menú; `target` vacío → el texto general de la sección.
- Los textos largos (títulos de noticia o nombres de instancia) se recortan con `presenceText` al límite que admite una línea de actividad en Discord (128 caracteres), con puntos suspensivos.
- Frontend: `Common/NativeWails/Account.ts` gana `setRichPresenceSection(section, target)` y el tipo `RichPresenceSection`; composable nuevo `Common/Composables/RichPresence.ts` (`setPresenceSection`, que deduplica por sección+elemento, y `resetPresenceSection`); `MainMenu.ts` cablea el aviso con `PRESENCE_BY_ACTION` (abrir sección avisa y cada cierre vuelve al menú).
- Noticias: `News/NewsPanel.ts` avisa con el título en `openArticleItem` (noticia que se abre en el navegador), `openPatchItem` y `openReleaseItem`, y vuelve al texto general en `closeReader`. Instancias: `Instances/InstancesPanel.ts` avisa el nombre en `openDetail` y lo quita en `closeTop` y `openCreate`.
- Al jugar una instancia el estado la nombra: «Lanzando {instancia}» y «Jugando {instancia}» (si la partida viene de una versión suelta se queda «Lanzando/Jugando Minecraft»). Para eso `GameEventData` (`internal/Game/Events.go`) viaja ya con `instanceName`, que existía en `GameInstance`; y el registro de partidas pasa a `map[string]string` (versión → instancia) con `markGameRunning`, `markGameStopped` y `activeGame`.
- Reglas: con una partida en marcha manda el estado del juego y la sección solo se guarda para cuando termine; al volver a activar la presencia desde Ajustes se refresca con la sección actual; repetir el mismo par sección+elemento no vuelve a avisar al backend.

#### Por qué

A pedido del owner: quitar el reloj del menú (ya no lo quiere, con su grupo de ajustes y
toda su configuración) y dejar de ver →Navegando por el menú» siempre en Discord; ahora
cada sección tiene su estado y, dentro de Noticias e Instancias, se nombra el elemento
abierto (noticia o instancia) y también la instancia que se está jugando. Como añadido,
el contador de la presencia es el tiempo del launcher: ejecutar o cerrar Minecraft no lo
reinicia y al salir vuelve el tiempo acumulado.

#### API afectada

Bindings regenerados (54 ficheros, mismos): aparece
`AccountService.SetRichPresenceState(section, target string)` (`ByID 3050590224`, dos
parámetros) y desaparecen `AppearanceService.GetClockConfig`/`UpdateClockConfig`;
`Config/v1` pierde `ClockConfig` y `Personalization.clock`; `GameEventData` gana
`instanceName` (solo informativo, no rompe a quien lo lee). Frontend:
`NativeWails/Account.ts` suma `setRichPresenceSection` + `RichPresenceSection`,
`NativeWails/Index` pierde `Clock.ts`, `Widgets/Index` pierde el reloj y aparece
`Common/Composables/RichPresence.ts`.

#### Comportamiento anterior/nuevo

Antes: el menú tenía un reloj configurable (Ajustes > General > Reloj: formato,
tipografía, color y esquina) y la presencia decía siempre «Navegando por el menú», con
el contador reiniciado al ejecutar o cerrar una versión. Ahora: no hay reloj en el
launcher ni configuración suya, la presencia cambia de estado según la sección abierta
→nombrando la noticia abierta, la instancia que se está viendo y la que se está jugando
— y su contador es el tiempo del launcher, que no se reinicia.

#### Cómo verificar

`go build ./...` y `go vet ./internal/App ./internal/Game` en `launcher/`, `wails3
generate bindings -clean=true -ts -i` y `bun run build` en `launcher/frontend` —
limpios. Manual: Ajustes > General ya no tiene el grupo Reloj y el menú no enseña la
hora; abrir Instancias, Capturas, Ajustes, Descargas, Noticias, Cuentas o el selector de
versión cambia el estado en Discord y al cerrar vuelve a →Navegando por el menú»; abrir
una noticia o un parche da →Viendo {título}— y cerrar el lector vuelve a «Viendo las
Noticias»; abrir el detalle de una instancia da →Visualizando {nombre}— y volver a la
lista «Navegando por Instancias»; lanzar esa instancia da →Lanzando/Jugando {nombre}—; y
con el launcher abierto un rato, lanzar y cerrar Minecraft mantiene el mismo contador.

### 60. Avisos del sistema al terminar una instalación y al lanzar Minecraft

#### Qué cambió

##### 1. Aviso del sistema al terminar una instalación

- Nuevo `internal/App/Services/notifications.go`: traductor de eventos del motor a notificaciones nativas (Windows / macOS / Linux) con el servicio de Wails `pkg/services/notifications`, que se crea y registra en `main.go` (`notifications.New()` + `services.SetNotificationService`).
- Disparadores: `download_state` con estado `completed` de una descarga de versión compartida (ids `ver-`; la versión se resuelve con el nuevo `Engine.VersionOfDownload`, que sigue vivo 30 s por `terminalStateTTL`), el evento nuevo `instance_version_ready` (lo emite el motor desde `SetOnVersionReady`, con instancia y versión) y `modpack_installed` (instancia recién creada desde un modpack).
- Regla del owner: **si el usuario está mirando el launcher no salta**. Se comprueba con `win.IsVisible() && win.IsFocused()` (sin ventana — p. ej. cerrada a la bandeja— el aviso sí sale, que es justo cuando hace falta).

##### 2. Aviso al lanzar Minecraft, con 10 s de confirmación

- Al `game_starting` se arma el aviso (`launchWatch` con mutex: los eventos llegan en goroutines distintas) y se programa un plazo de `launchConfirmTimeout = 10 s`. Si dentro llega `game_started` → aviso →Minecraft abierto»; si llega antes `game_crashed` o `game_stopped` → aviso de que no arrancó; si se agota el plazo → aviso de que no arrancó en 10 s.
- Tras el arranque el seguimiento queda desarmado: cerrar o parar el juego después no genera avisos falsos. Con dos lanzamientos seguidos, manda el Último armado.
- El texto nombra la partida: la instancia si el evento trae `instanceName` y, si no, la versión.

##### 3. Los dos avisos se apagan desde Ajustes > General > Notificaciones

- Config: `launcher.notifyInstall` y `launcher.notifyLaunch` en `Config/v1` (punteros, nil = true como el resto), con `NotifyInstallEnabled()`/`NotifyLaunchEnabled()`, saneado en `Sanitize.go`, fábrica en `Defaults.go` y entrada en `KnownLauncherKeys` para que no se audite como clave muerta.
- Backend: `Manager.SetNotifyInstall/SetNotifyLaunch` + `App.GetNotifyInstallEnabled/SetNotifyInstall/GetNotifyLaunchEnabled/SetNotifyLaunch` + `ConfigService.SetNotifyInstall/SetNotifyLaunch` (la lectura la hace el frontend desde la foto de la config, igual que el resto).
- Frontend: nuevo grupo **Notificaciones** en Ajustes > General (icono `Bell`, registrado en `AnimatedIcons.d.ts`) con →Avisar cuando termine de instalarse» y →Avisar al lanzar Minecraft:; `setNotifyInstall`/`setNotifyLaunch` en `NativeWails/Config.ts` y los casos de guardado en `SettingsBackend.ts`.

#### Por qué

A pedido del owner: que avise el sistema cuando una versión o instancia termina de
instalarse y cuando Minecraft arranca (o falla), porque las instalaciones y los
arranques largos se hacen en segundo plano. Y que los dos avisos tengan su interruptor
en la configuración.

#### API afectada

Bindings regenerados (`wails3 generate bindings -clean=true -ts -i`):
`ConfigService.SetNotifyInstall` (`ByID 2700192041`) y `SetNotifyLaunch` (`ByID
39351629`). `LauncherConfig` gana `notifyInstall` y `notifyLaunch` (con nil = true, así
que las configs viejas salen con los avisos activos). Motor: `Engine.VersionOfDownload`
y el evento `instance_version_ready` (el frontend lo ignora de momento; solo lo consumen
los avisos). Frontend: `Config.ts` suma los dos setters.

#### Comportamiento anterior/nuevo

Antes: terminar una instalación o lanzar Minecraft no decía nada fuera de la ventana
(solo el progreso dentro de la app) y no había forma de activarlo o apagarlo. Ahora:
aviso del sistema al terminar de instalar (omitido si el launcher está delante) y aviso
de arranque/fallo de Minecraft confirmado a los 10 s, ambos con interruptor propio en
Ajustes > General > Notificaciones.

#### Cómo verificar

`go build ./...` y `go vet ./internal/...` en `launcher/`, `wails3 generate bindings
-clean=true -ts -i` y `bun run build` en `launcher/frontend` — limpios. Manual: con el
launcher minimizado a la bandeja, instalar una versión y comprobar el aviso del sistema
con su nombre; con el launcher delante, comprobar que **no** salta; lanzar Minecraft y
ver el aviso de arranque (y el de fallo si se cancela a mitad o si no arranca en 10 s);
apagar los dos interruptores y confirmar que deja de avisar.

## Infraestructura, backend y configuración

### 20. TTL de cache cableados al motor

#### Qué cambió

##### 1. Los 5 sliders de TTL ya guardan y cargan de verdad

- Manifiestos, Recursos, Versiones, Modloaders y Java leen la config del motor (`EngineConfig()` vía NativeWails) y muestran las horas efectivas; al soltar el deslizador escriben `"Xh"` con `UpdateEngineConfig()` (lectura-modificación-escritura sobre cache, al toque como el resto).
- Los textos de duración raros o vacíos caen al defecto efectivo del motor (`DefaultTTLs`: 24/48/24/24/48 h); los defectos de la UI se alinearon a esos valores (antes inventaba 6/168/24/24/168).
- Sin backend (dev en navegador) valen los defectos sin romper.

##### 2. Alias de tipo para no chocar con el servicio

- `NativeWails` expone `EngineConfigModel` (el modelo `engineconfig.Config` en camelCase): el nombre `EngineConfig` ya lo ocupa la función del servicio System y TypeScript no deja duplicarlo con `verbatimModuleSyntax`.

#### Por qué

- A pedido del owner: eran los únicos controles decorativos con backend real detrás (el motor lee `cacheTTL*` al arrancar y la cache los aplica). Ahora lo que muestran es lo que el motor usa.

#### API afectada

- Reuso de `EngineConfig()` / `UpdateEngineConfig(cfg)` del servicio System (sin cambios Go). Nueva cache `engineCache` en `SettingsBackend` + casos `ttl*` en `persistSetting`.

#### Comportamiento anterior/nuevo

- Antes: mover un TTL solo cambiaba la UI; al reabrir volvía al defecto inventado y el motor nunca se enteraba.
- Ahora: al abrir se ven las horas efectivas del motor; al soltar se escriben (`"168h"`→) y el próximo arranque las aplica.

#### Cómo verificar

- `bun run build` en `launcher/frontend` (type-check + Vite, cero errores).
- Visual con backend: cambiar un TTL, cerrar y reabrir Ajustes (conserva el valor); revisar el archivo engineconfig (`cacheTTL*` con el `"Xh"` elegido).

### 21. Frontend sin comunicación con Wails

#### Qué cambió

##### 1. Eliminada toda la comunicación frontend <> Wails/bindings (sin guardar datos)

- El dominio `Common/NativeWails/` ya no importa `@wailsjs/...` ni `@wailsio/...`: `Types.ts` define interfaces locales, `Calls.ts` (`tryNative`) devuelve el defecto sin invocar al backend, `Runtime.ts` expone un `Events` local sin operaciones y los servicios (`Account`, `Appearance`, `Config`, `Game`, `Music`, `System`) son stubs que rechazan sin llamar a Go.
- Consumidores cortados y en solo-memoria: `Appearance.ts` (aplica sin `UpdateAppearance` ni `GetAppearance`), `Background.ts` y `BackgroundMusic.ts` (fondo de fábrica, sin `GetPersonalization`/`ListMusic`/`ReadLocalFile` ni eventos `game_*`), `Bootstrap.ts` (tipografías vacías, sin `GetLauncherAssets`), `Downloads.ts` (Jugar solo avisa "Sin backend", sin `GetSelectedAccount`/`ResolveAccountCredentials`/`LaunchMinecraft`), `SettingsBackend.ts` (toda la API conservada pero sin persistencia: carga defectos, guardados y diálogos nativos son no-ops que devuelven nulo/falso) y `FontList.ts` (tipo `FontSlot` desde `SettingsBackend`).
- No se guarda nada: sin `launcher_config.json`, sin `localStorage` ni migración de llaves viejas; todo el estado vale en memoria hasta cerrar la app. El backend Go queda intacto, solo deja de ser llamado.

#### Por qué

- A pedido del owner: quitar del launcher todas las interacciones con el backend de Wails, manteniendo la UI compilable y navegable sin persistencia.

#### API afectada

- Sin llamadas a bindings ni runtime de Wails desde `frontend/src` (cero importaciones de código a `@wailsjs`/`@wailsio`/`NativeWails`; solo quedan menciones en comentarios). `SettingsBackend` conserva sus firmas (`loadBackendSettings`, `saveBackendSetting`, `pickNative*`, `importCustomFont`→) para que `SettingsModal` compile sin cambios.

#### Comportamiento anterior/nuevo

- Antes: la apariencia, fondo, música, ajustes, cuentas y lanzamiento lean/escribían vía NativeWails con `tryNative` y persistían al toque.
- Ahora: todo cambio es visual y en memoria; al cerrar se pierde. Jugar, importar fondos/fuentes/música y diálogos nativos avisan o devuelven vacío sin invocar a Go.

#### Cómo verificar

- `bun run build` en `launcher/frontend` (type-check + Vite, cero errores).
- Búsqueda de importaciones: ninguna línea de código importa `@wailsjs`, `@wailsio` o `@/Common/NativeWails/Index` fuera del propio dominio desactivado.

### 22. Backend reorganizado por dominios

#### Qué cambió

##### 1. Respaldo previo en `_internal-old/` (excluido del build)

- Copia íntegra del `internal/` anterior (140 archivos, estructura `Config/Core/Handlers/Music/RichPresence/Services/Tray/Updater`) en `launcher/_internal-old/` como referencia. Se renombró con prefijo `_` para que la herramienta Go lo ignore (`go build ./...` no lo compila) y se añadir a `.gitignore` para que no se commitee. No se tocó su contenido.

##### 2. Nuevo Árbol `internal/` por dominios (21 paquetes top-level)

- `app/` (antes `Handlers`: `App` + `Assets/Background/Gallery/Music/MusicBackend/Runtime`, paquete `app`).
- `engine/` (antes `Handlers/Engine`, 20 archivos planos intactos) + `engine/config/` (antes `engineconfig`).
- `game/` (antes `Core/Launcher`, paquete `game`) con subdominios reales: `game/launch` (antes `Helpers`, paquete `launch`), `game/history`, `game/instance`, `game/gamelog` (antes `Log`), `game/process` (antes `Utils`, paquete `process`: `LaunchProcess/KillTree`, `Log4j2XMLWriter`, `OpenInExplorer`), `game/profile`.
- `downloads/` (antes `Core/Downloader`, paquete `downloads`).
- `accounts/` + `accounts/auth` (antes `Core/Accounts` y `Core/Auth`, paquete `auth`).
- `config/` (antes `Config`, paquete `config`), `assets/`, `cache/`, `logger/`, `mods/`, `modloader/` + `installer/` + `provider/`, `music/` + `history/` + `nowplaying/` + `playlist/`, `news/`, `platform/`, `utils/` (único `utils` restante), `tray/`, `updater/` (paquete `updater`), `presence/` (antes `RichPresence`), `services/` (los 10 `Service.go` en un solo paquete `services`: `account/appearance/config/download/game/instance/modloader/mods/music/system.go`).
- Nuevo `version/` (hoja sin dependencias: `AppName/AppVersion/AppAuthor`); `engine/config` los reexporta para no romper consumidores.

##### 3. Deuda eliminada

- Borrado `Core/Downloader/Utils`: duplicaba byte a byte `CalcPercent/MaxInt/VerifySHA1/FileExists` ya existentes en `downloader`; sus 3 consumidores (`game/instance/Verify.go`, `modloader/Orchestrator.go`, `modloader/provider/Forge.go`) ahora usan `downloads.*`.
- Roto el ciclo `Core/News → Handlers/Engine/engineconfig`: `news` ahora importa solo `version` para el `User-Agent`.
- Un solo `utils` (antes 3 paquetes `utils` que exigían alias): `game/process` y el duplicado borrado lo despejan.
- Paquetes en minúsculas según convención Go (`Config→config`, `News→news`, `RichPresence→presence`, `Handlers→app`, `authlib→auth`, `worker→updater`); alias duplicado `ScreenshotInfo` unificado en `services`.
- `gofmt -w` en todo el Árbol (venía con 40 archivos sin formato; ahora 0).

#### Por qué

- A pedido del owner: lo esparcido vuelve a dominios con lugar fijo (misma filosofía feature-first del frontend), desaparecen las carpetas de 1 archivo que no aportaban (`Services/*`, `Downloader/Utils`) y la base queda extensible (nuevos dominios cuelgan de `internal/`; nuevo auth cabe en `auth/`; nueva música en `music/`).

#### API afectada

- Solo rutas de importación y nombres de paquete Go (`main.go` re-cableado a `services.*`, `app.NewApp`, `updaterworker`). Sin cambios de firmas, sin concurrency nueva, sin bindings editados a mano. Los bindings de `frontend/bindings/` quedan pendientes de regenerar con `wails3 generate bindings` cuando se reconecte el frontend (hoy desacoplado, compila igual).

#### Comportamiento anterior/nuevo

- Antes: `internal/{Config,Core/*,Handlers/*,Music/*,RichPresence,Services/*,Tray,Updater}`, 10 carpetas de servicio con 1 archivo, 3 paquetes `utils`, `news` importando `Handlers`.
- Ahora: `internal/` con 21 dominios, 1 paquete `services`, 1 `utils`, sin importaciones de `Core` hacia `Handlers`. Mismo comportamiento en ejecución.

#### Cómo verificar

- `go build ./...` en `launcher/` (verde).
- `go vet ./internal/... .` (limpio), `gofmt -l internal/ main.go` (vacío).
- `go test ./internal/game/instance/ ./internal/mods/` (pasan).
- `bun run build` en `launcher/frontend` (type-check + Vite, cero errores).

### 23. Backend compactado a 5 dominios raíz

#### Qué cambió

##### 1. Reagrupado de 21 carpetas sueltas a 5 raíces (a pedido del owner)

- `app/`: fachada Wails + `engine/` (coordinador y sus 20 archivos) + `services/` (los 10 servicios en un paquete) + `tray/`.
- `config/`: `Config.go` (launcher_config) + `engine/` (config del motor y directorios) + `version/` (identidad).
- `game/`: todo Minecraft: archivos del lanzamiento + `accounts/` (+ `auth/`), `downloads/`, `modloader/` (+ `installer/`, `provider/`), `mods/`, `launch/`, `instance/`, `history/`, `profile/`, `gamelog/`, `process/`.
- `media/`: `music/` (+ `history/`, `nowplaying/`, `playlist/`) + `assets/` (fondos, fuentes, galería).
- `system/`: `platform/`, `cache/`, `logger/`, `utils/`, `news/`, `updater/`, `presence/`.
- Solo cambiaron rutas de importación (`StepLauncher/internal/...`); ningún nombre de paquete, firma ni lógica se tocó. `main.go` re-cableado a las nuevas rutas.

#### Por qué

- La reorganización anterior (el [cambio 22](#22-backend-reorganizado-por-dominios) dejaba 21 carpetas en la raíz de `internal/`: correcta por dominio pero absurda en cantidad. Ahora cada cosa sigue en su dominio pero bajo 5 paraguas: arranque, configuración, juego, medios y sistema.

#### API afectada

- Rutas Go Únicamente. Sin cambios de firmas ni de concurrencia. Bindings de `frontend/bindings/` pendientes de regenerar al reconectar el frontend (hoy desacoplado).

#### Comportamiento anterior/nuevo

- Antes: 21 dominios sueltos en `internal/`.
- Ahora: los mismos 21 dominios anidados bajo 5 raíces. Mismo comportamiento en ejecución.

#### Cómo verificar

- `go build ./...` en `launcher/` (exit 0).
- `go vet ./...` (limpio), `gofmt -l internal/ main.go` (vacío).
- `go test ./internal/game/instance/ ./internal/game/mods/` (pasan).
- `bun run build` en `launcher/frontend` (type-check + Vite, cero errores).

### 24. Carpetas en mayúscula y reglas anti-rotura

#### Qué cambió

##### 1. Todas las carpetas de `internal/` en mayúscula inicial

- 5 raíces: `App/`, `Config/`, `Game/`, `Media/`, `System/` (antes minúsculas).
- Anidadas igual: `App/Engine|Services|Tray`, `Config/Engine|Version`, `Game/Accounts|Auth|Downloads|Gamelog|History|Instance|Launch|Modloader|Installer|Provider|Mods|Process|Profile`, `Media/Assets|Music|History|NowPlaying|Playlist`, `System/Cache|Logger|News|Platform|Presence|Updater|Utils`.
- Solo cambió la ruta de importación (`StepLauncher/internal/Game/...`); ningún paquete, firma ni lógica se tocó (`package game` sigue mínúscula según convención Go).

##### 2. Blindaje para las próximas 2 actualizaciones (`Doc.go` por raíz)

- `App/Doc.go`, `Config/Doc.go`, `Game/Doc.go`, `Media/Doc.go`, `System/Doc.go`: responsabilidad de cada dominio y sus reglas de dependencia verificadas contra el código (dirección real de imports):
- App compone todo; solo `main` y `App/*` lo importan.
- Config (durable + motor + identidad) puede usar `Media/Assets` y hojas de System; nunca App ni Game.
- Game (todo Minecraft) puede usar hojas de System (`Cache`, `Platform`, `Utils`); nunca App, Config ni Media.
- Media es hoja pura (cero imports internos).
- System es hoja salvo `News`/`Updater` (usan `Game/Downloads` y `Config/Version`).
- La versión sigue en un solo archivo (`Config/Version/version.go`): la 2.5.2+ se toca ahí.
- Concurrencia recordada en cada Doc: sin bloquear bindings, sin `RWMutex` en I/O, mutex por instancia.

#### Por qué

- A pedido del owner: gusto por mayúscula inicial (como el frontend) y que la estructura aguante las próximas 2 actualizaciones sin romperse: lo que antes se rompía (capa invertida, duplicados, nombres) ya no existe, y las reglas quedan escritas junto al código, no solo en Changelogs.

#### API afectada

- Rutas Go Únicamente. Sin cambios de firmas ni de concurrencia. Bindings pendientes de regenerar al reconectar el frontend.

#### Comportamiento anterior/nuevo

- Antes: mismas 5 raíces en mínúscula y sin reglas escritas en código.
- Ahora: mayúsculas + 5 `Doc.go` con las reglas. Mismo comportamiento en ejecución.

#### Cómo verificar

- `go build ./...` en `launcher/` (exit 0).
- `go vet ./...` (limpio), `gofmt -l internal/ main.go` (vacío).
- `go test ./internal/Game/Instance/ ./internal/Game/Mods/` (pasan).
- `bun run build` en `launcher/frontend` (type-check + Vite, cero errores).
- `_internal-old/` intacto (140 archivos, estructura original).

### 25. Config versionada y WebView2 estable

#### Qué cambió

##### 1. `launcher_config.json` escalable: `schemaVersion` + bloques futuros intactos

- Nuevas claves top-level (aditivas, sin renombrar nada existente): `schemaVersion: 1` y `appVersion` (Última versión que escribió el archivo, diagnóstico para migraciones).
- El `Manager` aparta al cargar los bloques que no conoce (`unknown`) y los reinyecta intactos al guardar: una 2.6.0 abriendo un archivo de la 2.6 no amputa sus claves nuevas. La migración legada (formato plano) también preserva sus rarezas.
- Nueva cadena de migración `ensureSchema()` (pasos N→N+1; hoy 0→1 = sellar). Carga corrupta sigue sin sobrescribirse.
- `Config_test.go` nuevo con 4 tests: bloques futuros sobreviven, legada migra sin perder valores, sellado de esquema/versión y corrupto no sobrescrito.
- Mapa UI→JSON verificado contra `Settings/Sections/`: General (`checkUpdates/trayOnClose/richPresence/hideLauncher` → `launcher`), Juego (`verifyBeforeLaunch/authVerify/offlineMode/compatMode/fullscreen/javaMode/javaCustomPath/gpuType/gpuPreset/winWidth/winHeight/javaArgs/gameArgs/detailedLogs` → `minecraftConfig`; `ram/cores` → motor), Descargas (`parallel/maxMbps/minMbps/maxRetries/stallTimeout/maxStallRetries/skipVerify/verifyIntegrity/ttl*` → `launcher` + motor), Red (`proxy*` → `minecraftConfig`), Almacenamiento (`separateGameDir`), Apariencia (`bgType/bgImage/bgVideo/bgImages/bgDuration/uiScale/bgVeil/iconScale/uiFontFamily/displayFontFamily/...` → `personalization` + `appearance`), Música (`bgMusicEnabled/bgVolume` → `personalization.backgroundMusic`; `coverStyle/showCovers/coverOpacity/colorMode/musicDirs/autoScan/pageSize` → `musicPanel`).

##### 2. WebView2 con ruta estable (fin de las carpetas por update)

- Causa raíz: Wails v3 usa por defecto `%APPDATA%/[nombre del exe]` (`WebviewUserDataPath` vacío en `application_options.go:281`); como cada release versiona el exe (`StepLauncher-v2.5.0-beta.1.exe`, `-beta.2`, …), cada update creaba su carpeta (la captura del reporte).
- `main.go` ahora fija `Windows.WebviewUserDataPath = <workDir>/WebView2` (estable ante renombres, vale en portable/custom) creándola al arrancar; si falla, vuelve al defecto para no impedir el arranque.
- Limpieza best-effort al arrancar (solo Windows): borra directorios huérfanos `steplauncher-*-v*.exe` en `%APPDATA%`, nunca la carpeta del exe en ejecución ni `steplauncher.exe` (sigue viva). Los errores se ignoran para no bloquear.

#### Por qué

- A pedido del owner: una config que crezca sin romperse (versiones + migraciones + preservación) y fin de la proliferación de carpetas del navegador por update.

#### API afectada

- `config.Config` suma 2 campos; `Manager` suma preservación interna (invisible en bindings). Sin cambios de firmas. Bindings pendientes de regenerar al reconectar el frontend.

#### Comportamiento anterior/nuevo

- Antes: sin versión de esquema; un archivo futuro se amputaba al guardar; cada update un WebView2 nuevo.
- Ahora: esquema sellado, bloques futuros intactos, migraciones encadenables; un solo `WebView2` estable + huérfanas limpiadas.

#### Cómo verificar

- `go build ./...` en `launcher/` (exit 0), `go vet` limpio, `gofmt` limpio.
- `go test -count=1 ./internal/Config/ ./internal/Game/Instance/ ./internal/Game/Mods/` (pasan).
- `bun run build` en `launcher/frontend` (cero errores).

#### Anexo: `launcher_config.json` perfecto de referencia (fábrica)

```
`{
        "schemaVersion": 1,
        "appVersion": "2.6.0",
        "minecraftConfig": {
          "hardwareEnabled": false,
          "hardwareAcceleration": false,
          "gpuType": "disabled",
          "gpuPreset": "disabled",
          "javaMode": "official",
          "javaCustomPath": "",
          "proxyEnabled": false,
          "proxyHost": "",
          "proxyPort": 0,
          "proxyUser": "",
          "proxyPass": "",
          "authVerify": true,
          "windowWidth": 854,
          "windowHeight": 480,
          "fullscreen": false,
          "javaArgs": "",
          "gameArgs": "",
          "offlineMode": false,
          "compatMode": false,
          "detailedLogs": true,
          "separateGameDir": true
        },
        "launcher": {
          "maxRamGB": 4,
          "maxMbps": 0,
          "minMbps": 0,
          "concurrentDownloads": 4,
          "hideLauncherOnLaunch": true,
          "trayOnClose": true,
          "maxRetries": 10,
          "stallTimeoutMs": 15000,
          "maxStallRetries": 5,
          "skipVerify": true,
          "maxCores": 7,
          "verifyIntegrity": false,
          "integritySector": "todo",
          "checkForUpdatesOnStart": true,
          "launchAfterInstall": false,
          "verifyBeforeLaunch": true,
          "richPresence": true
        },
        "personalization": {
          "uiScale": 100,
          "background": {
            "type": "none",
            "imagePath": "",
            "videoPath": "",
            "dynamicImages": [],
            "dynamicOrder": "sequential",
            "dynamicInterval": 10
          },
          "backgroundMusic": {
            "enabled": false,
            "position": "bottom-center",
            "coverStyle": "disc",
            "discRotation": true,
            "volume": 1
          },
          "fontPrimary": "Lexend",
          "fontSecondary": "Inter"
        },
        "appearance": {
          "wave": true,
          "shadows": true,
          "blur": false,
          "animations": true,
          "blurTarget": "modal",
          "rounded": "soft",
          "borderWidth": 1,
          "borderStyle": "solid",
          "borderRadius": 10,
          "animSpeed": 1,
          "uiFont": "inter",
          "displayFont": "lexend",
          "titleSize": 17,
          "textSize": 13,
          "panelOpacity": 100,
          "bgVeil": 0,
          "iconScale": 100,
          "titleShadow": null,
          "textShadow": null,
          "accent": "#e8eaf0",
          "sidebar": "#131315",
          "modal": "#131315",
          "dock": "#131315",
          "plain": {
            "background": "#0a0a0b",
            "surface2": "#1c1c20",
            "surface3": "#28282e",
            "border": "#2e343d",
            "borderStrong": "#3a414c",
            "faint": "#6b7280",
            "danger": "#e05656"
          },
          "notificationPosition": "top-center",
          "notificationDuration": 5,
          "menuSidebar": ["instances", "versions", "mods", "screenshots", "music", "settings"],
          "menuDock": ["play", "version", "downloads"]
        },
        "idle": {
          "autoCloseModals": false,
          "idleMinutes": 1,
          "configCheckEnabled": true,
          "configCheckMinutes": 3
        },
        "musicPanel": {
          "musicFolder": "",
          "coverStyle": "square",
          "colorMode": "vibrant",
          "pageSize": 20,
          "showCovers": true,
          "allowAbsolute": true,
          "nowPlayingHuge": false,
          "nowPlayingCover": "square",
          "nowPlayingHugeSize": 20,
          "autoScan": "off",
          "smtcSource": "auto",
          "coverOpacity": 1
        },
        "extraData": {
          "assets": "launcher_assets.json",
          "accounts": "launcher_accounts.json",
          "history": "launcher_history.json",
          "profiles": "launcher_profiles.json",
          "crashHistory": "launcher_history_crashes.json",
          "playlists": "launcher_playlists.json",
          "musicHistory": "launcher_music_history.json"
        },
        "firstLaunch": true
      }`
```

Nota: `maxRamGB` (mitad de la RAM, tope 2–8) y `maxCores` (todos menos uno) se calculan
por equipo al primer arranque.

### 26. Eliminados los Doc.go

#### Qué cambió

- Borrados los 5 `Doc.go` creados en el [cambio 24](#24-carpetas-en-mayuscula-y-reglas-anti-rotura) (`App/`, `Config/`, `Game/`, `Media/`, `System/`): a pedido del owner, no aportaban.
- Las reglas de dependencia que contenían siguen vigentes y documentadas en el [cambio 24](#24-carpetas-en-mayuscula-y-reglas-anti-rotura); el código no cambia.

#### Por qué

- A pedido del owner.

#### API afectada

- Ninguna (archivos solo-documentación, sin código).

#### Comportamiento anterior/nuevo

- Sin cambios en ejecución.

#### Cómo verificar

- `go build ./...` en `launcher/` (exit 0).

### 28. Downloader ultra-confiable para conexiones pésimas

#### Qué cambió

##### 1. Descargas reanudables con rangos HTTP (ya no se reinicia de cero)

Archivos: `internal/Game/Downloads/Download.go`, `internal/Game/Downloads/Manager.go`.
El parcial ahora es `<archivo>.part` (antes `.tmp`) y SE CONSERVA entre intentos: si un
corte deja 40 MB de 100 MB, el siguiente intento pide `Range: bytes=41943040-` y
continúa. Antes cada error borraba el temporal (`os.Remove(tmpDest)`) y todo volvía a
empezar, lo que hacía imposible descargar con 0.1~0.8 Mb/s. El `preScan` ya no borra
parciales y muestra sus bytes como progreso inicial; `processTask` descuenta solo los
bytes de la sesión para no descuadrar la velocidad.

##### 2. Sin deadline total de 90 s + stall adaptativo

Archivo: `internal/Game/Downloads/Download.go`. `DefaultHTTPClient` y
`NewConfiguredHTTPClient` ya no llevan `Timeout: 90s` (un `client.jar` de 20 MB a 0.1
MB/s necesita ~200 s y siempre moría). El transporte fija timeouts de conexión (dial/TLS
30 s, cabecera 60 s) y el detector de stall usa un suelo de 30 s con +10 s por cada 8 MB
(tope 180 s): la espera corta de 15 s generaba falsos positivos en enlaces lentos pero
sanos. La cancelación del usuario se propaga como tal en vez de confundirse con un
stall.

##### 3. Archivos grandes por tramos paralelos

Archivo: `internal/Game/Downloads/Download.go`. Desde 16 MB el archivo se baja en 2~4
tramos de ~8 MB (`<dest>.part.c0…`), cada uno con su propia reanudación, y se ensamblan
al final. Si el servidor no soporta rangos (`serverSupportsRange`), se sigue en modo
simple. Los errores fatales (HTTP 400/401/403/404/410, fallos de disco) ya no se
reintentan; los transitorios (timeouts, resets, EOF, 429/5xx) sí, con backoff topado a
30 s.

##### 4. Metadatos con reintentos

Archivo: `internal/Game/Downloads/Fetch.go`. `getWithRetries` (4 intentos, backoff
1s/2s/4s + jitter) en `fetchJSONWithCache` y `fetchJSONFlat`: antes un solo fallo del
manifiesto abortaba TODA la descarga. Se conserva el fallback a cache expirada y el
aviso de proxy mal configurado.

##### 5. Tope duro de 8 descargas concurrentes + adaptativo al 30%

Archivos: `internal/Game/Downloads/Manager.go`, `internal/Game/Downloads/Queue.go`,
`internal/App/Engine/Config.go`, `internal/App/App.go`, `internal/Config/Config.go`,
`launcher/README.md`. `SetMaxConcurrency` y la cola clampan a 1..8 (el backend permitía
64 y el README decía 1–16). El reintento adaptativo baja a la mitad de hilos cuando
falla =30% de la tanda (antes =50% con mínimo 2). `sanitize` también topa a 8 configs
heredadas.

##### 6. Interruptor "Descargar Java oficial de Mojang" (defecto activado)

Archivos: `internal/Config/Config.go` (`LauncherConfig.DownloadJavaRuntime *bool` +
`DownloadJavaEnabled()` + `SetDownloadJavaRuntime` + default/sanitize true),
`internal/Config/Engine/Config.go` (mismo campo + helper + default),
`internal/Game/Downloads/Manager.go` (`SetDownloadJava`, `downloadJavaEnabled`, `Start`
fuerza `filter.Java=false` si está apagado), `internal/App/Engine/Engine.go` (propaga a
ambos gestores), `internal/App/Engine/Config.go` (`SetDownloadJava`),
`internal/App/Engine/Download.go` (`StartFullDownload` respeta el ajuste),
`internal/App/App.go` + `internal/App/Services/config.go`
(`Get/SetDownloadJavaRuntime`). Nil equivale a true: las configs antiguas siguen
descargando Java.

##### 7. Preset de calidad de conexión (select) + defaults saneados + límite real de velocidad

Archivos: `frontend/src/Settings/Sections/DownloadsSection.ts`,
`frontend/src/Settings/SettingsModal.ts`, `internal/App/Engine/Config.go`
(`ApplyDownloadPresetValues` + `ApplyDownloadPreset`), `internal/App/App.go`,
`internal/App/Services/config.go`, `internal/Game/Downloads/Rate.go`. Desplegable
"Calidad de conexión" en Descargas > Red con Mala conexión (2 hilos, 20 reintentos, 60
s, 10 por bloqueo), Normal (4, 15, 60 s, 10) y Mejor conexión (8, 10, 30 s, 5): elegir
ajusta los cuatro deslizadores y guarda al toque. El backend expone lo mismo vía
`ApplyDownloadPreset(level)`. Nuevos defectos: reintentos 15, espera 60 s, reintentos
por bloqueo 10 (backend, config y UI). El `slowReader` solo estrangula por `maxBps`: el
`minBps` como throttle cortaba a los lentos en vez de ayudarlos. Contexto global de
descarga ampliado de 30 min a 4 h (300 MB a 0.1 Mb/s — 50 min).

##### 8. Proxy mudado a Descargas y respetado de verdad por el downloader

Archivos: `internal/Game/Downloads/Proxy.go` (nuevo, `BuildProxyFunc`),
`internal/Game/Downloads/Download.go` (`NewConfiguredHTTPClient` lo honra +
comentarios), `internal/App/Engine/Config.go` (`applyNetworkConfig`),
`frontend/src/Settings/Sections/DownloadsSection.ts` (grupos proxy + credentials),
`frontend/src/Settings/SettingsModal.ts`, `frontend/src/Settings/Sections/Index.ts`,
`frontend/src/Settings/Sections/NetworkSection.ts` (fuera del panel, archivo
conservado). La sección Red desaparece del panel: sus grupos de proxy viven ahora en
Descargas. El cliente HTTP del launcher deja de ignorar el proxy configurado: acepta
`http://`, `https://`, `socks5://` (con o sin esquema, con credenciales) usando solo la
stdlib; proxy inválido conserva el cliente anterior en vez de romper todo, y el fallback
directo ante error de protocolo SOCKS-vs-HTTP sigue intacto (`Fetch.go`). El cambio
aplica en vivo a ambos gestores de descarga y a los providers de modloaders
(`applyNetworkConfig` ya propagaba el cliente). Los flags `-D` de proxy para la JVM del
juego no se tocan. Por defecto todo sigue en directo: sin proxy configurado el
comportamiento es el de antes.

#### Por qué

Con 0.1~0.8 Mb/s las descargas se cortaban y cada reintento empezaba de cero, o el
timeout total mataba los archivos grandes: era imposible completar una versión. Este
apartado es clave para el launcher y ahora tolera cortes repetidos sin perder progreso.

#### API afectada

Nuevos bindings (compatibles, solo aditivos): `GetDownloadJavaRuntime`,
`SetDownloadJavaRuntime(v)`, `ApplyDownloadPreset(level)`. Firmas existentes intactas
(`Start`, `DownloadTask`, estados y eventos sin cambios). Parciales antiguos `.tmp` se
descartan una vez; el formato nuevo es `.part`.

#### Comportamiento anterior/nuevo

Antes: cualquier error borraba el temporal y reiniciaba el archivo; timeout global 90 s;
hasta 64 hilos; Java siempre obligatorio; espera 15 s. Ahora: reanudación por rangos,
sin deadline total, tope 8 con adaptativo, Java opcional (ON por defecto), preset de un
toque para enlaces pésimos.

#### Cómo verificar

`go build ./...` en `launcher/` (ok), `bun run build` en `launcher/frontend`
(type-check + Vite, ok), `go vet` de los paquetes tocados (ok). Tests temporales de resume (Range
visto por el servidor + contenido exacto), fallback sin rangos, ensamblado por tramos de
20 MB, clamp de concurrencia y `BuildProxyFunc` (directo/http/socks5/rechazo de
esquema): PASS (archivos temporales eliminados tras verificar).

### 35. Se elimina Núcleos y se versiona la config en Config/v1

#### Qué cambió

##### 1. Se elimina el ajuste de Núcleos (maxCores/GOMAXPROCS)

Archivos: `internal/Config/Config.go` (campo `MaxCores`, `defaultMaxCores`, saneado y
`SetMaxCores`), `internal/Config/Engine/Config.go` (campo `MaxCores` y defecto por CPU),
`internal/App/Engine/Engine.go` (llamada a `GOMAXPROCS`),
`internal/App/Engine/Config.go` (`SetMaxCores`), `internal/App/App.go` (`Startup`,
`Get/SetMaxCores`, `CPUCount`), `internal/App/Services/config.go` (`Get/SetMaxCores`,
`CPUCount`), `frontend/src/Settings/Sections/GameSection.ts` (slider `cores`),
`frontend/src/Settings/SettingsModal.ts` (tope `cpuCount`),
`frontend/src/Settings/SettingsBackend.ts` (`cpuCount`),
`frontend/src/Common/NativeWails/Config.ts` (stubs `GetMaxCores`, `SetMaxCores`,
`CPUCount`). Los archivos viejos con `launcher.maxCores` se migran solos: el struct ya
no trae el campo, `json.Unmarshal` lo ignora y el próximo `Save` lo purga del
`launcher_config.json`.

##### 2. Se versiona la config del launcher en Config/v1

Archivos nuevos: `internal/Config/v1/Config.go` (foto congelada del esquema v1 sin
`maxCores`) y `internal/Config/v1/References.go` (versión, `KnownTopKeys`,
`KnownLauncherKeys`, `RemovedLauncherKeys` y `HasRemovedLauncherKey`).
`internal/Config/Config.go` importa `v1` (`CurrentSchemaVersion = v1.Version`) y añade
`migrateRemovedV1Keys`, que avisa en el log cuando un archivo viejo trae
`launcher.maxCores` antes de purgarlo. Patrón futuro: copiar a `Config/v2` y añadir el
paso v1→v2 en `ensureSchema`.

#### Por qué

Minecraft no permite correr en varios núcleos y el deslizador confundía en Ajustes >
Juego > Rendimiento. La config además necesitaba versionado (`Config/v1`) para migrar
claves sin adivinar ni romper archivos viejos.

#### API afectada

Se eliminan los bindings `GetMaxCores`, `SetMaxCores` y `CPUCount` (ya no salen en la
UI). Sin reemplazo: solo queda el slider de RAM en Rendimiento. Los bindings se
regeneran con el próximo `wails3 build`.

#### Comportamiento anterior/nuevo

Antes: Ajustes > Juego > Rendimiento mostraba RAM + Núcleos de CPU (tope según
`CPUCount`) y `launcher_config.json` guardaba `launcher.maxCores`. Ahora: solo muestra
RAM, el `launcher_config.json` nuevo ya no trae `maxCores` y los archivos viejos lo
pierden al primer guardado (con aviso en el log).

#### Cómo verificar

`go build ./...` en `launcher/` (ok), `go vet ./internal/Config/... ./internal/App/...`
(ok) y `bun run build` en `launcher/frontend` (type-check + Vite, ok). Manual: abrir
Ajustes > Juego y comprobar que Rendimiento solo tiene RAM; abrir un
`launcher_config.json` viejo con `maxCores`, arrancar y comprobar que desaparece.

### 36. Config usa v1 como fuente única y se parte en archivos

#### Qué cambió

El monolito `internal/Config/Config.go` (1878 líneas, con los structs duplicados de v1)
se partió en 7 archivos por tema y ahora guarda con los tipos de v1:

- `Config.go` (62 líneas): solo aliases (`type Config = v1.Config`, — 10 tipos) más espejos de constantes/claves (`CurrentSchemaVersion`, `knownTopKeys`, `File*`, `ExtraKey*`, `BlurTarget*`, listas de apariencia/menú).
- `v1/Defaults.go` (nuevo): `DefaultAppearance`, listas y defectos de apariencia/menú, `BlurTarget*`, `ExtraKey*` congelados en v1.
- `Defaults.go`: `Default()`, `defaultRAMGB`, `boolPtr`/`floatPtr` (+ `DefaultAppearance` delegando a v1).
- `Manager.go`: `Manager`, carga, `Save`, `splitUnknown`, `ensureSchema` y migraciones (`richPresence`, claves v1, legado).
- `Sanitize.go`: `sanitize` + `sanitizeAppearance`/`sanitizeMenu` y ayudantes (proxy, colores, archivos extra).
- `Minecraft.go`, `Launcher.go`, `Media.go`: setters por dominio (juego, launcher/descargas, música/personalización/apariencia).

#### Por qué

`Config.go` seguía definiendo sus propios tipos para guardar en vez de usar v1, y con
más de 1700 líneas no sobrevivía a futuros cambios: cada ajuste de esquema obligaba a
tocar el mismo archivo gigante en dos sitios. Ahora v1 es la fuente única del guardado y
cada dominio vive en su archivo.

#### API afectada

Ninguna: los aliases mantienen los nombres (`config.Config`, `config.Default()`,
`config.FileAssets`, `config.ExtraKey*`, `config.DefaultAppearance()`→), así que `App` y
`Services` compilan sin cambios. Patrón futuro: copiar `v1` a `v2` y añadir el paso
v1→v2 en `ensureSchema`.

#### Comportamiento anterior/nuevo

Idéntico: mismo JSON, mismas migraciones, mismo saneado. Solo cambia la organización
interna.

#### Cómo verificar

`go build ./...` en `launcher/` (ok), `go vet ./internal/Config/... ./internal/App/...`
(ok) y `bun run build` en `launcher/frontend` (type-check + Vite, ok).

## Correcciones

### Corrección 1. Mover botones duplicaba y ocultar no pegaba

#### El bug en cuestión

Al mover un botón a la otra zona (p. ej. Noticias al sidebar) aparecía en ambas: el
origen conservaba una copia y el oculto no se podía ocultar (el ojo no pegaba).
Introducido en el [cambio 37](#37-botones-del-menu-libres-entre-sidebar-y-dock) al liberar el movimiento entre zonas.

#### Qué afectaba y qué hacía

El orden visible (`visibleOrder` en `MainMenu/Layout.ts`) repone siempre los ids de
fábrica ausentes en lo guardado (para que un botón nuevo de una versión futura aparezca
solo). Al mover Noticias al sidebar, el dock la echaba en falta y la reponía: copia en
ambos. Al ocultar, pasaba lo mismo: la lista guardada la perdía y el orden la reponía,
así que el interruptor no tenía efecto. Sin una lista explícita de ocultos es imposible
distinguir "oculto a propósito" de "botón nuevo".

#### Solución final

Nueva lista `menuHidden` (botones ocultos por el usuario) que viaja en `Appearance` y
persiste en `launcher_config.json`:

- Backend: campo `MenuHidden` en `v1` (entra en v1 antes de su primera release, aún en desarrollo), saneado que quita inventados/duplicados y vacía las zonas de ocultos (lo oculto manda). `GetAppearance` la copia en profundo.
- Frontend: `Appearance.ts` guarda `menuHidden` (más restablecido); `visibleOrder` recibe ocultos y la otra zona, y solo repone novedades de verdad (ausentes en ambas zonas y no ocultas); `setItemVisible` anota/desmarca ocultos; el editor ofrece las ocultas en su zona de fábrica; `resetLayout` las limpia.
- Tipos `NativeWails/Types.ts` al día (`menuHidden`).

Se verificó el recorrido completo: mover Noticias al sidebar (sin copia), ocultarla (se
queda oculta y se ofrece en el editor), mostrarla, y restablecer (fábrica). `go build
./...`, `go vet ./internal/Config/...` y `bun run build` en verde.

### Corrección 2. Skins en Steve por UUID viejo al lanzar

#### El bug en cuestión

Con cuenta AuthLib y skin/capa subidas, la 1.12.2 (y cualquier versión) arrancaba en
Steve aunque el Worker devolvía todo bien. Causa raíz independiente de [la corrección 1](#correccion-1-mover-botones-duplicaba-y-ocultar-no-pegaba)
(botones del menú): está en `internal/Game/Accounts`, no en el frontend.

#### Qué afectaba y qué hacía

Dos defectos sumaban al mismo síntoma (`204` del Worker → Steve):

1. `ResolveForLaunch` (`Manager.go:460-476`) renovaba el token y actualizaba la cuenta guardada, pero devolvía al juego las credenciales VIEJAS (solo refrescaba `creds.AccessToken`). Tras un cambio de nombre/UUID, el juego pedia el perfil anterior: `join` 403 y `profile` 204.
2. `OfflineUUID` (`Auth.go:18-23`) formateaba el MD5 sin bits de versión ni variante, a diferencia de vanilla (`UUID.nameUUIDFromBytes`) y del trigger `offline_mc_uuid` de `api/`. Todo fallback a UUID offline generaba un UUID que no existe en `profiles.mc_uuid` (probado en vivo: el estilo launcher da `204`, el estilo vanilla/`api/` da `200` con texturas firmadas).

#### Solución final

- `Manager.go:473-479`: tras el refresh se devuelven también `UUID` y `Username` rotados (`creds.UUID`/`creds.Username` desde `res.SelectedProfile`).
- `Auth.go:18-28`: `OfflineUUID` pone versión 3 y variante RFC 4122. Queda idéntico al de vanilla y al de `api/` (test `Auth_test.go` lo clava contra el `mc_uuid` real verificado en vivo).
- Nota de migración honesta: las cuentas 100% offline cambian de UUID al convention de vanilla (interoperan con mundos/servidores vanilla); su `playerdata/<uuid-viejo>.dat` hay que renombrarlo al UUID nuevo. Las cuentas AuthLib con UUID viejo guardado se curan re-iniciando sesión (el login guarda el UUID del servidor, `Manager.go:561-567`).

Verificación: `go test ./internal/Game/Accounts/` (nuevo test en verde) y `go build
./...` en verde. Servidor verificado en vivo aparte (ver
`contexto/yggdrasil-cliente-mc26.4-snapshot-3.md` §15): firma `RSA-SHA1` válida contra
la pública del meta.

### Corrección 3. 403 del Worker solo en Java 8 (Steve en 1.16 y abajo)

#### El bug en cuestión

Con cuenta AuthLib correcta (UUID válido, sesión válida) y skin subida, la 1.12.2
quedaba en Steve mientras las modernas cargaban bien. Causa raíz independiente del la
corrección 2 (UUID): el `authlib-injector.log` mostraba `HTTP 403` del Worker en
`profile?unsigned=false`. El mismo endpoint con `curl` devolvía `200`.

#### Qué afectaba y qué hacía

El WAF de Cloudflare (Bot Fight Mode / integridad) bloquea User-Agents de bot conocidos
con una página 403. Probado contra el Worker real:

- `Java/1.8.0_51`, `Python-urllib/3.12` → **403** (página Cloudflare).
- `Java/17.0.1`, `Java/21.0.3`, `StepLauncher`, `Go-http-client/2.0`, `curl` → **200**.

El injector habla por HTTPS con el UA por defecto del Java del juego. Las versiones
modernas corren Java 17/21 (pasan) y las viejas (1.16 y abajo) corren Java 8
(bloqueadas): perfil, `hasJoined` y texturas fallaban solo ahí. El 403 venía del edge,
nunca del código del Worker (que no tiene ningún 403 en esa ruta) ni del launcher.

#### Solución final

- `Launcher.go:563-580`: con authlib-injector activo se añade `-Dhttp.agent=StepLauncher` a los JVM args. Fija el `User-Agent` por defecto de `HttpURLConnection` (el que usa el injector y el juego en versiones viejas) a un valor que pasa el filtro (verificado: `StepLauncher` → 200).
- Arreglo definitivo pendiente del owner (fuera del código): en el dashboard de Cloudflare, excepción WAF/Bots para el Worker ante UA `Java/*` (o desactivar Bot Fight Mode en esa ruta). Sin eso, cualquier cliente Java 8 directo (servidores dedicados sin el flag) seguir» viendo 403.

Verificación: `go build ./...` en verde; matriz de UAs contra el Worker real (ver
arriba); `authlib-injector.log` del caso original como evidencia del 403.

##### Seguimiento: el agente sale del proveedor, no quemado (2026-10-07)

El primer arreglo fijaba `-Dhttp.agent=StepLauncher`. A pedido del owner, el valor ahora
se deriva del proveedor Yggdrasil: `userAgentForInjector` lee `meta.serverName` de la
metadata prefetcheada (`Launcher.go`) y lo sanea a token HTTP/JVM seguro
(`sanitizeUserAgent`: ASCII visible, sin controles ni saltos, espacios colapsados, más.
64). Sin nombre útil cae a `StepLauncher`. Así cada servidor (propio o de terceros) se
presenta con su nombre y no hay nada que configurar. Tests en `HttpAgent_test.go` en
verde.

### Corrección 4. Minimizar a la bandeja al cerrar no cerraba el launcher

#### El bug en cuestión

Reportado por el owner: con *Minimizar a la bandeja al cerrar* apagado en Ajustes >
General > Sistema, al cerrar la ventana el launcher seguía vivo y el icono de la bandeja
se quedaba en la barra de tareas (además sin ventana: no se podía volver a abrir). El
ajuste se guardaba bien, pero no cambiaba el comportamiento.

#### Qué afectaba y qué hacía

`hookCloseToTray` (`internal/App/Services/system.go`) solo cancelaba el cierre y
escondía la ventana cuando el ajuste estaba **activo**. Apagado, no hacía nada: el
cierre destruía la ventana y el proceso se quedaba vivo porque `main.go` arranca con
`DisableQuitOnLastWindowClosed: true` (Windows y Linux), pensado para que la bandeja
sobreviva. Resultado: sin ventana y con el icono colgado, exactamente el síntoma que se
veía, y el interruptor parecía no hacer nada.

#### Solución

El hook decide las dos ramas: con el ajuste activo, `event.Cancel()` + `win.Hide()`
(minimizar a la bandeja, igual que antes); sin él, `s.app.Quit()`, que cierra el
launcher de verdad (destruye el tray y sale). `Quit()` va por `InvokeSync`, que detecta
que ya estamos en el hilo principal y lo ejecuta en línea: no hay deadlock dentro del
hook `WindowClosing`.

#### Cómo verificar

`go build ./...` en `launcher/` — limpio. Manual: con el ajuste activo, cerrar la
ventana minimiza a la bandeja y se recupera desde su menú; apagando el ajuste, cerrar la
ventana cierra el launcher por completo (sin icono en la bandeja y sin proceso vivo).

### Corrección 5. El botón «Importar» de tipografías no hacía nada

#### El bug en cuestión

Reportado por el owner: en Ajustes > Apariencia > Tipografías, el botón «Importar» del
diálogo «Gestionar tipografías» no hacía nada. No abría el selector de archivos, no
copiaba la fuente y, si se recargaba el diálogo, la lista seguía vacía («Sin tipografías
importadas.» y el contador en 0).

#### Qué pasaba en realidad

Eran tres capas sin conectar, y las tres había que arreglarlas:

1. **El frontend era un fantasma.** En `SettingsBackend.ts` las cuatro funciones de la biblioteca estaban vacías, con los parámetros sin usar y la explicación en el comentario: `importCustomFont(_kind, _name)` devolvía siempre `null` («sin backend: siempre nulo»), `loadCustomFonts()` devolvía una lista vacía, `saveCustomFont()` y `deleteCustomFont()` devolvían `false`. El botón llamaba a la primera y se quedaba sin hacer nada.
2. **El backend no sabía registrar una fuente nueva.**`Manager.UpdateFont` (usado por `App.UpdateFontSlot`) recorría las fuentes ya guardadas y, si el path no estaba, devolvía el error «fuente no registrada»: `ImportFont(src)` copiaba el archivo a `launcher/fonts` pero no había forma de meterlo en la biblioteca. Y tampoco de leerla: lo único expuesto era `ListFontFiles()`, con los archivos sueltos y sin nombre ni tipo.
3. **Ni aunque se registrara, se habría visto.** La apariencia usaba el nombre de la fuente como familia CSS (`familyStack()`) pero no publicaba ningún `@font-face`: la familia no existía para el navegador, que caía en la fuente del sistema. Y la biblioteca solo se cargaba al abrir el diálogo, no al arrancar.

#### Solución

- `Manager.UpdateFont` ahora inserta la fuente si el path no estaba (upsert) en vez de fallar; el `Save` de siempre ya sanea lo que entra.
- Puente nuevo en `Common/NativeWails/Appearance.ts`: `listFontSlots()` (la biblioteca de `GetLauncherAssets().fonts`), `pickFontFile()` (diálogo nativo con `.ttf/.otf/.woff/.woff2`), `importFontFile(src)`, `updateFontSlot(slot)`, `deleteFontFile(name)` y `readFontFile(rel)` (data URL para el `@font-face`).
- `SettingsBackend.ts` deja de estar vacío: `loadCustomFonts()` lee y mapea la biblioteca real, `importCustomFont(kind, name)` elige el archivo, lo importa, lo registra y recarga, `saveCustomFont` guarda los cambios propios de la fila y `deleteCustomFont` borra archivo y registro. Además devuelve un resultado con `{slot, cancelled, error}` para que el botón avise en vez de callarse: importada, cancelada o con el motivo del fallo.
- En `Common/Composables/Appearance.ts`, `setCustomFontSlots()` lee los archivos en segundo plano y publica un `@font-face` por familia (formato según la extensión: woff2, woff, opentype o truetype, y `font-weight: 100 900` para que las fuentes variables cubran todos los pesos).
- El bootstrap carga la biblioteca de verdad (`loadCustomFonts()`, antes `setCustomFontSlots([])` fijo), así que las tipografías importadas están disponibles desde que el launcher arranca, sin abrir ajustes.

#### Cómo verificar

`go build ./...` y `go vet ./...` en `launcher/`, y `bun run build` en
`launcher/frontend` — limpios. Manual: Ajustes > Apariencia > Tipografías > «Importar
tipografías» > «Importar» (abrir un `.ttf` o `.woff2` y darle nombre) y ver la fila
nueva con su nombre real, cambiar tamaño y sombra y reiniciar para comprobar que
persiste; elegirla en «Fuente de interfaz» y ver que el texto cambia de verdad; borrarla
y ver que desaparece y que el archivo ya no está en `launcher/fonts`.

### Corrección 6. El video de fondo no entraba en bucle (se quedaba en el último fotograma)

#### El bug en cuestión

Reportado por el owner: el video de fondo llegaba al final y se quedaba ahí, congelado
en el último fotograma, sin volver a empezar.

#### Qué pasaba en realidad

El `<video>` del menú (`MainMenu.vue`) ya tenía el atributo `loop`, y con eso el
navegador repite solo... cuando puede. El atributo reinicia el video al terminar, y para
eso necesita poder buscar el final; con los archivos que se traen de fuera (WEBM o MP4
grabados sin duración declarada en la cabecera, muy habitual en capturas y grabaciones)
el final no es buscable y el bucle nunca arranca: el elemento llega al último fotograma
y ahí se queda. Y el video de fondo llega como data URL desde `ReadLocalFile`
(`Background.ts`), o sea, tal cual lo eligió el usuario.

#### Solución

- En `Common/Composables/Background.ts` hay ahora un vigilante del bucle: `onBackgroundVideoProgress()` (la llama el `timeupdate` del `<video>`) apunta el tiempo del video y, si deja de crecer durante `VIDEO_STALL_MS = 1500` ms, lo devuelve al principio con `currentTime = 0` y reanuda con `play()` si estuviera parado.
- `onBackgroundVideoEnded()` hace lo mismo en el evento `ended`, que es el camino normal de los archivos con duración.
- El elemento se busca con `document.querySelector('.main-menu-video')`, como ya se hacía con el `.main-menu` en el mismo composable, así que no hace falta pasar refs por la vista. El atributo `loop` se queda: cuando el navegador puede repetir, hace falta menos.

#### Cómo verificar

`bun run type-check` y `bun run build` en `launcher/frontend` — limpios. Manual: poner
un video de fondo y dejarlo llegar al final (también con la app minimizada y luego
restaurada): tiene que volver a empezar solo, una y otra vez, sin quedarse clavado en el
último fotograma.

## Notas para el usuario

- La 2.6.0 es una **versión mayor**: el historial de cambios deja de ser HTML y pasa a ser **un único Markdown por versión** (`launcher/News/StepLauncher-2.6.0/StepLauncher-2.6.0.md`). El centro de noticias del launcher lee esas notas sin salir de la app.
- **Cuentas 100 % offline**: adoptan el UUID de estilo vanilla. Si tienes mundos o un `playerdata/<uuid>.dat`, renómbralo al UUID nuevo para que el mundo se cargue.
- **Desofuscación del cliente**: es experimental y solo se activa con el interruptor de Ajustes. El jar original de Mojang no se borra ni se modifica; la copia remapeada vive al lado y solo se genera una vez por versión.
- El **proxy** sigue siendo solo para Minecraft: el resto del launcher va en directo, así que ningún proxy rompe el centro de noticias ni el actualizador.
- Si vienes de la 2.5.1, la configuración, las cuentas y el historial se migran solos.
