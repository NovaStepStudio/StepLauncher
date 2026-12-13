# Bienvenida a StepLauncher

> Qué es StepLauncher, para quién es, cómo se organiza el proyecto y qué podés esperar de esta documentación.

## Qué es StepLauncher

**StepLauncher** es un launcher gratuito, moderno y de código abierto para **Minecraft: Java Edition**, desarrollado por **NovaStepStudio**. Reúne en una sola aplicación de escritorio todo lo necesario para jugar:

- Descarga y ejecución del juego desde fuentes oficiales de Mojang.
- Modo **global**: descargás versiones y las ejecutás directo, como el `.minecraft` de toda la vida.
- Modo **instancias**: perfiles aislados con recursos compartidos (`shared`) y carpeta propia por instancia (`instances/<Nombre>`).
- **Modloaders** (Forge, Fabric, Quilt y NeoForge) y mods desde **Modrinth**.
- **Cuentas con Yggdrasil** público, con skins y capas.
- **Música de fondo**: una pista en bucle mientras navegás el menú, con volumen propio.
- **Personalización** total de la interfaz con vista previa en vivo.

Lo acompañan esta **web pública** (descargas, FAQ, documentación y panel de cuenta; las notas de cada versión viven en los releases de GitHub) y una **API de cuentas y comunidad**. Todo el código es abierto bajo licencia **GPL-3.0**.

## Global e instancias, en dos líneas

StepLauncher **no gira alrededor de instancias**: tiene dos formas de jugar. El modo **global** es el menú principal donde descargás versiones de Minecraft y las ejecutás directo (el equivalente al `.minecraft` clásico). Las **instancias**, en cambio, son perfiles aislados: guardan los recursos compartidos del juego en `shared` (assets, librerías, Java Runtime) y cada una vive en `instances/<Nombre de la Instancia>` (nativos, jar del juego y todo lo que el juego genera). Nada de lo que pasa en una instancia toca al global ni crea archivos fuera de ella. Tenés el detalle en [Global e instancias](./instancias).

> [!DEV]
> Esta documentación vive en `website/web/public/docs/<seccion>/<slug>.md` y se renderiza con Marked en `website/web/src/Docs/`. Para agregar un doc: creá el `.md` en la carpeta de su sección y sumá una línea en `DOCS` dentro de `docs.ts`. Los títulos `##` generan anchors `#` compartibles automáticamente.

## Para quién es

- **Jugadores nuevos:** instalás, creás tu primera instancia y jugás sin pelear con Java ni carpetas.
- **Jugadores con mods:** cada instancia lleva su modloader y sus mods aislados; podés clonar perfiles para probar combinaciones.
- **Servidores y comunidades:** cualquier servidor puede aceptar la identidad Yggdrasil de StepLauncher, o usar su propio servidor Yggdrasil externo.
- **Curiosos del código:** todo es auditable en GitHub, con releases públicas y checksums SHA-256.

## El ecosistema en una mirada

| Pieza | Dónde vive | Qué hace |
|---|---|---|
| App de escritorio | Repo `launcher/` (Go + Wails + Vue) | Jugar, descargar versiones, instancias, Java, mods, música, cuentas |
| Esta web | Repo `website/` (Vue 3 + Vite) | Landing, descargas, FAQ, docs y panel de cuenta |
| API y comunidad | Futuro `api/` + Supabase | Cuentas, perfiles, cosméticos, amigos, notificaciones |
| Releases | GitHub Releases | Estables, betas y alphas con notas y checksums |

No hay dependencias cruzadas raras: la web nunca ejecuta código del launcher y el launcher nunca importa nada de la web. Son subproyectos independientes dentro del mismo monorepo.

## Estado del proyecto

StepLauncher está en **beta, en desarrollo activo**. Eso significa:

- Funciona para jugar todos los días, pero puede tener errores.
- Tus mundos y configuraciones viven en **tu computadora**: hacé copias de seguridad.
- Las descargas oficiales salen solo de **esta web** y del **GitHub oficial**.
- Si algo falla, los errores se explican **en español** y quedan registrados en logs que podés compartir al pedir ayuda.

## Proyecto independiente

StepLauncher **no está afiliado a Mojang Studios ni a Microsoft**. Minecraft es una marca de Mojang Synergies AB / Microsoft. StepLauncher respeta el **EULA** y los términos de uso de Mojang y Microsoft: no vende el juego, no otorga licencias y descarga cada archivo desde su fuente oficial. Tenés el detalle legal en los docs de Mojang, Microsoft y legalidad.

## Cómo leer esta documentación

Los documentos están ordenados para leerse en secuencia, pero cada uno funciona por separado:

1. **Empezar:** bienvenida (este doc), por dentro del launcher, instalación y primeros pasos.
2. **Jugar:** global e instancias, Java, descargas, lanzamiento, modloaders y mods.
3. **Identidad:** cuentas y Yggdrasil.
4. **Extras:** ajustes, personalización y música, web y comunidad.
5. **Contexto:** Minecraft, Mojang/Microsoft y legalidad.
6. **Cuidarse:** solución de problemas y seguridad.
7. **Desarrolladores:** endpoints públicos de Mojang con URLs y ejemplos de código.

Todos los documentos de esta sección son archivos **Markdown** servidos desde `/docs/` y renderizados con **Marked**. Si ves algo desactualizado, avisá en GitHub o Discord.

## Enlaces rápidos

- [Por dentro del launcher](./arquitectura) · [Instalación](./instalacion) · [Primeros pasos](./primeros-pasos) · [Global e instancias](./instancias)
- [Java](./java) · [Descargas](./descargas) · [Lanzamiento](./lanzamiento) · [Modloaders y mods](./modloaders-mods) · [Cuentas y Yggdrasil](./cuentas-yggdrasil)
- [Ajustes](./ajustes) · [Personalización y música](./personalizacion-musica)
- [Minecraft](./minecraft) · [Mojang, Microsoft y legalidad](./mojang-microsoft-legal) · [Solución de problemas](./solucion-problemas)
- [Desarrolladores](./desarrolladores) · [Recetas de código](./mojang-ejemplos)
