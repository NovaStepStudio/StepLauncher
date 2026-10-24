// Tipos del dominio Screenshots (visor de capturas del juego, no widget).
// Identificadores en inglés; textos visibles en español (van en el composable).
// El modelo crudo del backend (BackendScreenshotInfo) vive en NativeWails: el
// panel lo normaliza a ScreenshotItem.

// Orden del panel (recientes, antiguas o por nombre).
export type ScreenshotsSort = 'recent' | 'oldest' | 'name'

// Estado del panel.
export type ScreenshotsState = 'loading' | 'ready' | 'empty' | 'error'

// Captura normalizada para el panel (lo que pintan la rejilla y el visor).
export interface ScreenshotItem {
  // Identificador estable (ruta relativa del backend, única).
  id: string
  // Nombre del archivo (p. ej. "2026-01-01_10.00.00.png").
  name: string
  // Ruta relativa al launcher tal como la sirve el backend.
  path: string
  // Tamaño en bytes.
  size: number
  // Fecha de modificación ("YYYY-MM-DD HH:mm:ss", puede venir vacía).
  time: string
}
