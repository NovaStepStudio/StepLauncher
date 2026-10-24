// Tipos del dominio Crash (diálogo de cierres inesperados).
// El backend manda códigos snake_case (ver internal/Game/Launch/System.go):
// aquí se traducen a español para la pantalla. Identificadores en inglés.
import type { CrashEntry } from '@/Common/NativeWails/Index'

// Explicación de la causa que calcula el backend leyendo el reporte de
// crash (internal/Game/History/CrashAnalysis.go). Es la fuente principal:
// el análisis de este frontend solo sirve de respaldo.
export interface CrashAnalysis {
  // Title es el titular corto ("Un mod no compiló").
  title: string
  // Summary es la frase con el detalle importante.
  summary: string
  // Exception es la clase de la excepción ("java.lang.Error").
  exception?: string
  // Message es el mensaje de la excepción.
  message?: string
  // Culprit es la clase sospechosa (normalmente de un mod).
  culprit?: string
  // Advice son los pasos concretos que puede seguir el usuario.
  advice?: string[]
  // Stack son las primeras líneas del stack trace.
  stack?: string[]
  // Confidence: "alta", "media" o "baja".
  confidence?: string
  // ExitCode es el código con el que murió el juego.
  exitCode?: number
  // Found indica si se encontró una causa concreta.
  found?: boolean
}

// Reporte normalizado de un cierre (del evento game_crashed o del historial).
export interface CrashReport {
  id: string
  // Segundos época (como los guarda el backend).
  timestamp: number
  version: string
  exitCode: number
  // Código snake_case del backend (p. ej. out_of_memory, sigsegv).
  reason: string
  category: string
  // Texto del reporte de crash (vacío si no hay).
  crashLog: string
  // Cola de la salida del juego (vacía si no hay).
  gameOutput: string
  minecraftLogPath: string
  jvmLogPath: string
  // Explicación de la causa que envía el backend (nulo si no la hay).
  analysis: CrashAnalysis | null
}

// Motivo visible de cada código del backend.
const REASON_LABELS: Record<string, string> = {
  normal_exit: 'Salida normal',
  generic_error: 'Error genérico',
  crash: 'El juego se cerró de forma inesperada',
  crash_without_report: 'El juego se cerró sin dejar reporte',
  early_crash_no_modules: 'Fallo al arrancar (sin módulos)',
  early_crash_library_load: 'Fallo al cargar las librerías',
  early_crash_argument_parse: 'Fallo en los argumentos de arranque',
  crash_on_shutdown: 'Fallo al cerrar el juego',
  version_parsing_failed: 'No se pudo leer la versión',
  client_watchdog: 'El juego dejó de responder',
  sigsegv_or_abort: 'Fallo grave nativo',
  sigsegv: 'Fallo de segmento',
  sigterm: 'El proceso fue terminado',
  sigint: 'Arranque interrumpido',
  killed_or_oom: 'Terminado por el sistema (quizá sin memoria)',
  out_of_memory: 'Sin memoria (el juego se quedó sin RAM)',
  heap_oom: 'Sin memoria para el juego (heap lleno)',
  metaspace_oom: 'Sin memoria de clases (Metaspace lleno)',
  gc_overhead_limit: 'Sin memoria (recolector saturado)',
  jvm_fatal_error: 'Fallo grave de Java',
  internal_error: 'Error interno de Java',
  access_violation: 'Violación de acceso (suele ser el driver gráfico)',
  stack_overflow: 'Desbordamiento de pila',
  game_exit_error: 'El juego terminó con error',
  process_exit_error: 'El proceso terminó con error',
  unhandled_exception: 'Excepción no controlada',
  jvm_creation_failed: 'No se pudo arrancar Java (revisa Juego > Java)',
  main_class_not_found: 'Clase principal perdida (instalación rota)',
}

// Categoría visible de cada código del backend.
const CATEGORY_LABELS: Record<string, string> = {
  clean: 'Salida limpia',
  game_crash: 'Fallo del juego',
  early_crash: 'Fallo al arrancar',
  shutdown_crash: 'Fallo al cerrar',
  version_error: 'Error de versión',
  watchdog: 'Sin respuesta',
  oom_or_killed: 'Memoria',
  oom: 'Memoria',
  java_vm_crash: 'Fallo de Java',
  jvm_launch: 'Arranque de Java',
  killed: 'Terminado',
  interrupted: 'Interrumpido',
  game_error: 'Error del juego',
  signal: 'Señal del sistema',
  unknown: 'Desconocido',
}

// Texto de un campo del evento (vacío si no es texto).
function eventText(data: Record<string, unknown>, key: string): string {
  const value = data[key]
  return typeof value === 'string' ? value : ''
}

// Número de un campo del evento (cero si no es número).
function eventNumber(data: Record<string, unknown>, key: string): number {
  const value = data[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

// Motivo visible (los códigos exit_N/signal_N llevan su número).
export function reasonLabel(reason: string, exitCode: number): string {
  const clean = reason.trim()
  if (clean !== '' && REASON_LABELS[clean] !== undefined) {
    return REASON_LABELS[clean]!
  }
  const exitMatch = /^exit_(\d+)$/.exec(clean)
  if (exitMatch !== null) {
    return `Salida con código ${exitMatch[1]}`
  }
  const signalMatch = /^signal_(\d+)$/.exec(clean)
  if (signalMatch !== null) {
    return `Señal del sistema ${signalMatch[1]}`
  }
  if (clean !== '') {
    return clean
  }
  return exitCode !== 0 ? `Salida con código ${exitCode}` : 'Error desconocido'
}

// Categoría visible (código crudo si no hay traducción).
export function categoryLabel(category: string): string {
  const clean = category.trim()
  if (clean === '') {
    return 'Desconocido'
  }
  return CATEGORY_LABELS[clean] ?? clean
}

// Fecha visible de un reporte (vacía si el momento no vale).
export function formatCrashDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return ''
  }
  const date = new Date(timestamp * 1000)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// Normaliza el análisis que envía el backend (nulo si no viene o no vale).
function parseAnalysis(raw: unknown): CrashAnalysis | null {
  if (typeof raw !== 'object' || raw === null) {
    return null
  }
  const data = raw as Record<string, unknown>
  const title = eventText(data, 'title')
  const summary = eventText(data, 'summary')
  if (title === '' && summary === '') {
    return null
  }
  const advice = Array.isArray(data['advice'])
    ? (data['advice'] as unknown[]).filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : []
  const stack = Array.isArray(data['stack'])
    ? (data['stack'] as unknown[]).filter((item): item is string => typeof item === 'string' && item.trim() !== '')
    : []
  return {
    title,
    summary,
    exception: eventText(data, 'exception'),
    message: eventText(data, 'message'),
    culprit: eventText(data, 'culprit'),
    advice,
    stack,
    confidence: eventText(data, 'confidence'),
    exitCode: eventNumber(data, 'exitCode'),
    found: data['found'] === true,
  }
}

// Reporte desde el evento game_crashed del backend.
export function fromBackendEvent(data: Record<string, unknown>): CrashReport {
  const rawStamp = eventText(data, 'timestamp')
  const parsed = rawStamp !== '' ? Date.parse(rawStamp) : Number.NaN
  const id = eventText(data, 'id')
  return {
    id: id !== '' ? id : `crash-${Date.now()}`,
    timestamp: Number.isNaN(parsed) ? Math.floor(Date.now() / 1000) : Math.floor(parsed / 1000),
    version: eventText(data, 'version'),
    exitCode: eventNumber(data, 'exitCode'),
    reason: eventText(data, 'crashReason'),
    category: eventText(data, 'crashCategory'),
    crashLog: eventText(data, 'crashLogText'),
    gameOutput: eventText(data, 'gameOutputText'),
    minecraftLogPath: eventText(data, 'minecraftLogPath'),
    jvmLogPath: eventText(data, 'jvmLogPath'),
    analysis: parseAnalysis(data['crashAnalysis']),
  }
}

// Reporte desde una entrada del historial guardado.
export function fromHistoryEntry(entry: CrashEntry): CrashReport {
  return {
    id: entry.id,
    timestamp: entry.timestamp,
    version: entry.version,
    exitCode: entry.exit_code,
    reason: entry.crash_reason ?? '',
    category: entry.crash_category ?? '',
    crashLog: '',
    gameOutput: '',
    minecraftLogPath: entry.minecraftLogPath ?? '',
    jvmLogPath: entry.jvmLogPath ?? '',
    analysis: parseAnalysis(entry.analysis),
  }
}
