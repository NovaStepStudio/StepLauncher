// Estado compartido de las descargas de Java. Vive fuera del panel de Ajustes
// para que el widget de descargas del menú pueda seguir mostrando el progreso
// aunque el gestor de Java se cierre. También guarda la lista reactiva de los
// Javas descargados, que comparten los ajustes y el propio gestor.
import { computed, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  cancelJavaInstall,
  installJava,
  listInstalledJava,
  onJavaDownloadEvent,
} from '@/Common/NativeWails/Index'
import type {
  JavaDownloadEvent,
  JavaInstallation,
  JavaRelease,
} from '@/Common/NativeWails/Index'

// Estados finales de una descarga.
const FINAL_STATES = ['installed', 'error', 'cancelled']

// Descarga de Java activa (o la última terminada mientras no se descarte).
export interface JavaDownloadState {
  id: string
  provider: string
  providerLabel: string
  version: string
  state: string
  // Fase que está ejecutando el backend (descargando, verificando,
  // extrayendo, instalando). La UI la usa para explicar el trabajo.
  phase: string
  message: string
  percent: number
  // Las fases sin avance medible muestran la barra ocupada, no un 100 % falso.
  indeterminate: boolean
}

// Javas descargados por el launcher (lista reactiva compartida).
export const javaInstalls = ref<JavaInstallation[]>([])

// Descarga en curso o última terminada.
export const javaDownload = ref<JavaDownloadState | null>(null)

// Petición de apertura del gestor de Java desde el widget de descargas.
export const javaManagerRequested = ref<boolean>(false)

// ¿La descarga sigue en marcha?
export const javaDownloadRunning = computed<boolean>(
  () => javaDownload.value !== null && !FINAL_STATES.includes(javaDownload.value.state),
)

// ¿La descarga terminó (bien, mal o cancelada)?
export const javaDownloadFinished = computed<boolean>(
  () => javaDownload.value !== null && FINAL_STATES.includes(javaDownload.value.state),
)

// Porcentaje saneado de la barra: 100 solo cuando ya está instalado, la
// misma regla que usan el resto de descargas del launcher (nunca mentir).
export const javaDownloadPercent = computed<number>(() => {
  const download = javaDownload.value
  if (download === null) return 0
  if (download.state === 'installed') return 100
  return Math.min(99, Math.max(0, Math.floor(download.percent)))
})

// Fase actual y si conviene pintar la barra indeterminada.
export const javaDownloadPhase = computed<string>(() => javaDownload.value?.phase ?? '')
export const javaDownloadIndeterminate = computed<boolean>(
  () => javaDownload.value?.indeterminate === true && javaDownloadRunning.value,
)

// Oyentes de instalación terminada (el gestor refresca su selector).
const installListeners = new Set<(installation: JavaInstallation) => void>()

// Eventos enganchados una sola vez en toda la vida de la app.
let armed = false

// Recarga los Javas descargados desde el backend.
export async function loadJavaInstalls(): Promise<JavaInstallation[]> {
  const installed = await listInstalledJava()
  javaInstalls.value = installed
  return installed
}

// Suscribe un oyente a las instalaciones terminadas.
export function onJavaInstallFinished(
  listener: (installation: JavaInstallation) => void,
): () => void {
  installListeners.add(listener)
  return () => {
    installListeners.delete(listener)
  }
}

// Arranca una descarga de Java y devuelve su id (vacío si no se pudo).
export async function startJavaDownload(
  release: JavaRelease,
): Promise<{ id: string; error: string }> {
  ensureJavaEvents()
  const result = await installJava(release)
  if (result.id === '') {
    return result
  }
  javaDownload.value = {
    id: result.id,
    provider: release.provider,
    providerLabel: release.providerLabel,
    version: release.version,
    state: 'downloading',
    phase: 'downloading',
    message: 'Descargando Java…',
    percent: 0,
    indeterminate: false,
  }
  return result
}

// Cancela la descarga en curso (false si ya no hay nada que cancelar).
export async function cancelJavaDownload(): Promise<boolean> {
  const target = javaDownload.value
  if (target === null || FINAL_STATES.includes(target.state)) {
    return false
  }
  return cancelJavaInstall(target.id)
}

// Quita la descarga terminada del panel y del widget.
export function dismissJavaDownload(): void {
  if (javaDownloadFinished.value) {
    javaDownload.value = null
  }
}

// Pide abrir el gestor de Java (lo consume el panel de Ajustes).
export function requestJavaManager(): void {
  javaManagerRequested.value = true
}

// Consume la petición (verdadero una sola vez por petición).
export function consumeJavaManagerRequest(): boolean {
  if (!javaManagerRequested.value) {
    return false
  }
  javaManagerRequested.value = false
  return true
}

// Engancha los eventos del backend una sola vez (idempotente).
export function ensureJavaEvents(): void {
  if (armed) {
    return
  }
  armed = true
  onJavaDownloadEvent(handleEvent)
}

// Procesa el evento de la descarga que sigue activa.
function handleEvent(event: JavaDownloadEvent): void {
  const current = javaDownload.value
  if (current === null || current.id !== event.id) {
    return
  }
  const data = event.data
  if (event.type === 'java_download_progress') {
    const phase = data['phase']
    if (typeof phase === 'string' && phase.trim() !== '') {
      current.phase = phase
    }
    const indeterminate = data['indeterminate']
    if (typeof indeterminate === 'boolean') {
      current.indeterminate = indeterminate
    }
    const value = data['percent']
    if (typeof value === 'number' && !current.indeterminate) {
      current.percent = value
    }
    const message = data['message']
    if (typeof message === 'string' && message.trim() !== '') {
      current.message = message
    }
    return
  }
  const state = data['state']
  if (typeof state === 'string' && state !== '') {
    current.state = state
  }
  if (typeof state === 'string' && state !== 'installed' && state !== 'error' && state !== 'cancelled') {
    current.phase = state
  }
  const message = data['message']
  if (typeof message === 'string' && message.trim() !== '') {
    current.message = message
  }
  if (current.state === 'installed') {
    current.percent = 100
    void handleInstalled(data['installation'])
  } else if (current.state === 'error') {
    notify({
      type: 'danger',
      title: 'No se pudo descargar Java',
      message: current.message !== '' ? current.message : 'Revisa la conexión e inténtalo de nuevo.',
    })
  } else if (current.state === 'cancelled') {
    notify({
      type: 'warning',
      title: 'Descarga cancelada',
      message: 'El Java no se instaló.',
    })
  }
}

// Refresca la lista y avisa a los oyentes de la instalación nueva.
async function handleInstalled(raw: unknown): Promise<void> {
  const installed = await loadJavaInstalls()
  const chosen = pickInstallation(raw, installed)
  notify({
    type: 'success',
    title: 'Java instalado',
    message:
      chosen !== null
        ? `${chosen.providerLabel} ${chosen.version} ya está disponible.`
        : 'Ya puedes elegirlo como Java del juego.',
  })
  if (chosen !== null) {
    for (const listener of installListeners) {
      listener(chosen)
    }
  }
}

// Instalación devuelta por el evento (si no vino, la primera de la lista).
function pickInstallation(raw: unknown, installed: JavaInstallation[]): JavaInstallation | null {
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as Partial<JavaInstallation>
    if (typeof record.id === 'string' && record.id !== '') {
      return installed.find((entry) => entry.id === record.id) ?? null
    }
  }
  return installed[0] ?? null
}
