// Lógica del diálogo de cierres inesperados (solo interfaz).
// Tres pestañas: resumen del motivo en español, últimos logs en dos
// columnas e historial con borrado por fila y limpieza total.
// Sin estado activo persistente.
import { computed, ref } from 'vue'
import { useEscape } from '@/Common/Composables/Escape'
import { playVersion } from '@/Downloads/Index'
import { analyzeCause, adviceFor } from './Analyze'
import { categoryLabel, formatCrashDate, reasonLabel } from './Types'
import type { CrashAnalysis } from './Types'
import {
  clearCrashes,
  closeCrashDialog,
  crashHistory,
  crashVisible,
  currentCrash,
  deleteCrash,
  historyLoading,
  openCrashLog,
  selectCrash,
} from './Store'

// Pestaña visible del diálogo.
export type CrashTab = 'summary' | 'logs' | 'history'

// Tope por bloque de texto en pantalla (los completos viven en disco).
const LOG_LIMIT = 8000

// Crea el estado del diálogo (el cierre vive en la tienda compartida).
export function useCrashDialog() {
  // Escape cierra el diálogo (pila global: lo de arriba cierra primero).
  useEscape(() => closeCrashDialog())

  // Pestaña visible (cada informe nuevo vuelve al resumen).
  const activeTab = ref<CrashTab>('summary')

  // Cambia de pestaña.
  function selectTab(tab: CrashTab): void {
    activeTab.value = tab
  }

  // Fila armada para borrar (pulsa de nuevo para confirmar).
  const armedDeleteId = ref<string>('')

  // Limpieza total armada (pulsa de nuevo para confirmar).
  const armedClear = ref<boolean>(false)

  // Título con la versión caída (o genérico si no se sabe).
  const dialogTitle = computed<string>(() => {
    const version = currentCrash.value?.version.trim() ?? ''
    return version !== '' ? `Minecraft ${version} se cerró` : 'Minecraft se cerró'
  })

  // Fecha del reporte en pantalla.
  const crashDate = computed<string>(() =>
    currentCrash.value !== null ? formatCrashDate(currentCrash.value.timestamp) : '',
  )

  // Motivo en español del reporte en pantalla.
  const reasonText = computed<string>(() =>
    currentCrash.value !== null ? reasonLabel(currentCrash.value.reason, currentCrash.value.exitCode) : '',
  )

  // Categoría en español del reporte en pantalla.
  const categoryText = computed<string>(() =>
    currentCrash.value !== null ? categoryLabel(currentCrash.value.category) : '',
  )

  // Contenido del log del reporte (vacío si no hay).
  const crashLogText = computed<string>(() => currentCrash.value?.crashLog.trim() ?? '')

  // Logs finales del juego (vacío si no hay).
  const outputText = computed<string>(() => currentCrash.value?.gameOutput.trim() ?? '')

  // Bloque recortado para la pantalla.
  function trimLog(full: string): string {
    return full.length > LOG_LIMIT ? `${full.slice(0, LOG_LIMIT)}…` : full
  }
  const shownCrashLog = computed<string>(() => trimLog(crashLogText.value))
  const shownOutput = computed<string>(() => trimLog(outputText.value))
  const logsTruncated = computed<boolean>(
    () => crashLogText.value.length > LOG_LIMIT || outputText.value.length > LOG_LIMIT,
  )

  // Explicación del backend (lee el reporte de crash de verdad). Es la
  // fuente principal: el análisis de este frontend solo es el respaldo.
  const analysis = computed<CrashAnalysis | null>(() => currentCrash.value?.analysis ?? null)

  // Causa probable: la del backend si la hay; si no, la que saca el
  // análisis local de los logs.
  const causeTitle = computed<string>(() => {
    const fromBackend = analysis.value?.title.trim() ?? ''
    if (fromBackend !== '') {
      return fromBackend
    }
    return currentCrash.value !== null ? analyzeCause(currentCrash.value).title : ''
  })

  // Frase que explica el cierre (la del backend).
  const causeSummary = computed<string>(() => analysis.value?.summary.trim() ?? '')

  // Excepción con su mensaje ("java.lang.Error: Unresolved compilation…").
  const causeException = computed<string>(() => {
    const report = analysis.value
    if (report === null) {
      return ''
    }
    const exception = report.exception?.trim() ?? ''
    const message = report.message?.trim() ?? ''
    if (exception === '') {
      return ''
    }
    return message !== '' ? `${exception}: ${message}` : exception
  })

  // Clase sospechosa (normalmente de un mod).
  const causeCulprit = computed<string>(() => analysis.value?.culprit?.trim() ?? '')

  // Primeras líneas del stack trace.
  const causeStack = computed<string[]>(() => {
    const stack = analysis.value?.stack ?? []
    return stack.slice(0, 8)
  })

  // Líneas de la causa (respaldo local cuando el backend no dice nada).
  const causeLines = computed<string[]>(() => {
    if (analysis.value !== null) {
      return []
    }
    return currentCrash.value !== null ? analyzeCause(currentCrash.value).lines : []
  })

  // Qué puede hacer el usuario: la lista del backend o el consejo local.
  const adviceList = computed<string[]>(() => {
    const advice = (analysis.value?.advice ?? []).filter((item) => item.trim() !== '')
    if (advice.length > 0) {
      return advice
    }
    const local = currentCrash.value !== null ? adviceFor(currentCrash.value) : ''
    return local !== '' ? [local] : []
  })

  // Consejo resumido (una frase) para el texto plano.
  const adviceText = computed<string>(() => adviceList.value.join(' '))

  // Cuán segura es la explicación ("Confianza alta").
  const confidenceText = computed<string>(() => {
    const confidence = analysis.value?.confidence?.trim() ?? ''
    if (confidence === '') {
      return ''
    }
    const label = confidence === 'alta' ? 'Alta' : confidence === 'media' ? 'Media' : 'Baja'
    return `Confianza ${label}`
  })

  // Versión para reintentar (vacía = sin reintento).
  const retryVersion = computed<string>(() => currentCrash.value?.version.trim() ?? '')

  // Nombre del registro de la partida caída (para abrirlo en el panel de
  // registros: el diálogo no conoce ese dominio, así que lo emite).
  const logFileName = computed<string>(() => {
    const path = currentCrash.value?.minecraftLogPath ?? ''
    if (path === '') {
      return ''
    }
    const parts = path.split(/[\\/]/).filter((part) => part !== '')
    return parts.length > 0 ? (parts[parts.length - 1] as string) : ''
  })

  // Cierra el diálogo.
  function requestClose(): void {
    closeCrashDialog()
  }

  // Abre el registro completo de la partida caída en el panel de registros.
  function openLog(): void {
    openCrashLog()
  }

  // Enseña un crash del historial y vuelve al resumen.
  function chooseCrash(id: string): void {
    void selectCrash(id)
    armedDeleteId.value = ''
    activeTab.value = 'summary'
  }

  // Borra un crash (pide confirmación con doble pulsación).
  function removeCrash(id: string): void {
    if (armedDeleteId.value === id) {
      armedDeleteId.value = ''
      void deleteCrash(id)
      return
    }
    armedDeleteId.value = id
  }

  // Limpia todo el historial (pide confirmación con doble pulsación).
  function clearAll(): void {
    if (armedClear.value) {
      armedClear.value = false
      armedDeleteId.value = ''
      void clearCrashes()
      return
    }
    armedClear.value = true
  }

  // Cierra y lanza de nuevo la versión caída.
  function playAgain(): void {
    if (retryVersion.value === '') {
      return
    }
    closeCrashDialog()
    void playVersion(retryVersion.value)
  }

  return {
    crashVisible,
    currentCrash,
    crashHistory,
    historyLoading,
    activeTab,
    selectTab,
    armedDeleteId,
    armedClear,
    dialogTitle,
    crashDate,
    reasonText,
    categoryText,
    causeTitle,
    causeSummary,
    causeException,
    causeCulprit,
    causeStack,
    causeLines,
    adviceList,
    adviceText,
    confidenceText,
    crashLogText,
    outputText,
    shownCrashLog,
    shownOutput,
    logsTruncated,
    retryVersion,
    logFileName,
    openLog,
    requestClose,
    chooseCrash,
    removeCrash,
    clearAll,
    playAgain,
  }
}
