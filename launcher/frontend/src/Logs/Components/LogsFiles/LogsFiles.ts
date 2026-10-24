// Lógica de la lista de registros guardados (del juego o del launcher).
// Cada fila enseña el nombre del fichero y sus datos (versión, instancia,
// tamaño y fecha). Al pulsarla se abre su contenido en el visor.
import type { SavedLog } from '@/Logs/Types'

// Propiedades de la lista de registros.
export interface LogsFilesProps {
  // Registros guardados.
  files: SavedLog[]
  // Clave del registro seleccionado (la que está en pantalla).
  activeId: string
  // El registro se está escribiendo ahora mismo (se marca en la lista).
  showCurrent?: boolean
  // Texto que se ve cuando no hay registros guardados.
  emptyText?: string
}

// Datos de un registro para la lista (versión, instancia, tamaño y fecha).
export function fileMeta(file: SavedLog): string {
  const parts: string[] = []
  if (file.version !== '') {
    parts.push(file.version)
  }
  if (file.instance !== '') {
    parts.push(file.instance)
  }
  parts.push(file.time)
  return parts.join(' · ')
}

// Crea el comportamiento de la lista de registros.
export function useLogsFiles(emit: { select: (id: string) => void }): {
  fileMeta: (file: SavedLog) => string
  select: (id: string) => void
} {
  // Abre el registro elegido.
  function select(id: string): void {
    emit.select(id)
  }

  return { fileMeta, select }
}
