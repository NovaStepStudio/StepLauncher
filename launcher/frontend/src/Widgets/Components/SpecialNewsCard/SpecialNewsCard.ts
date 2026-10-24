// Lógica de la tarjeta de noticia especial de Minecraft.
// Muestra la primera noticia del feed oficial de Mojang
// (https://launchercontent.mojang.com/v2/news.json).
// Intenta el backend Go (caché en cache/mojang con caducidad) y, si no hay
// backend, baja el JSON directamente. El .vue solo cablea estos retornos.
import { computed, onMounted, ref } from 'vue'
import { getFeaturedMojangNews, openExternalLink, readMojangImageAsDataUrl } from '@/Common/NativeWails/Index'
import { isNewsVisible } from '@/Widgets/NewsVisibility'
import type { MojangNewsEntry, MojangNewsFeed, SpecialNews, SpecialNewsState } from '@/Widgets/Types'

// URL oficial del feed de noticias.
const MOJANG_NEWS_URL = 'https://launchercontent.mojang.com/v2/news.json'
// Base para las imágenes relativas ("/v2/images/...").
const MOJANG_BASE_URL = 'https://launchercontent.mojang.com'

// Resuelve la imagen del feed a URL absoluta.
function resolveImageUrl(raw: string | undefined): string {
  if (raw === undefined || raw.trim() === '') {
    return ''
  }
  const trimmed = raw.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  if (trimmed.startsWith('/')) {
    return `${MOJANG_BASE_URL}${trimmed}`
  }
  return trimmed
}

// Normaliza una entrada del feed a lo que pinta la tarjeta.
function normalizeEntry(entry: MojangNewsEntry): SpecialNews {
  const remote = resolveImageUrl(entry.newsPageImage?.url ?? entry.playPageImage?.url ?? '')
  return {
    title: entry.title,
    text: entry.text,
    category: entry.category,
    tag: entry.tag,
    date: entry.date,
    imageUrl: remote,
    readMoreLink: entry.readMoreLink,
  }
}

// Crea el estado de la tarjeta de noticia especial.
export function useSpecialNewsCard() {
  // Noticia visible (nulo mientras carga o si falla).
  const news = ref<SpecialNews | null>(null)
  // Estado de la tarjeta.
  const state = ref<SpecialNewsState>('loading')
  // Mensaje de error visible (solo en estado error).
  const errorMessage = ref<string>('')
  // Si vino de la caché del backend.
  const fromCache = ref<boolean>(false)
  // Caducidad informativa del backend (vacío en fetch directo).
  const expiresAt = ref<string>('')

  // Fecha visible (formato español, con repliegue al texto original).
  const displayDate = computed<string>(() => {
    if (news.value === null || news.value.date.trim() === '') {
      return ''
    }
    const parsed = new Date(`${news.value.date}T00:00:00`)
    if (Number.isNaN(parsed.getTime())) {
      return news.value.date
    }
    return parsed.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  })

  // Carga la primera noticia (force = refresco: salta la caché).
  // Con las noticias desactivadas no se pide nada: ni backend ni red.
  async function load(force = false): Promise<void> {
    if (!isNewsVisible()) {
      news.value = null
      state.value = 'empty'
      return
    }
    if (news.value === null) {
      state.value = 'loading'
    }
    errorMessage.value = ''
    // 1. Backend Go (caché con caducidad en cache/mojang).
    try {
      const featured = await getFeaturedMojangNews(force)
      if (featured !== null) {
        const normalized = normalizeEntry(featured.entry)
        // La imagen local del backend manda sobre la remota (va por Wails).
        const localRel = featured.entry.localNewsImage ?? featured.entry.localPlayImage ?? ''
        if (localRel !== '') {
          const dataUrl = await readMojangImageAsDataUrl(localRel)
          if (dataUrl !== null) {
            normalized.imageUrl = dataUrl
          }
        }
        news.value = normalized
        fromCache.value = featured.fromCache
        expiresAt.value = featured.expiresAt
        state.value = 'ready'
        return
      }
    } catch {
      // Sin backend: se sigue al fetch directo.
    }
    // 2. Fetch directo al feed oficial.
    try {
      const response = await fetch(MOJANG_NEWS_URL, { cache: force ? 'reload' : 'default' })
      if (!response.ok) {
        throw new Error(`respuesta ${response.status}`)
      }
      const feed = (await response.json()) as MojangNewsFeed
      const first = feed.entries?.[0]
      if (first === undefined) {
        news.value = null
        state.value = 'empty'
        return
      }
      news.value = normalizeEntry(first)
      fromCache.value = false
      expiresAt.value = ''
      state.value = 'ready'
    } catch (error) {
      if (news.value !== null) {
        // Se conserva la noticia anterior si ya había una.
        return
      }
      state.value = 'error'
      errorMessage.value =
        error instanceof Error
          ? `No se pudo cargar la noticia: ${error.message}`
          : 'No se pudo cargar la noticia.'
    }
  }

  // Fuerza la recarga (salta la caché del backend y del navegador).
  async function refresh(): Promise<void> {
    await load(true)
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load(false)
  }

  // Abre el enlace en el navegador del usuario (nunca dentro de Wails).
  function openLink(url: string): void {
    void openExternalLink(url)
  }

  onMounted(() => {
    void load(false)
  })

  return {
    news,
    state,
    errorMessage,
    fromCache,
    expiresAt,
    displayDate,
    load,
    openLink,
    refresh,
    retry,
  }
}
