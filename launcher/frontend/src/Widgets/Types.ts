// Tipos del dominio Widgets.
// Identificadores en inglés; textos visibles en español (van en el composable).
// Espejan el feed de Mojang (launchercontent.mojang.com/v2/news.json) y las
// cargas con caducidad que sirve el backend Go (internal/System/News).

// Imagen del feed (URL relativa "/v2/images/...").
export interface MojangImage {
  title: string
  url: string
  dimensions?: { width: number; height: number }
}

// Noticia del feed oficial (primera entrada = noticia especial del widget).
export interface MojangNewsEntry {
  title: string
  tag: string
  category: string
  date: string
  text: string
  playPageImage?: MojangImage
  newsPageImage?: MojangImage
  readMoreLink: string
  cardBorder: boolean
  articleBody: string
  newsType: string[]
  id: string
  needsTranslation: boolean
  // Rutas locales relativas al WorkDir ("cache/mojang/images/...").
  localPlayImage?: string
  localNewsImage?: string
}

// Feed completo tal como lo sirve Mojang.
export interface MojangNewsFeed {
  version: number
  entries: MojangNewsEntry[]
}

// Noticia normalizada para la tarjeta (lo que pinta el widget).
export interface SpecialNews {
  // Título de la noticia.
  title: string
  // Resumen corto.
  text: string
  // Categoría (p. ej. "Minecraft: Java Edition").
  category: string
  // Etiqueta del feed (News/news).
  tag: string
  // Fecha tal como viene en el feed (YYYY-MM-DD).
  date: string
  // Imagen resuelta (local vía backend o remota de Mojang).
  imageUrl: string
  // Enlace "Leer más" (minecraft.net).
  readMoreLink: string
}

// Estado de la tarjeta de noticia especial.
export type SpecialNewsState = 'loading' | 'ready' | 'empty' | 'error'

// Nota de parche de Java Edition (feed javaPatchNotes.json).
export interface JavaPatchEntry {
  title: string
  version: string
  // Tipo de parche (snapshot, release…).
  type: string
  image?: MojangImage
  contentPath: string
  id: string
  // Fecha ISO con hora (permite el "hace X horas").
  date: string
  shortText: string
  // Ruta local relativa al WorkDir ("cache/mojang/images/...").
  localImage?: string
}

// Feed completo de parches tal como lo sirve Mojang.
export interface JavaPatchFeed {
  version: number
  entries: JavaPatchEntry[]
}
