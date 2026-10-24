// Renderizador de Markdown del dominio News.
// Convierte el changelog de cada versión (un único Markdown por versión) en el
// HTML que pinta el lector de notas.
//
// Reglas:
// - Todo el texto se escapa antes de construir las etiquetas: el documento
//   viene del repo o del bucket y nunca se interpreta como HTML.
// - El primer encabezado de nivel 1 es el título de la versión y no se pinta:
//   la barra del lector ya lo muestra (así no sale duplicado).
// - Cada encabezado lleva un ancla estable para poder enlazar dentro del
//   documento (índice de contenido, referencias internas).
// - Las tablas no se muestran como tablas: se convierten en una lista
//   clave-valor sin rejilla, porque el changelog se lee en pantalla.

// Opciones del renderizado.
export interface MarkdownOptions {
  // URL del documento: sirve para resolver los enlaces relativos (bucket).
  baseUrl?: string
  // Quita el primer encabezado de nivel 1 (el título lo pinta la barra).
  skipTitle?: boolean
}

// Estado interno del renderizado.
interface RenderState {
  // Anclas ya usadas: se numeran para que no se repitan.
  slugs: Map<string, number>
  // URL base de los enlaces relativos.
  baseUrl: string
  // True cuando el título (primer H1) ya se ha saltado.
  titleSkipped: boolean
  // True si el renderizado debe saltarse el título.
  dropTitle: boolean
}

const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// Escapa el texto plano para que no se interprete como HTML.
function escapeHtml(raw: string): string {
  return raw.replace(/[&<>"']/g, (char) => ESCAPE_MAP[char] ?? char)
}

// Ancla de un encabezado: mismo criterio en el índice y en el render.
export function markdownSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// Resuelve un enlace del documento.
function resolveHref(href: string, state: RenderState): { href: string; anchor: boolean } {
  const trimmed = href.trim()
  if (trimmed === '') {
    return { href: '', anchor: false }
  }
  if (trimmed.startsWith('#')) {
    return { href: trimmed, anchor: true }
  }
  if (/^(?:https?:)?\/\//i.test(trimmed) || /^(?:mailto|tel):/i.test(trimmed)) {
    return { href: trimmed, anchor: false }
  }
  if (state.baseUrl === '') {
    return { href: trimmed, anchor: false }
  }
  try {
    return { href: new URL(trimmed, state.baseUrl).toString(), anchor: false }
  } catch {
    return { href: trimmed, anchor: false }
  }
}

// Elementos en línea: código, imágenes, enlaces, negritas, tachados y cursivas.
// El orden importa: primero el código (su contenido no se toca), después los
// enlaces y, al final, los énfasis.
const INLINE_SOURCE =
  '(`+)([^`]+?)\\1|!\\[([^\\]]*)\\]\\(([^)\\s]+)(?:\\s+"[^"]*")?\\)|\\[([^\\]]*)\\]\\(([^)\\s]+)(?:\\s+"[^"]*")?\\)|\\*\\*([^*]+)\\*\\*|__([^_]+)__|~~([^~]+)~~|(?<![\\w*])\\*([^*\\n]+)\\*(?![\\w*])|(?<![\\w_])_([^_\\n]+)_(?![\\w_])'

// Convierte el texto en línea de un bloque en HTML.
// El patrón se crea en cada llamada: la función es recursiva (el texto de un
// enlace se renderiza otra vez) y un patrón compartido perdería el cursor.
function renderInline(text: string, state: RenderState): string {
  const pattern = new RegExp(INLINE_SOURCE, 'g')
  let out = ''
  let cursor = 0
  let match = pattern.exec(text)
  while (match !== null) {
    out += escapeHtml(text.slice(cursor, match.index))
    cursor = match.index + match[0].length
    if (match[2] !== undefined) {
      out += `<code>${escapeHtml(match[2])}</code>`
    } else if (match[3] !== undefined) {
      const alt = escapeHtml(match[3])
      const src = escapeHtml(match[4] ?? '')
      out += `<img src="${src}" alt="${alt}" loading="lazy">`
    } else if (match[5] !== undefined) {
      const label = renderInline(match[5], state)
      const target = resolveHref(match[6] ?? '', state)
      if (target.anchor) {
        out += `<a data-anchor="${escapeHtml(target.href)}" href="${escapeHtml(target.href)}">${label}</a>`
      } else {
        out += `<a data-ext href="${escapeHtml(target.href)}" rel="noopener">${label}</a>`
      }
    } else if (match[7] !== undefined || match[8] !== undefined) {
      out += `<strong>${escapeHtml(match[7] ?? match[8] ?? '')}</strong>`
    } else if (match[9] !== undefined) {
      out += `<del>${escapeHtml(match[9])}</del>`
    } else if (match[10] !== undefined) {
      out += `<em>${escapeHtml(match[10])}</em>`
    } else if (match[11] !== undefined) {
      out += `<em>${escapeHtml(match[11])}</em>`
    }
    match = pattern.exec(text)
  }
  out += escapeHtml(text.slice(cursor))
  return out
}

// Ancla única de un encabezado.
function uniqueSlug(text: string, state: RenderState): string {
  const base = markdownSlug(text)
  const slug = base === '' ? 'seccion' : base
  const used = state.slugs.get(slug) ?? 0
  state.slugs.set(slug, used + 1)
  return used === 0 ? slug : `${slug}-${used + 1}`
}

// Pinta un encabezado con su ancla.
function renderHeading(level: number, text: string, state: RenderState): string {
  const label = text.trim()
  if (level === 1 && state.dropTitle && !state.titleSkipped) {
    state.titleSkipped = true
    return ''
  }
  const tag = `h${Math.min(6, Math.max(2, level))}`
  const id = uniqueSlug(label, state)
  return `<${tag} id="${id}">${renderInline(label, state)}</${tag}>`
}

// Lee un bloque de código delimitado por ``` o ~~~.
function readFence(lines: string[], start: number): [string, number] {
  const first = lines[start] ?? ''
  const marker = /^\s*(`{3,}|~{3,})/.exec(first)?.[1] ?? '```'
  const body: string[] = []
  let index = start + 1
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim().startsWith(marker)) {
      index++
      break
    }
    body.push(line)
    index++
  }
  const code = body.join('\n')
  return [`<pre><code>${escapeHtml(code)}</code></pre>`, index]
}

// Lee una cita (líneas que empiezan por ">") y la renderiza como bloque.
function readQuote(lines: string[], start: number, state: RenderState): [string, number] {
  const body: string[] = []
  let index = start
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (!/^\s{0,3}>/.test(line)) {
      break
    }
    body.push(line.replace(/^\s{0,3}>\s?/, ''))
    index++
  }
  return [`<blockquote>${renderBlocks(body, state)}</blockquote>`, index]
}

// Una viñeta de lista con su contenido.
interface ListItem {
  lines: string[]
}

// Lee una lista (con viñetas o numerada).
function readList(lines: string[], start: number, state: RenderState): [string, number] {
  const ordered = /^\s*\d+[.)]\s+/.test(lines[start] ?? '')
  const items: ListItem[] = []
  let index = start
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim() === '') {
      const next = lines[index + 1] ?? ''
      if (items.length > 0 && /^\s*(?:[-*+]|\d+[.)])\s+/.test(next)) {
        index++
        continue
      }
      break
    }
    const marker = /^\s*(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line)
    if (marker !== null) {
      items.push({ lines: [marker[1] ?? ''] })
      index++
      continue
    }
    const last = items[items.length - 1]
    if (last === undefined) {
      break
    }
    last.lines.push(line.trim())
    index++
  }
  const tag = ordered ? 'ol' : 'ul'
  const body = items.map((item) => renderListItem(item, state)).join('')
  return [`<${tag}>${body}</${tag}>`, index]
}

// Pinta una viñeta: su texto y, si trae, la lista anidada.
function renderListItem(item: ListItem, state: RenderState): string {
  const text: string[] = []
  const nested: string[] = []
  for (const line of item.lines) {
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      nested.push(line)
      continue
    }
    text.push(line)
  }
  let html = renderInline(text.join(' ').trim(), state)
  if (nested.length > 0) {
    const [block] = readList(nested, 0, state)
    html += block
  }
  return `<li>${html}</li>`
}

// Lee una tabla y la devuelve como lista clave-valor (nunca como tabla).
function readTable(lines: string[], start: number, state: RenderState): [string, number] {
  const rows: string[][] = []
  let index = start
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (!/^\s*\|.*\|\s*$/.test(line)) {
      break
    }
    const cells = line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim())
    if (!/^[\s:|-]+$/.test(line)) {
      rows.push(cells)
    }
    index++
  }
  if (rows.length === 0) {
    return ['', index]
  }
  const body = rows
    .map((cells) => {
      const key = cells[0] ?? ''
      const rest = cells.slice(1).filter((cell) => cell !== '')
      const value = rest.length > 0 ? ` — ${rest.join(' — ')}` : ''
      return `<li><span class="md-row-key">${renderInline(key, state)}</span><span class="md-row-value">${value}</span></li>`
    })
    .join('')
  return [`<ul class="md-rows">${body}</ul>`, index]
}

// Lee un párrafo (líneas seguidas hasta un blanco o un bloque nuevo).
function readParagraph(lines: string[], start: number, state: RenderState): [string, number] {
  const body: string[] = []
  let index = start
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim() === '') {
      break
    }
    if (body.length > 0 && isBlockStart(line)) {
      break
    }
    body.push(line.trim())
    index++
  }
  if (body.length === 0) {
    return ['', start + 1]
  }
  return [`<p>${renderInline(body.join(' '), state)}</p>`, index]
}

// Dice si una línea empieza un bloque (y corta el párrafo anterior).
function isBlockStart(line: string): boolean {
  return (
    /^#{1,6}\s/.test(line) ||
    /^\s{0,3}(?:`{3,}|~{3,})/.test(line) ||
    /^\s{0,3}>/.test(line) ||
    /^\s{0,3}(?:[-*_]\s*){3,}$/.test(line) ||
    /^\s*(?:[-*+]|\d+[.)])\s+/.test(line) ||
    /^\s*\|.*\|\s*$/.test(line)
  )
}

// Convierte los bloques de un documento en HTML.
function renderBlocks(lines: string[], state: RenderState): string {
  const out: string[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (line.trim() === '') {
      index++
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading !== null) {
      const block = renderHeading(heading[1].length, heading[2] ?? '', state)
      if (block !== '') {
        out.push(block)
      }
      index++
      continue
    }
    if (/^\s{0,3}(?:`{3,}|~{3,})/.test(line)) {
      const [block, next] = readFence(lines, index)
      out.push(block)
      index = next
      continue
    }
    if (/^\s{0,3}>/.test(line)) {
      const [block, next] = readQuote(lines, index, state)
      out.push(block)
      index = next
      continue
    }
    if (/^\s{0,3}(?:[-*_]\s*){3,}$/.test(line)) {
      out.push('<hr>')
      index++
      continue
    }
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const [block, next] = readList(lines, index, state)
      out.push(block)
      index = next
      continue
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const [block, next] = readTable(lines, index, state)
      out.push(block)
      index = next
      continue
    }
    const [block, next] = readParagraph(lines, index, state)
    if (block !== '') {
      out.push(block)
    }
    index = next
  }
  return out.join('')
}

// Convierte un Markdown en el HTML del lector.
export function renderMarkdown(markdown: string, options: MarkdownOptions = {}): string {
  const state: RenderState = {
    slugs: new Map(),
    baseUrl: options.baseUrl ?? '',
    titleSkipped: false,
    dropTitle: options.skipTitle ?? true,
  }
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  return renderBlocks(lines, state)
}
