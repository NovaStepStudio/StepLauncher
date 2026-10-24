// Formatos compartidos del dominio Instancias (sin vista, sin red).
// El nombre de la carpeta es la clave técnica y no se cambia; el título es
// lo que ve el usuario. Estas funciones traducen los datos del backend
// (segundos jugados, fechas RFC3339, bytes) al texto que pintan las
// tarjetas, el héroe y las pestañas del detalle.
// Identificadores en inglés; textos visibles en español.

// Segundos jugados → texto corto (2 h 15 min, 3 d, 45 s…).
export function formatPlayTime(total: number): string {
  if (!Number.isFinite(total) || total <= 0) {
    return 'Sin jugar aún'
  }
  const seconds = Math.floor(total)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) {
    return hours > 0 ? `${days} d ${hours} h` : `${days} d`
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`
  }
  if (minutes > 0) {
    return `${minutes} min`
  }
  return `${seconds} s`
}

// Fecha RFC3339 del backend → día y hora local (vacío si no la hay).
export function formatBackendDate(raw: string): string {
  const clean = raw.trim()
  if (clean === '') {
    return ''
  }
  const date = new Date(clean)
  if (Number.isNaN(date.getTime())) {
    return clean
  }
  return date.toLocaleString('es', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Fecha RFC3339 del backend → "hoy", "ayer", "hace 3 días" o la fecha corta
// (más de una semana vista se deja la fecha y hora: ya no aporta "hace").
export function formatRelativeDate(raw: string): string {
  const clean = raw.trim()
  if (clean === '') {
    return ''
  }
  const date = new Date(clean)
  if (Number.isNaN(date.getTime())) {
    return formatBackendDate(clean)
  }
  const now = new Date()
  const days = Math.floor((now.getTime() - date.getTime()) / 86400000)
  if (days <= 0) {
    return 'Hoy'
  }
  if (days === 1) {
    return 'Ayer'
  }
  if (days < 7) {
    return `Hace ${days} días`
  }
  if (days < 30) {
    const weeks = Math.floor(days / 7)
    return weeks === 1 ? 'Hace 1 semana' : `Hace ${weeks} semanas`
  }
  return date.toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Bytes → tamaño legible con coma española (1,4 GB).
export function formatBytesMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—'
  }
  const mb = bytes / 1024 / 1024
  if (mb < 1024) {
    return `${mb.toFixed(1).replace('.', ',')} MB`
  }
  return `${(mb / 1024).toFixed(2).replace('.', ',')} GB`
}