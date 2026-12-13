// Lógica del panel maestro de registros (dominio Logs).
// El panel tiene tres pestañas que nunca se mezclan:
//   - PROCESOS: los Minecraft en marcha, con su PID y su log en vivo (el
//     que escribe el proceso, leído del registro en disco).
//   - LOGS DEL JUEGO: el historial de los registros de las partidas.
//   - LOGS DEL LAUNCHER: los registros del propio launcher (uno por día).
// A la izquierda va la lista (procesos o registros guardados) y a la
// derecha el contenido del log (monoespaciado, plano, con scroll propio).
// Los textos van en la plantilla.
import { computed, onUnmounted, ref } from 'vue'
import { useEscape } from '@/Common/Composables/Escape'
import { confirmAction, notify } from '@/Common/Components/Ui/Index'
import {
  currentLauncherLog,
  defaultGameLogsSettings,
  deleteAllLogs,
  getGameLogsSettings,
  listGameLogs,
  listGames,
  listLauncherLogs,
  onBackendEvent,
  openLogFile,
  openLogFolder,
  readGameLog,
  readLauncherLog,
  readStepRuntimeLog,
  listStepRuntimeLogs,
  readLiveGameLogChunk,
  stopGame,
  type BackendDownloadEvent,
  type GameLogFile,
  type GameLogsSettings,
  type GameResp,
} from '@/Common/NativeWails/Index'
import type { GameLogLevel, GameLogSeverity, LiveGame, LogLine, LogsState, LogsTab, SavedLog } from './Types'
import { isAndroid } from '@/Common/Composables/Platform'
import { formatLogDate, formatLogSize } from './Format'
import { logsAutoScroll, logsShowLauncherLines, logsTab, logsTarget } from './Store'

// Prefijo de la selección de una partida en vivo.
const LIVE_PREFIX = 'live:'

// Prefijo de la selección de un registro guardado del juego.
const GAME_PREFIX = 'game:'

// Prefijo de la selección de un registro guardado del launcher.
const LAUNCHER_PREFIX = 'launcher:'

// Prefijo de la selección de un registro de StepRuntime.
const STEPRUNTIME_PREFIX = 'stepruntime:'

// Estados del motor que cuentan como partida en marcha.
const ALIVE_STATUSES: string[] = ['starting', 'running']

// Cada cuánto se relee el registro del proceso del juego (ms).
const LIVE_POLL_MS = 1200

// Formato de las líneas del disco: "[15:04:05.000] [GAME] mensaje".
const SAVED_LINE = /^\[[^\]]*\]\s*\[([A-Za-z]+)\]/

// Palabras de severidad dentro del texto (Log4j y variantes de modloaders:
// "…/ERROR]:", "[WARN]", "SEVERE"…). Se buscan con borde de palabra para no
// mezclar "warning" dentro de otra palabra.
const SEVERITY_ERROR = /\b(?:ERROR|SEVERE|FATAL)\b/
const SEVERITY_WARN = /\b(?:WARN(?:ING)?)\b/
const SEVERITY_DEBUG = /\b(?:DEBUG|TRACE|VERBOSE)\b/

// Texto de un dato del evento (vacío si no es texto).
function readText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// Nivel de una línea (vacío si no se reconoce).
function parseLevel(value: string): GameLogLevel | '' {
  switch (value.trim().toLowerCase()) {
    case 'launcher':
      return 'launcher'
    case 'game':
      return 'game'
    case 'stdout':
      return 'stdout'
    case 'stderr':
      return 'stderr'
    default:
      return ''
  }
}

// Severidad de una línea (para colorear el visor). La salida de error del
// proceso es directamente error; el resto se decide por lo que dice la línea.
function lineSeverity(level: GameLogLevel | '', text: string): GameLogSeverity {
  if (level === 'stderr') {
    return 'error'
  }
  if (SEVERITY_ERROR.test(text)) {
    return 'error'
  }
  if (SEVERITY_WARN.test(text)) {
    return 'warn'
  }
  if (SEVERITY_DEBUG.test(text)) {
    return 'debug'
  }
  return ''
}

// Saca el nivel de una línea guardada (vacío si no viene con nivel).
function parseSavedLine(line: string): LogLine {
  const match = SAVED_LINE.exec(line)
  if (match === null) {
    return { level: '', severity: lineSeverity('', line), text: line }
  }
  const level = parseLevel(match[1])
  return { level, severity: lineSeverity(level, line), text: line }
}

// Parte un texto en líneas de log (sin la línea vacía del final).
function splitLines(text: string): LogLine[] {
  if (text === '') {
    return []
  }
  const lines = text.split(/\r?\n/).map(parseSavedLine)
  while (lines.length > 0 && lines[lines.length - 1].text.trim() === '') {
    lines.pop()
  }
  return lines
}

// Normaliza una partida del backend a lo que pinta la lista.
function toLiveGame(raw: GameResp): LiveGame {
  return {
    id: raw.id ?? '',
    version: raw.version ?? '',
    instance: raw.instanceName ?? '',
    pid: typeof raw.pid === 'number' ? raw.pid : 0,
    status: raw.status ?? '',
    startTime: raw.startTime ?? '',
  }
}

// Normaliza un registro del backend a lo que pinta la lista.
function toSavedLog(raw: GameLogFile, current: boolean): SavedLog {
  const name = raw.name ?? ''
  const instance = raw.instance ?? ''
  return {
    id: `${name}::${instance}`,
    name,
    instance,
    version: raw.version ?? '',
    size: typeof raw.size === 'number' ? raw.size : 0,
    modified: typeof raw.modified === 'number' ? raw.modified : 0,
    time: formatLogDate(typeof raw.modified === 'number' ? raw.modified : 0),
    current,
  }
}

// Crea el estado del panel. Recibe el cierre ya cableado desde el .vue.
export function useLogsPanel(onClose: () => void) {
  // Estado del panel.
  const state = ref<LogsState>('loading')
  // Mensaje de error visible (solo en estado error).
  const errorMessage = ref<string>('')
  // Ajustes persistentes del panel (límite de líneas y apertura al caerse).
  const settings = ref<GameLogsSettings>({ ...defaultGameLogsSettings })
  // Partidas en marcha (tienen log en vivo).
  const liveGames = ref<LiveGame[]>([])
  // Registros del juego guardados en disco.
  const gameLogs = ref<SavedLog[]>([])
  // Registros del launcher guardados en disco (uno por día).
  const launcherLogs = ref<SavedLog[]>([])
  // Registros de StepRuntime (uno por ejecución, con datos del dispositivo).
  const stepRuntimeLogs = ref<SavedLog[]>([])
  // Qué está seleccionado en la pestaña de StepRuntime.
  const stepRuntimeSelection = ref<string>('')
  // Nombre del registro del launcher que se está escribiendo ahora.
  const currentLauncherName = ref<string>('')
  // Qué está seleccionado en la pestaña del juego ('' = nada, 'live:<id>' o
  // 'game:<clave>').
  const gameSelection = ref<string>('')
  // Qué está seleccionado en la pestaña del launcher ('launcher:<clave>').
  const launcherSelection = ref<string>('')
  // Texto vivo de cada partida (lo que ha escrito el proceso del juego).
  const liveText = ref<Record<string, string>>({})
  // Posición del registro leída por cada partida (para pedir solo lo nuevo).
  const liveOffset = ref<Record<string, number>>({})
  // Contenido del registro guardado seleccionado (de juego o de launcher).
  const fileLines = ref<LogLine[]>([])

  // Tope de líneas en memoria (el que diga la config).
  function maxLines(): number {
    const value = settings.value.maxLines
    return Number.isFinite(value) && value > 0 ? value : defaultGameLogsSettings.maxLines
  }

  // Recorta las líneas por delante cuando superan el máximo en memoria.
  function trimLines(lines: LogLine[]): LogLine[] {
    const limit = maxLines()
    if (lines.length <= limit) {
      return lines
    }
    return lines.slice(lines.length - limit)
  }

  // Carga las partidas en marcha, los registros guardados y los ajustes.
  async function load(initial: boolean): Promise<void> {
    if (initial) {
      state.value = 'loading'
    }
    errorMessage.value = ''
    try {
      // En escritorio StepRuntime no existe (el launcher lanza Java directo):
      // ni se piden sus registros ni se deja la pestaña seleccionada.
      const [rawSettings, games, files, launcherFiles, runtimeFiles, currentName] = await Promise.all([
        getGameLogsSettings(),
        listGames(),
        listGameLogs(),
        listLauncherLogs(),
        isAndroid ? listStepRuntimeLogs() : Promise.resolve([]),
        currentLauncherLog(),
      ])
      if (!isAndroid && logsTab.value === 'stepruntime') {
        logsTab.value = 'processes'
      }
      settings.value = rawSettings ?? { ...defaultGameLogsSettings }
      liveGames.value = games
        .filter((game) => ALIVE_STATUSES.includes((game.status ?? '').toLowerCase()))
        .map(toLiveGame)
      gameLogs.value = files.map((file) => toSavedLog(file, false))
      currentLauncherName.value = currentName
      launcherLogs.value = launcherFiles.map((file) => toSavedLog(file, file.name === currentName))
      stepRuntimeLogs.value = runtimeFiles.map((file) => toSavedLog(file, false))
      // Si lo que estaba seleccionado ya no existe, se suelta la selección.
      if (gameSelection.value.startsWith(LIVE_PREFIX)) {
        const id = gameSelection.value.slice(LIVE_PREFIX.length)
        if (!liveGames.value.some((game) => game.id === id)) {
          gameSelection.value = ''
        }
      } else if (gameSelection.value.startsWith(GAME_PREFIX)) {
        const key = gameSelection.value.slice(GAME_PREFIX.length)
        if (!gameLogs.value.some((entry) => entry.id === key)) {
          gameSelection.value = ''
        }
      }
      if (launcherSelection.value.startsWith(LAUNCHER_PREFIX)) {
        const key = launcherSelection.value.slice(LAUNCHER_PREFIX.length)
        if (!launcherLogs.value.some((entry) => entry.id === key)) {
          launcherSelection.value = ''
        }
      }
      state.value = 'ready'
      // Si se pidió un registro concreto (lo abre el diálogo de crash o una
      // caída), se selecciona en cuanto está la lista.
      const target = logsTarget.value
      if (target !== '') {
        logsTarget.value = ''
        const match = gameLogs.value.find(
          (entry) => entry.name === target || entry.name.endsWith(target),
        )
        if (match !== undefined) {
          logsTab.value = 'game'
          await selectGameLog(match.id)
        }
      }
      // En la pestaña del launcher se abre el registro de hoy (el vivo) o el
      // que estuviera seleccionado (si el panel se cerró y se vuelve a
      // abrir, hay que releerlo: el visor arranca vacío).
      if (logsTab.value === 'launcher') {
        await restoreLauncherSelection()
      }
      // En la pestaña de procesos se abre la primera partida en marcha (si la
      // hay): su log en vivo es lo que se quiere ver al entrar.
      if (logsTab.value === 'processes' && liveSelectionId.value === '' && liveGames.value.length > 0) {
        await selectLive(liveGames.value[0].id)
      }
      // En la pestaña del juego se abre el primer registro (si lo hay) para
      // que el botón de abrir funcione desde el primer momento.
      if (logsTab.value === 'game' && gameSelection.value === '' && gameLogs.value.length > 0) {
        await selectGameLog(gameLogs.value[0].id)
      }
    } catch (error) {
      state.value = 'error'
      errorMessage.value =
        error instanceof Error
          ? `No se pudieron cargar los registros: ${error.message}`
          : 'No se pudieron cargar los registros.'
    }
  }

  // Fuerza la recarga (el botón de actualizar).
  function refresh(): void {
    void load(false)
  }

  // Reintenta la carga tras un error.
  function retry(): void {
    void load(true)
  }

  // Elige una partida en marcha y lee su registro (la salida del proceso).
  async function selectLive(id: string): Promise<void> {
    gameSelection.value = `${LIVE_PREFIX}${id}`
    fileLines.value = []
    liveText.value = { ...liveText.value, [id]: '' }
    liveOffset.value = { ...liveOffset.value, [id]: 0 }
    await refreshLive(id)
  }

  // Relee el registro del proceso del juego y añade lo nuevo.
  async function refreshLive(id: string): Promise<void> {
    const offset = liveOffset.value[id] ?? 0
    const chunk = await readLiveGameLogChunk(id, offset)
    if (chunk.text === '') {
      if (chunk.offset !== offset) {
        liveOffset.value = { ...liveOffset.value, [id]: chunk.offset }
      }
      return
    }
    // Si el registro se ha reiniciado, lo que hay se reemplaza (no se pega).
    const base = chunk.reset ? '' : (liveText.value[id] ?? '')
    liveText.value = { ...liveText.value, [id]: base + chunk.text }
    liveOffset.value = { ...liveOffset.value, [id]: chunk.offset }
  }

  // Elige un registro del juego y lo lee del disco.
  async function selectGameLog(id: string): Promise<void> {
    const entry = gameLogs.value.find((item) => item.id === id)
    if (entry === undefined) {
      return
    }
    gameSelection.value = `${GAME_PREFIX}${id}`
    fileLines.value = []
    const text = await readGameLog(entry.name, entry.instance)
    fileLines.value = text.split(/\r?\n/).map(parseSavedLine)
  }

  // Elige un registro del launcher y lo lee del disco.
  async function selectLauncherLog(id: string): Promise<void> {
    const entry = launcherLogs.value.find((item) => item.id === id)
    if (entry === undefined) {
      return
    }
    launcherSelection.value = `${LAUNCHER_PREFIX}${id}`
    fileLines.value = []
    const text = await readLauncherLog(entry.name)
    fileLines.value = text.split(/\r?\n/).map(parseSavedLine)
  }

  // Elige un registro de StepRuntime y lo lee del disco.
  async function selectStepRuntimeLog(id: string): Promise<void> {
    const entry = stepRuntimeLogs.value.find((item) => item.id === id)
    if (entry === undefined) {
      return
    }
    stepRuntimeSelection.value = `${STEPRUNTIME_PREFIX}${id}`
    fileLines.value = []
    const text = await readStepRuntimeLog(entry.name)
    fileLines.value = text.split(/\r?\n/).map(parseSavedLine)
  }

  // Abre el registro del launcher que se está escribiendo ahora mismo.
  async function selectCurrentLauncherLog(): Promise<void> {
    const entry = launcherLogs.value.find((item) => item.current)
    if (entry !== undefined) {
      await selectLauncherLog(entry.id)
      return
    }
    if (currentLauncherName.value !== '') {
      const fallback = launcherLogs.value.find(
        (item) => item.name === currentLauncherName.value,
      )
      if (fallback !== undefined) {
        await selectLauncherLog(fallback.id)
      }
    }
  }

  // Vuelve a dejar la pestaña del launcher como estaba (relee el registro
  // elegido; si ya no existe, abre el que se está escribiendo).
  async function restoreLauncherSelection(): Promise<void> {
    if (launcherSelection.value.startsWith(LAUNCHER_PREFIX)) {
      const key = launcherSelection.value.slice(LAUNCHER_PREFIX.length)
      const entry = launcherLogs.value.find((item) => item.id === key)
      if (entry !== undefined) {
        await selectLauncherLog(entry.id)
        return
      }
    }
    await selectCurrentLauncherLog()
  }

  // Cambia de pestaña (procesos, juego y launcher nunca se mezclan).
  async function selectTab(tab: LogsTab): Promise<void> {
    if (logsTab.value === tab) {
      return
    }
    if (tab === 'stepruntime' && !isAndroid) {
      return
    }
    logsTab.value = tab
    fileLines.value = []
    if (tab === 'launcher') {
      await restoreLauncherSelection()
    } else if (tab === 'stepruntime' && stepRuntimeLogs.value.length > 0) {
      await selectStepRuntimeLog(stepRuntimeLogs.value[0].id)
    } else if (tab === 'game' && gameSelection.value.startsWith(GAME_PREFIX)) {
      const key = gameSelection.value.slice(GAME_PREFIX.length)
      const entry = gameLogs.value.find((item) => item.id === key)
      if (entry !== undefined) {
        await selectGameLog(entry.id)
      }
    } else if (tab === 'game' && gameLogs.value.length > 0) {
      await selectGameLog(gameLogs.value[0].id)
    } else if (tab === 'processes' && liveSelectionId.value !== '') {
      await refreshLive(liveSelectionId.value)
    }
  }

  // Fuerza el cierre de una partida en marcha (el backend mata el proceso).
  async function forceStopGame(id: string): Promise<void> {
    const ok = await stopGame(id)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin respuesta', message: 'No se pudo cerrar la partida.' })
      return
    }
    await load(false)
  }

  // Enciende o apaga el autoscroll (preferencia de la sesión).
  function setAutoScroll(value: boolean): void {
    logsAutoScroll.value = value
  }

  // Registro que se está viendo ahora mismo (el que se puede abrir en el
  // sistema): la partida en marcha, el registro del juego o el del launcher.
  const currentFile = computed<{ kind: string; name: string; instance: string } | null>(() => {
    if (logsTab.value === 'processes') {
      const id = liveSelectionId.value
      return id === '' ? null : { kind: 'live', name: id, instance: '' }
    }
    if (logsTab.value === 'game') {
      const key = gameSelectionId.value
      if (key === '') {
        return null
      }
      const entry = gameLogs.value.find((item) => item.id === key)
      if (entry === undefined) {
        return null
      }
      return { kind: 'game', name: entry.name, instance: entry.instance }
    }
    const key = launcherSelectionId.value
    if (key === '') {
      return null
    }
    const entry = launcherLogs.value.find((item) => item.id === key)
    if (entry === undefined) {
      return null
    }
    return { kind: 'launcher', name: entry.name, instance: '' }
  })

  // Hay un registro en pantalla que se puede abrir.
  const canOpenFile = computed<boolean>(() => currentFile.value !== null)

  // Abre el registro que se está viendo con la aplicación por defecto del
  // sistema (el bloc de notas, un editor de texto…).
  async function openCurrentFile(): Promise<void> {
    const file = currentFile.value
    if (file === null) {
      notify({ type: 'info', title: 'No hay ningún registro abierto', message: 'Elige un registro de la lista primero.' })
      return
    }
    const error = await openLogFile(file.kind, file.name, file.instance)
    if (error !== null) {
      notify({ type: 'danger', title: 'No se pudo abrir el registro', message: error })
    }
  }

  // Abre la carpeta que contiene el registro que se está viendo en el
  // explorador de archivos del sistema.
  async function openCurrentFolder(): Promise<void> {
    const file = currentFile.value
    if (file === null) {
      notify({ type: 'info', title: 'No hay ningún registro abierto', message: 'Elige un registro de la lista primero.' })
      return
    }
    const error = await openLogFolder(file.kind, file.name, file.instance)
    if (error !== null) {
      notify({ type: 'danger', title: 'No se pudo abrir la carpeta', message: error })
    }
  }

  // Borra todos los registros guardados. Los ficheros que están en uso se
  // conservan: el del launcher que se escribe ahora mismo y los de las
  // partidas en marcha.
  async function removeAllLogs(): Promise<void> {
    const accepted = await confirmAction({
      title: 'Borrar registros',
      message: '¿Borrar todos los registros? Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar',
      danger: true,
    })
    if (!accepted) {
      return
    }
    const result = await deleteAllLogs()
    await load(false)
    const kept = result.kept > 0 ? ` Se conservaron ${result.kept} en uso.` : ''
    notify({
      type: 'success',
      title: 'Registros eliminados',
      message: `${result.deleted} registro(s) borrados.${kept}`,
    })
  }

  // Registro actualmente seleccionado (para el subpanel de detalles).
  const selectedLog = computed<SavedLog | null>(() => {
    if (logsTab.value === 'stepruntime') {
      const key = stepRuntimeSelection.value.slice(STEPRUNTIME_PREFIX.length)
      if (key === '') return null
      return stepRuntimeLogs.value.find((item) => item.id === key) ?? null
    }
    if (logsTab.value === 'launcher') {
      const key = launcherSelectionId.value
      if (key === '') return null
      return launcherLogs.value.find((item) => item.id === key) ?? null
    }
    if (logsTab.value === 'game') {
      const key = gameSelectionId.value
      if (key === '') return null
      return gameLogs.value.find((item) => item.id === key) ?? null
    }
    return null
  })

  // Abre el registro seleccionado con la aplicacion por defecto del sistema.
  async function openSelected(): Promise<void> {
    const log = selectedLog.value
    if (log === null) {
      notify({ type: 'info', title: 'No hay ningun registro seleccionado', message: 'Elige un registro de la lista primero.' })
      return
    }
    const kind =
      logsTab.value === 'stepruntime'
        ? 'stepruntime'
        : logsTab.value === 'launcher'
          ? 'launcher'
          : 'game'
    const error = await openLogFile(kind, log.name, log.instance)
    if (error !== null) {
      notify({ type: 'danger', title: 'No se pudo abrir el registro', message: error })
    }
  }

  function setShowLauncherLines(value: boolean): void {
    logsShowLauncherLines.value = value
  }

  // Líneas de la selección actual (la partida viva o el registro guardado).
  const currentLines = computed<LogLine[]>(() => {
    if (logsTab.value === 'processes') {
      const id = liveSelectionId.value
      return id === '' ? [] : splitLines(liveText.value[id] ?? '')
    }
    if (logsTab.value === 'launcher') {
      return fileLines.value
    }
    return fileLines.value
  })

  // Líneas en pantalla (sin las del launcher si el ajuste está apagado).
  // Se recortan al máximo en memoria: el log de una partida larga puede
  // tener miles de líneas y pintarlas todas cada vez ralentiza.
  const visibleLines = computed<LogLine[]>(() => {
    let lines = currentLines.value
    if (!logsShowLauncherLines.value) {
      if (logsTab.value === 'game') {
        // Las líneas del launcher son todo el bloque previo al juego (el
        // informe de arranque, el comando completo, etc.) y el pie final.
        const markerIndex = lines.findIndex((line) =>
          line.text.includes('GAME OUTPUT FOLLOWS'),
        )
        if (markerIndex >= 0) {
          lines = lines.slice(markerIndex + 1)
        }
        // Quita el pie final del log (bordes, crash, cierre).
        while (lines.length > 0) {
          const text = lines[lines.length - 1].text.trim()
          if (
            text === '' ||
            /^[=-]{20,}$/.test(text) ||
            text.startsWith('GAME CRASH:') ||
            text.startsWith('GAME EXIT:') ||
            text.startsWith('WARNING:') ||
            text.startsWith('Log closed:') ||
            text.startsWith('StepLauncher Game Log')
          ) {
            lines.pop()
          } else {
            break
          }
        }
      } else {
        lines = lines.filter((line) => line.level !== 'launcher')
      }
    }
    return trimLines(lines)
  })

  // Líneas del log en pantalla (con su nivel y severidad para el color). El
  // visor pinta una por línea para colorear según la severidad.
  const contentLines = visibleLines

  // Id de la partida en vivo seleccionada (vacío si no hay ninguna).
  const liveSelectionId = computed<string>(() =>
    gameSelection.value.startsWith(LIVE_PREFIX)
      ? gameSelection.value.slice(LIVE_PREFIX.length)
      : '',
  )

  // Clave del registro del juego seleccionado (vacío si no hay ninguno).
  const gameSelectionId = computed<string>(() =>
    gameSelection.value.startsWith(GAME_PREFIX)
      ? gameSelection.value.slice(GAME_PREFIX.length)
      : '',
  )

  // Clave del registro de StepRuntime seleccionado (vacío si no hay ninguno).
  const stepRuntimeSelectionId = computed<string>(() =>
    stepRuntimeSelection.value.startsWith(STEPRUNTIME_PREFIX)
      ? stepRuntimeSelection.value.slice(STEPRUNTIME_PREFIX.length)
      : '',
  )

  // Clave del registro del launcher seleccionado (vacío si no hay ninguno).
  const launcherSelectionId = computed<string>(() =>
    launcherSelection.value.startsWith(LAUNCHER_PREFIX)
      ? launcherSelection.value.slice(LAUNCHER_PREFIX.length)
      : '',
  )

  // Aviso que se ve cuando el registro en pantalla no tiene líneas.
  const emptyText = computed<string>(() => {
    if (logsTab.value === 'processes') {
      return liveSelectionId.value === ''
        ? 'No hay ninguna partida en marcha.'
        : 'El proceso todavía no ha escrito nada en su registro.'
    }
    if (logsTab.value === 'stepruntime') {
      return stepRuntimeSelection.value === ''
        ? 'Elige un registro de StepRuntime para ver su contenido.'
        : 'Este registro todavía no tiene líneas.'
    }
    if (logsTab.value === 'launcher') {
      return launcherSelectionId.value === ''
        ? 'Elige un registro del launcher para ver su contenido.'
        : 'Este registro todavía no tiene líneas.'
    }
    if (gameSelectionId.value !== '') {
      return 'Este registro todavía no tiene líneas.'
    }
    return 'Elige un registro de partida para ver su contenido.'
  })

  // Etiqueta de la pestaña que se está viendo (cabecera del panel).
  const tabLabel = computed<string>(() => {
    if (logsTab.value === 'processes') {
      return 'Partidas en marcha'
    }
    if (logsTab.value === 'game') {
      return 'Registros del juego'
    }
    if (logsTab.value === 'stepruntime') {
      return 'Registros de StepRuntime'
    }
    return 'Registros del launcher'
  })

  // Resumen de la cabecera: cuántos registros guardados hay y cuánto ocupan
  // (solo los guardados; las partidas en marcha van aparte).
  const summaryText = computed<string>(() => {
    if (state.value !== 'ready') {
      return ''
    }
    const saved = [
      ...gameLogs.value,
      ...launcherLogs.value,
      ...(isAndroid ? stepRuntimeLogs.value : []),
    ]
    if (saved.length === 0) {
      return 'Sin registros guardados'
    }
    const total = saved.reduce((sum, entry) => sum + entry.size, 0)
    const label = saved.length === 1 ? '1 registro guardado' : `${saved.length} registros guardados`
    return `${label} · ${formatLogSize(total)}`
  })

  // Formatea una línea del launcher en vivo: "[15:04:05] [INFO] texto".
  function formatLauncherLine(level: string, message: string): string {
    const now = new Date()
    const hours = String(now.getHours()).padStart(2, '0')
    const minutes = String(now.getMinutes()).padStart(2, '0')
    const seconds = String(now.getSeconds()).padStart(2, '0')
    const tag = level === '' ? 'LOG' : level.toUpperCase()
    return `[${hours}:${minutes}:${seconds}] [${tag}] ${message}`
  }

  // Atiende el evento de log en vivo del backend (una línea por evento).
  function handleBackendEvent(event: BackendDownloadEvent): void {
    if (event.type === 'game_log') {
      const gameId = readText(event.data['gameId'])
      // La salida del proceso se lee del registro: el evento solo avisa de
      // que hay algo nuevo, así que se relee al instante.
      if (gameId !== '' && gameId === liveSelectionId.value) {
        void refreshLive(gameId)
      }
      return
    }
    if (event.type === 'engine_log') {
      const message = readText(event.data['message'])
      if (message === '') {
        return
      }
      const level = readText(event.data['level']).toUpperCase()
      const text = formatLauncherLine(level, message)
      const line: LogLine = { level: '', severity: lineSeverity('', text), text }
      // Solo se pinta si el registro vivo del launcher es el que está en
      // pantalla (si el usuario está leyendo uno viejo, no se le pisa).
      if (!isLauncherCurrentSelected()) {
        return
      }
      // La línea puede venir ya escrita en el fichero (la carrera entre
      // leer el disco y escuchar el evento): si la última línea es la misma,
      // no se repite.
      const last = fileLines.value[fileLines.value.length - 1]
      if (last !== undefined && (last.text === line.text || last.text.endsWith(`- ${message}`))) {
        return
      }
      fileLines.value = trimLines([...fileLines.value, line])
    }
  }

  // Si el registro del launcher en pantalla es el que se está escribiendo.
  function isLauncherCurrentSelected(): boolean {
    if (!launcherSelection.value.startsWith(LAUNCHER_PREFIX)) {
      return false
    }
    const key = launcherSelection.value.slice(LAUNCHER_PREFIX.length)
    return launcherLogs.value.some((entry) => entry.id === key && entry.current)
  }

  // Los eventos del backend se escuchan solo mientras el panel vive.
  const stopBackendEvents = onBackendEvent(handleBackendEvent)
  onUnmounted(() => {
    stopBackendEvents()
  })

  // El registro del proceso se relee cada poco: es lo que escribe el juego
  // (el launcher solo avisa de sus propias líneas por evento).
  const liveTimer = window.setInterval(() => {
    if (logsTab.value !== 'processes') {
      return
    }
    const id = liveSelectionId.value
    if (id === '') {
      return
    }
    void refreshLive(id)
  }, LIVE_POLL_MS)
  onUnmounted(() => {
    window.clearInterval(liveTimer)
  })

  // Escape cierra el panel (pila global: lo de arriba cierra primero).
  useEscape(onClose)

  // Carga inicial al abrir.
  void load(true)

  return {
    state,
    errorMessage,
    liveGames,
    gameLogs,
    launcherLogs,
    stepRuntimeLogs,
    gameSelection,
    launcherSelection,
    stepRuntimeSelection,
    stepRuntimeSelectionId,
    selectStepRuntimeLog,
    tab: logsTab,
    tabLabel,
    summaryText,
    autoScroll: logsAutoScroll,
    showLauncherLines: logsShowLauncherLines,
    liveSelectionId,
    gameSelectionId,
    launcherSelectionId,
    contentLines,
    emptyText,
    refresh,
    retry,
    selectLive,
    selectGameLog,
    selectLauncherLog,
    selectTab,
    forceStopGame,
    setAutoScroll,
    setShowLauncherLines,
    requestClose: onClose,
    openCurrentFile,
    openCurrentFolder,
    removeAllLogs,
    canOpenFile,
    selectedLog,
    openSelected,
  }
}
