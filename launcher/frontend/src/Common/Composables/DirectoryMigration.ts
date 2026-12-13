// Estado compartido de la mudanza de la carpeta de almacenamiento.
// Lo consume el panel de Ajustes para iniciarla y el bootstrap para servir
// de pausa mientras el backend mueve los archivos y recarga el motor. Es un
// store de módulo (una sola mudanza a la vez), con el mismo patrón que
// Apariencia o Notificaciones.
import { ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  migrateDirectory,
  onMigrationDone,
  onMigrationProgress,
} from '@/Common/NativeWails/Directory'
import { invalidateBackendCache } from '@/Settings/SettingsBackend'

const active = ref<boolean>(false)
const running = ref<boolean>(false)
const status = ref<string>('Preparando la carpeta…')
const progress = ref<number>(0)
const result = ref<boolean | null>(null)

let eventsBound = false
// Si el backend no llega a avisar (binding ausente en desarrollo, copia
// interrumpida), la pausa se cierra sola para no dejar la app atrapada.
let watchdog: number | undefined

function settle(ok: boolean, message: string): void {
  if (watchdog !== undefined) {
    window.clearTimeout(watchdog)
    watchdog = undefined
  }
  running.value = false
  result.value = ok
  if (!ok) {
    status.value = 'No se pudo cambiar la carpeta'
    notify({ type: 'danger', title: 'No se pudo mover la carpeta', message })
  }
}

function bindEvents(): void {
  if (eventsBound) return
  eventsBound = true
  onMigrationProgress((event) => {
    status.value = event.phase
    progress.value = event.percent
  })
  onMigrationDone((event) => {
    progress.value = 100
    if (event.ok) {
      settle(true, '')
      status.value = 'Carpeta aplicada'
      invalidateBackendCache()
      notify({
        type: 'success',
        title: 'Carpeta cambiada',
        message: 'Todo el contenido del launcher se movió a la nueva ubicación.',
      })
      return
    }
    settle(false, event.message !== '' ? event.message : 'La carpeta anterior se conservó.')
  })
}

export function useDirectoryMigration() {
  // Inicia la mudanza. El backend devuelve enseguida; el progreso y el
  // final llegan por eventos y alimentan la pausa del bootstrap.
  function start(mode: string, customPath: string): void {
    bindEvents()
    active.value = true
    running.value = true
    result.value = null
    progress.value = 0
    status.value = 'Preparando la carpeta…'
    watchdog = window.setTimeout(() => {
      settle(false, 'El backend no respondió; la carpeta anterior se conservó.')
    }, 90000)
    void migrateDirectory(mode, customPath).then((error) => {
      if (error === null) return
      settle(false, error)
    })
  }

  // Cierra la pausa (la llama App.vue cuando el bootstrap termina).
  function clear(): void {
    if (watchdog !== undefined) {
      window.clearTimeout(watchdog)
      watchdog = undefined
    }
    active.value = false
    result.value = null
  }

  return { active, running, status, progress, result, start, clear }
}
