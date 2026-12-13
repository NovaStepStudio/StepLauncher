// Tipos del dominio Logs (panel maestro de registros: juego y launcher).
// Identificadores en inglés; textos visibles en español (van en la plantilla).
// Los modelos crudos del backend (GameResp, GameLogFile) viven en
// NativeWails: aquí quedan ya normalizados para la lista y el contenido.

// Pestaña del panel: los procesos en marcha, el juego o el launcher (nunca
// mezclados).
export type LogsTab = 'processes' | 'game' | 'launcher' | 'stepruntime'

// Nivel de una línea del log (de qué stream salió).
export type GameLogLevel = 'launcher' | 'game' | 'stdout' | 'stderr'

// Severidad de una línea para colorear el visor ('' = salida normal, sin
// color: solo se destacan avisos, errores y el ruido de depuración).
export type GameLogSeverity = '' | 'warn' | 'error' | 'debug'

// Estado del panel.
export type LogsState = 'loading' | 'ready' | 'error'

// Partida en marcha (la que tiene el log en vivo).
export interface LiveGame {
  // Id de la partida en el motor.
  id: string
  // Versión de Minecraft que se está jugando.
  version: string
  // Instancia a la que pertenece (vacío = juego global).
  instance: string
  // PID del proceso del juego.
  pid: number
  // Estado del motor (arrancando, en marcha…).
  status: string
  // Hora de arranque (texto corto, vacío si no se sabe).
  startTime: string
}

// Registro guardado en disco (del juego o del launcher).
export interface SavedLog {
  // Clave única del registro (nombre + instancia).
  id: string
  // Nombre del archivo.
  name: string
  // Instancia a la que pertenece (vacío = juego global o launcher).
  instance: string
  // Versión de Minecraft de la partida (vacío en los registros del launcher).
  version: string
  // Tamaño en bytes.
  size: number
  // Fecha de modificación (epoch en segundos).
  modified: number
  // Fecha ya formateada para pantalla.
  time: string
  // Es el registro que se está escribiendo ahora mismo.
  current: boolean
}

// Línea del log con su nivel (sirve para ocultar las del launcher) y su
// severidad (sirve para colorear el visor).
export interface LogLine {
  // Nivel de la línea (vacío = no se reconoce).
  level: GameLogLevel | ''
  // Severidad detectada en el texto (vacío = salida normal).
  severity: GameLogSeverity
  // Texto de la línea tal cual sale en el archivo.
  text: string
}
