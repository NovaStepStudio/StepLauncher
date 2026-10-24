// Formatos compartidos del dominio Logs (fechas y tamaños de los registros).
// Identificadores en inglés; textos visibles en español.

// Fecha visible de un registro ("19/10/2026 · 15:04").
export function formatLogDate(modified: number): string {
  if (!Number.isFinite(modified) || modified <= 0) {
    return 'Sin fecha'
  }
  const date = new Date(modified * 1000)
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${day}/${month}/${date.getFullYear()} · ${hours}:${minutes}`
}

// Tamaño visible de un registro (KB o MB con coma española).
export function formatLogSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—'
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}
