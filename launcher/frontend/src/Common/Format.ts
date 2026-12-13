// Formatos transversales (sin vista, sin reactive): lo que se pinta igual
// en varios dominios (bytes) vive aquí para no duplicarlo por dominio.
// Identificadores en inglés; textos visibles en español.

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
