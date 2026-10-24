// Tipos del dominio Downloads (catálogo oficial, descarga real con
// respaldo simulado).
// Espejan lo que retorna el downloader de Go (internal/Game/Downloads):
// VersionInfo {id, type, url, time}, DownloadInfo {id, version, state},
// DownloadProgress {percent, mbDownloaded, mbTotal, speedMbps, state,
// currentSection, sectionsCompleted, sectionsTotal, filesDownloaded,
// filesTotal, filesExisting, currentFile, sections[], activeFiles[],
// queuedCount, log[]} y estados pending/downloading/paused/cancelled/
// completed/error/verifying/redownloading. Las versiones ya son oficiales
// (módulo Versions); la descarga usa el backend Go (cola global, ver-) y,
// sin backend (navegador), cae a la simulación local con la misma forma.
// El paso extra del modloader (instalar tras la versión base) viaja en
// loaderInstall y se sigue por eventos modloader_* del backend.
// Identificadores en inglés; textos visibles en español (van en el composable).

// Estado de una descarga (igual que DownloadState en Go).
export type MockDownloadState =
  | 'pending'
  | 'downloading'
  | 'paused'
  | 'cancelled'
  | 'completed'
  | 'error'
  | 'verifying'
  | 'redownloading'

// Versión de Minecraft (igual que VersionInfo en Go).
export interface DownloadVersion {
  // Identificador (p. ej. "1.21.4").
  id: string
  // Tipo del manifiesto: release, snapshot, old_beta u old_alpha.
  type: string
  // URL del manifiesto de la versión.
  url: string
  // Fecha de publicación.
  time: string
  // Ya descargada (igual que InstalledVersion en Go).
  installed: boolean
}

// Progreso de una sección (igual que SectionProgress en Go).
export interface MockSectionProgress {
  // Clave de la sección: client, libraries, natives, assets o java.
  name: string
  // Archivos hechos y totales.
  doneFiles: number
  totalFiles: number
  // Megas bajados y totales.
  mbDownloaded: number
  mbTotal: number
}

// Archivo activo (igual que FileProgress en Go).
export interface MockFileProgress {
  // Nombre del archivo.
  name: string
  // Sección a la que pertenece.
  section: string
  // Porcentaje 0..100.
  percent: number
}

// Modloader elegible (igual que los proveedores de Go: Forge, Fabric,
// NeoForge, Quilt y LegacyFabric, más Vainilla sin modloader).
export interface ModLoaderOption {
  // Clave: vanilla, forge, fabric, neoforge, quilt o legacyfabric.
  id: string
  // Nombre visible.
  label: string
  // Icono del launcher (assets/icons).
  icon: string
}

// Compatibilidad de un modloader con un Minecraft: comprobando, con
// versiones, sin ninguna o sin dato (falla la red).
export type LoaderAvailability = 'checking' | 'ok' | 'empty' | 'unknown'

// Vista del panel: explorador, configurar versión o descarga dedicada.
export type DownloadsView = 'browser' | 'setup' | 'download'

// Instalación de modloader en curso (paso extra tras la versión base).
// El backend la corre en segundo plano y avisa con eventos modloader_*
// filtrados por sessionId (ver internal/Game/Modloader/Events.go).
export interface MockLoaderInstall {
  // Sesión del instalador (para filtrar sus eventos).
  sessionId: string
  // Clave del loader (forge, fabric…) y etiqueta visible.
  loaderId: string
  loaderLabel: string
  // Versión del loader ya resuelta.
  loaderVersion: string
  // Estado cuidado para la UI (nunca líneas crudas del instalador).
  message: string
  // Salida cruda del instalador (solo registro técnico, con tope).
  log: string[]
  // Archivos hechos y totales del paso actual.
  progress: number
  total: number
  // Terminó bien o con error (y su motivo).
  done: boolean
  error: string
}

// Estado del botón Jugar (lanza la versión instalada).
export type PlayState = 'idle' | 'launching' | 'launched' | 'no-account'

// Descarga simulada (igual que DownloadProgress en Go).
export interface MockDownload {
  // Identificador de la descarga.
  id: string
  // Versión que se baja.
  version: string
  // Modloader elegido (etiqueta visible, p. ej. "Forge 47.2.0").
  loader: string
  // Pasos de la simulación (ritmo de cada descarga en la cola).
  ticks: number
  // Estado actual.
  state: MockDownloadState
  // Porcentaje 0..100.
  percent: number
  // Megas bajados y totales.
  mbDownloaded: number
  mbTotal: number
  // Velocidad en Mbps.
  speedMbps: number
  // Sección en curso (clave).
  currentSection: string
  // Secciones terminadas y totales.
  sectionsCompleted: string[]
  sectionsTotal: number
  // Archivos bajados, totales y ya existentes.
  filesDownloaded: number
  filesTotal: number
  filesExisting: number
  // Archivo en curso.
  currentFile: string
  // Cola pendiente.
  queuedCount: number
  // Progreso por sección.
  sections: MockSectionProgress[]
  // Archivos bajándose ahora.
  activeFiles: MockFileProgress[]
  // Cola de mensajes (igual que log[] en Go).
  log: string[]
  // Id real del backend (nulo en la simulación sin backend).
  backendId: string | null
  // Instancia destino (vacío = descarga global al juego; con nombre = la
  // versión se añade a esa instancia con sus recursos compartidos).
  instanceName: string
  // Instalación del modloader en curso (nulo si no hay o es vanilla).
  loaderInstall: MockLoaderInstall | null
  // El paso del modloader está por arrancar (entre la base lista y la
  // sesión del instalador): la UI ya enseña fase modloader, sin pasar por
  // la pantalla de finalizado.
  loaderPending: boolean
  // Motivo de error del backend (vacío si no hay).
  errorMessage: string
  // Segundos acumulados de descarga (base de la duración visible).
  elapsedSeconds: number
  // Progreso de la verificación de integridad (0..100, simulación).
  verifyPercent: number
  // Archivo verificándose ahora.
  verifyCurrent: string
  // Archivos ya verificados.
  verifiedFiles: number
  // Archivos que no se pudieron descargar.
  failedFiles: number
}
