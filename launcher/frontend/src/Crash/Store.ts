// Estado compartido del diálogo de cierres inesperados.
// Lo abre el evento game_crashed (ver Downloads) con el reporte en curso;
// el historial sale del backend. Sin estado activo persistente: el diálogo
// solo enseña lo que hay. Identificadores en inglés; textos en la plantilla.
import { ref } from 'vue'
import { clearCrashHistory, deleteCrashEntry, getCrashHistory, getCrashLog } from '@/Common/NativeWails/Index'
import { openLogsPanel } from '@/Logs/Store'
import { fromBackendEvent, fromHistoryEntry, type CrashReport } from './Types'

// Diálogo visible o no.
export const crashVisible = ref<boolean>(false)

// Reporte en pantalla (el último crash o uno del historial).
export const currentCrash = ref<CrashReport | null>(null)

// Historial, más recientes primero (vacío sin backend).
export const crashHistory = ref<CrashReport[]>([])

// Historial cargándose.
export const historyLoading = ref<boolean>(false)

// Abre el diálogo con un reporte ya normalizado.
export function openCrashReport(report: CrashReport): void {
  currentCrash.value = report
  crashVisible.value = true
  void loadCrashHistory()
}

// Abre el diálogo desde el evento game_crashed del backend.
export function openCrashFromEvent(data: Record<string, unknown>): void {
  openCrashReport(fromBackendEvent(data))
}

// Cierra el diálogo (el reporte queda para reabrirlo desde el historial).
export function closeCrashDialog(): void {
  crashVisible.value = false
}

// Abre el panel de registros con el log de la partida que se cayó (el
// diálogo se cierra: el panel es donde se sigue leyendo).
export function openCrashLog(): void {
  const path = currentCrash.value?.minecraftLogPath ?? ''
  const parts = path.split(/[\\/]/).filter((part) => part !== '')
  const name = parts.length > 0 ? (parts[parts.length - 1] as string) : ''
  closeCrashDialog()
  if (name !== '') {
    openLogsPanel(name)
  }
}

// Enseña un crash del historial en el mismo diálogo (con sus registros).
export async function selectCrash(id: string): Promise<void> {
  const found = crashHistory.value.find((entry) => entry.id === id)
  if (found === undefined) {
    return
  }
  currentCrash.value = found
  await ensureCrashText(found)
}

// Abre el diálogo con un crash del historial (tras reiniciar, por ejemplo).
export async function openHistoryCrash(id: string): Promise<void> {
  if (crashHistory.value.length === 0) {
    await loadCrashHistory()
  }
  const found = crashHistory.value.find((entry) => entry.id === id)
  if (found === undefined) {
    return
  }
  currentCrash.value = found
  crashVisible.value = true
  await ensureCrashText(found)
}

// Rellena los textos de un informe del historial leyendo sus registros.
// El evento en vivo ya los trae; los viejos solo guardan las rutas.
async function ensureCrashText(entry: CrashReport): Promise<void> {
  if (entry.crashLog !== '' || entry.gameOutput !== '') {
    return
  }
  const texts = await getCrashLog(entry.id)
  if (texts === null) {
    return
  }
  entry.crashLog = texts.crashLog ?? ''
  entry.gameOutput = texts.gameOutput ?? ''
}

// Borra un crash del historial (y lo quita de la pantalla si era el visible).
export async function deleteCrash(id: string): Promise<void> {
  await deleteCrashEntry(id)
  crashHistory.value = crashHistory.value.filter((entry) => entry.id !== id)
  if (currentCrash.value?.id === id) {
    currentCrash.value = crashHistory.value[0] ?? null
  }
}

// Limpia todo el historial (la pantalla queda sin informe).
export async function clearCrashes(): Promise<void> {
  await clearCrashHistory()
  crashHistory.value = []
  currentCrash.value = null
}

// Carga el historial guardado (una vez por apertura, sin reventar si falla).
export async function loadCrashHistory(): Promise<void> {
  if (historyLoading.value) {
    return
  }
  historyLoading.value = true
  try {
    const entries = await getCrashHistory()
    crashHistory.value = entries
      .map((entry) => fromHistoryEntry(entry))
      .sort((a, b) => b.timestamp - a.timestamp)
    // El crash en curso aún no está guardado con su id: si el historial ya
    // trae la misma caída (versión + código + momento cercano), no se duplica.
    const live = currentCrash.value
    if (live !== null) {
      const duplicate = crashHistory.value.some(
        (entry) =>
          entry.version === live.version &&
          entry.exitCode === live.exitCode &&
          Math.abs(entry.timestamp - live.timestamp) < 120,
      )
      if (!duplicate) {
        crashHistory.value = [live, ...crashHistory.value]
      }
    }
  } catch {
    crashHistory.value = currentCrash.value !== null ? [currentCrash.value] : []
  } finally {
    historyLoading.value = false
  }
}
