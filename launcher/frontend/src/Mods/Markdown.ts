// Render de Markdown de Modrinth para la ficha de un mod.
// La descripción y los changelogs llegan en Markdown (y a veces con HTML
// suelto), así que se convierten a HTML y se sanean antes de pintarlos con
// `v-html`. Los enlaces relativos se resuelven contra el sitio del proveedor
// para que funcionen dentro del WebView; la apertura externa la decide el
// componente.
import DOMPurify from 'dompurify'
import { marked } from 'marked'

// GFM cubre tablas, tachado y listas de tareas; los saltos simples se respetan
// porque los changelogs suelen venir con líneas sueltas.
marked.setOptions({
  gfm: true,
  breaks: true,
})

// Resuelve un enlace relativo contra el sitio del proveedor. Devuelve vacío
// para anclas internas y para valores que el navegador no puede interpretar.
export function resolveModrinthUrl(href: string): string {
  const value = href.trim()
  if (value === '' || value.startsWith('#')) return ''
  try {
    return new URL(value, 'https://modrinth.com').toString()
  } catch {
    return ''
  }
}

// Completa las URLs relativas y marca las imágenes como diferidas. El hook se
// registra una sola vez al cargar el módulo.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (!(node instanceof Element)) return

  for (const attribute of ['href', 'src']) {
    const value = node.getAttribute(attribute)
    if (value === null || value.trim() === '' || value.startsWith('#')) continue
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) continue
    const resolved = resolveModrinthUrl(value)
    if (resolved !== '') node.setAttribute(attribute, resolved)
  }

  if (node.tagName === 'IMG') {
    node.setAttribute('loading', 'lazy')
    node.setAttribute('decoding', 'async')
  }
})

// Sanea HTML con el perfil de la ficha (sin estilos inline del proyecto).
function sanitizeHtml(raw: string): string {
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    // Los estilos inline de algunos proyectos rompen la ficha del launcher:
    // se dejan fuera y mandan los estilos del componente.
    FORBID_ATTR: ['style'],
    FORBID_TAGS: ['style'],
  })
}

// Convierte Markdown de Modrinth en HTML seguro para `v-html`.
export function renderModrinthMarkdown(source: string): string {
  const text = source.trim()
  if (text === '') return ''
  return sanitizeHtml(marked.parse(text) as string)
}
