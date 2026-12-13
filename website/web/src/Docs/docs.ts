// Manifiesto de la documentación: cada entrada apunta a un Markdown
// servido desde /docs/<seccion>/<slug>.md (web/public/docs) y renderizado
// con Marked. El slug define la URL (/docs/:slug).
//
// Para agregar un documento nuevo (escalable a futuro):
// 1. Crear `web/public/docs/<seccion>/<slug>.md` (una carpeta por sección,
//    igual al id de DOC_CATEGORIAS, para que no se vuelva un enredo).
// 2. Agregar una línea en DOCS con su slug, título, descripción,
//    categoría y archivo. Nada más: el sidebar, el SEO, el sitemap y
//    la navegación anterior/siguiente se generan solos desde acá.
// 3. Si es una sección nueva, sumarla a DOC_CATEGORIAS y al sitemap.

export interface DocCategoria {
    id: string;
    titulo: string;
    descripcion: string;
}

export interface DocMeta {
    slug: string;
    titulo: string;
    descripcion: string;
    categoria: string;
    archivo: string;
}

export const DOC_CATEGORIAS: DocCategoria[] = [
    { id: 'empezar', titulo: 'Empezar', descripcion: 'De cero a jugar tu primer mundo.' },
    { id: 'jugar', titulo: 'Jugar', descripcion: 'Global, instancias, descargas, lanzamiento, Java y mods.' },
    { id: 'identidad', titulo: 'Identidad y cuentas', descripcion: 'Yggdrasil, offline y online.' },
    { id: 'extras', titulo: 'Extras y comunidad', descripcion: 'Ajustes, música, personalización y la web.' },
    { id: 'contexto', titulo: 'Minecraft y legalidad', descripcion: 'El juego, Mojang y Microsoft.' },
    { id: 'cuidarse', titulo: 'Ayuda y seguridad', descripcion: 'Errores, logs y privacidad.' },
    { id: 'dev', titulo: 'Desarrolladores', descripcion: 'Endpoints públicos de Mojang con ejemplos.' },
];

export const DOCS: DocMeta[] = [
    { slug: 'bienvenida', titulo: 'Bienvenida', descripcion: 'Qué es StepLauncher y cómo leer estas docs.', categoria: 'empezar', archivo: 'empezar/bienvenida.md' },
    { slug: 'arquitectura', titulo: 'Por dentro del launcher', descripcion: 'Go + Wails + Vue, motor, servicios y config única.', categoria: 'empezar', archivo: 'empezar/arquitectura.md' },
    { slug: 'instalacion', titulo: 'Instalación', descripcion: 'Descarga oficial, verificación y setup por sistema.', categoria: 'empezar', archivo: 'empezar/instalacion.md' },
    { slug: 'primeros-pasos', titulo: 'Primeros pasos', descripcion: 'Modo global, instancias y tu primer lanzamiento.', categoria: 'empezar', archivo: 'empezar/primeros-pasos.md' },
    { slug: 'movil-vs-escritorio', titulo: 'Móvil vs. escritorio', descripcion: 'StepRuntime, Java móvil, interfaz adaptada y updates manuales.', categoria: 'empezar', archivo: 'empezar/movil-vs-escritorio.md' },
    { slug: 'instancias', titulo: 'Global e instancias', descripcion: 'Modo global, shared, carpetas y respaldos.', categoria: 'jugar', archivo: 'jugar/instancias.md' },
    { slug: 'java', titulo: 'Java', descripcion: 'Qué Java pide cada Minecraft y cómo configurarlo.', categoria: 'jugar', archivo: 'jugar/java.md' },
    { slug: 'descargas', titulo: 'Descargas', descripcion: 'Hilos, pausa real, reanudación y verificación SHA1.', categoria: 'jugar', archivo: 'jugar/descargas.md' },
    { slug: 'lanzamiento', titulo: 'Lanzamiento', descripcion: 'De Jugar a tu mundo: logs, crash e historial.', categoria: 'jugar', archivo: 'jugar/lanzamiento.md' },
    { slug: 'modloaders-mods', titulo: 'Modloaders y mods', descripcion: 'Forge, Fabric, Quilt, NeoForge y Modrinth.', categoria: 'jugar', archivo: 'jugar/modloaders-mods.md' },
    { slug: 'cuentas-yggdrasil', titulo: 'Cuentas y Yggdrasil', descripcion: 'Offline, online, texturas y servidores externos.', categoria: 'identidad', archivo: 'identidad/cuentas-yggdrasil.md' },
    { slug: 'ajustes', titulo: 'Ajustes', descripcion: 'Las secciones sin perderse, Java y actualizaciones manuales.', categoria: 'extras', archivo: 'extras/ajustes.md' },
    { slug: 'personalizacion-musica', titulo: 'Personalización y música', descripcion: 'Temas, fondos, zoom y música de fondo en bucle.', categoria: 'extras', archivo: 'extras/personalizacion-musica.md' },
    { slug: 'web-comunidad', titulo: 'Web y comunidad', descripcion: 'Panel, skins 3D, amigos y secciones del sitio.', categoria: 'extras', archivo: 'extras/web-comunidad.md' },
    { slug: 'minecraft', titulo: 'Minecraft: Java Edition', descripcion: 'Versiones, mundos, servidores y glosario.', categoria: 'contexto', archivo: 'contexto/minecraft.md' },
    { slug: 'mojang-microsoft-legal', titulo: 'Mojang, Microsoft y legalidad', descripcion: 'EULA, licencias y lugar de StepLauncher.', categoria: 'contexto', archivo: 'contexto/mojang-microsoft-legal.md' },
    { slug: 'solucion-problemas', titulo: 'Solución de problemas', descripcion: 'Logs, crashes y errores comunes.', categoria: 'cuidarse', archivo: 'cuidarse/solucion-problemas.md' },
    { slug: 'seguridad', titulo: 'Seguridad y privacidad', descripcion: 'Código abierto, datos y consejos.', categoria: 'cuidarse', archivo: 'cuidarse/seguridad.md' },
    { slug: 'desarrolladores', titulo: 'Desarrolladores', descripcion: 'API pública de Mojang: dominios, reglas y mapa.', categoria: 'dev', archivo: 'desarrolladores/desarrolladores.md' },
    { slug: 'mojang-launchercontent', titulo: 'Launcher Content', descripcion: 'Noticias, patch notes y FAQ en JSON público.', categoria: 'dev', archivo: 'desarrolladores/mojang-launchercontent.md' },
    { slug: 'mojang-manifiestos', titulo: 'Manifiestos y binarios', descripcion: 'Versiones, client.jar y server.jar con SHA1.', categoria: 'dev', archivo: 'desarrolladores/mojang-manifiestos.md' },
    { slug: 'mojang-assets', titulo: 'Assets y librerías', descripcion: 'Resources por hash y repo Maven.', categoria: 'dev', archivo: 'desarrolladores/mojang-assets.md' },
    { slug: 'mojang-redstone', titulo: 'Redstone y Discovery', descripcion: 'Launcher unificado y servicios Bedrock.', categoria: 'dev', archivo: 'desarrolladores/mojang-redstone.md' },
    { slug: 'mojang-ejemplos', titulo: 'Recetas de código', descripcion: 'Última release, descargas verificadas y más.', categoria: 'dev', archivo: 'desarrolladores/mojang-ejemplos.md' },
];

export function docPorSlug(slug: string): DocMeta {
    return DOCS.find((d) => d.slug === slug) ?? DOCS[0]!;
}

export function indiceDeDoc(slug: string): number {
    const i = DOCS.findIndex((d) => d.slug === slug);
    return i < 0 ? 0 : i;
}
