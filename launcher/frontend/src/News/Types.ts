// Tipos del dominio News (panel completo de noticias, no widget).
// Identificadores en inglés; textos visibles en español (van en el composable).
// El feed espejo de Mojang (MojangNewsEntry…) vive en Widgets/Types y se
// importa desde allí: el panel normaliza a NewsCardItem.

// Orden del panel (como la página oficial: recientes, A–Z, Z–A).
export type NewsSort = 'recent' | 'az' | 'za'

// Fuente del panel (noticias, parches de Java o versiones del launcher).
export type NewsFeedId = 'news' | 'patch' | 'releases'

// Noticia normalizada para el panel (lo que pintan héroe y tarjetas).
// Cada slot usa su arte: banner (apaisado de newsPageImage) para el héroe y
// card (arte de playPageImage) para la rejilla y las secundarias.
// Las versiones del launcher (kind release) no traen imagen: van en lista.
export interface NewsCardItem {
  // Clase de tarjeta (artículo con imagen o versión en lista).
  kind: 'article' | 'release'
  // Identificador estable (id del feed o título + fecha).
  id: string
  // Titular.
  title: string
  // Resumen corto.
  text: string
  // Edición (p. ej. "Minecraft: Java Edition").
  category: string
  // Antetítulo visible (edición en noticias, versión en parches).
  badge: string
  // Fecha tal como viene en el feed (día en noticias, ISO con hora en parches).
  date: string
  // Arte apaisado para el héroe (local vía backend o remoto de Mojang).
  bannerUrl: string
  // Arte de tarjeta para rejilla y secundarias (local o remoto).
  cardUrl: string
  // Enlace "Leer más" (minecraft.net; vacío en parches: aún sin artículo).
  readMoreLink: string
  // Juegos de la noticia (newsType sin el relleno; vacío en parches).
  games: string[]
  // Tipo de parche (snapshot, release…; ausente en noticias).
  patchType?: string
  // Ruta del changelog de la versión (javaPatchNotes/xxx.json; solo parches).
  contentPath?: string
  // Versión del launcher (solo kind release).
  version?: string
  // URL del changelog de la versión (solo kind release). Siempre Markdown:
  // "local-news://…" para la copia local o una URL del bucket.
  changelogUrl?: string
}
