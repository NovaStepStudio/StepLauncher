// Modal de instalación: elige el destino (global, instancia existente o nueva
// instancia para modpacks) antes de descargar un mod o un modpack. Cuando el
// backend empieza a trabajar, el mismo modal pasa a mostrar el progreso real
// de la sesión (fase, mensaje y porcentaje) hasta terminarla.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { listGameInstances, type GameInstance } from '@/Common/NativeWails/Index'

export type InstallDestination = 'global' | 'instance' | 'new'

// Estado visible de una instalación en curso.
export type InstallProgressState = 'working' | 'done' | 'error'

export interface InstallProgress {
  state: InstallProgressState
  // Título del contenido que se instala.
  title: string
  // Mensaje de la fase actual (lo envía el backend).
  message: string
  // Fase del backend: resolving, downloading, installing o installed.
  phase: string
  progress: number
  total: number
  // Instancia creada (solo modpacks con destino "nueva instancia").
  instance: string
  // Motivo cuando la instalación falla.
  error: string
}

export interface InstallModalPayload {
  destination: InstallDestination
  instance: string
  instanceName: string
}

export interface InstallModalProps {
  open: boolean
  title: string
  isModpack: boolean
  iconUrl?: string
  // Progreso real de la instalación (nulo = aún eligiendo destino).
  progress?: InstallProgress | null
}

// Etiqueta corta de cada fase del backend.
const PHASE_LABELS: Record<string, string> = {
  resolving: 'Preparando',
  downloading: 'Descargando',
  installing: 'Instalando',
  installed: 'Listo',
}

export function useInstallModal(
  props: InstallModalProps,
  emit: (event: 'close' | 'install', payload?: InstallModalPayload) => void,
) {
  const destination = ref<InstallDestination>('global')
  const instances = ref<GameInstance[]>([])
  const loadingInstances = ref<boolean>(false)
  const selectedInstance = ref<string>('')
  const newInstanceName = ref<string>(props.title)

  async function loadInstances(): Promise<void> {
    loadingInstances.value = true
    try {
      const list = await listGameInstances()
      instances.value = list
      if (list.length > 0 && selectedInstance.value === '') {
        selectedInstance.value = list[0].name
      }
    } catch {
      instances.value = []
    } finally {
      loadingInstances.value = false
    }
  }

  watch(
    () => props.open,
    (value) => {
      if (value) {
        destination.value = 'global'
        newInstanceName.value = props.title
        void loadInstances()
      }
    },
    { immediate: true },
  )

  // Mientras el backend trabaja no se puede cerrar el modal: el usuario está
  // viendo el progreso real de la instalación.
  const canClose = computed<boolean>(() => {
    const progress = props.progress ?? null
    return progress === null || progress.state !== 'working'
  })

  // Porcentaje visible (0 cuando aún no hay total conocido).
  const progressPercent = computed<number>(() => {
    const progress = props.progress ?? null
    if (progress === null || progress.total <= 1) {
      return 0
    }
    const value = Math.round((progress.progress / progress.total) * 100)
    return Math.max(0, Math.min(100, value))
  })

  // Sin total útil la barra es indeterminada (barrido de bloque).
  const progressIndeterminate = computed<boolean>(() => {
    const progress = props.progress ?? null
    return progress !== null && progress.state === 'working' && progress.total <= 1
  })

  const progressPhaseLabel = computed<string>(() => {
    const progress = props.progress ?? null
    if (progress === null) {
      return ''
    }
    if (progress.state === 'done') {
      return 'Listo'
    }
    if (progress.state === 'error') {
      return 'Error'
    }
    return PHASE_LABELS[progress.phase] ?? 'Trabajando'
  })

  // El destino elegido está completo antes de poder instalar.
  const canConfirm = computed<boolean>(() => {
    if (destination.value === 'instance') {
      return selectedInstance.value !== ''
    }
    if (destination.value === 'new') {
      return newInstanceName.value.trim() !== ''
    }
    return true
  })

  function confirm(): void {
    if (!canClose.value) {
      return
    }
    if (destination.value === 'instance' && selectedInstance.value === '') {
      return
    }
    if (destination.value === 'new' && newInstanceName.value.trim() === '') {
      return
    }
    emit('install', {
      destination: destination.value,
      instance: selectedInstance.value,
      instanceName: newInstanceName.value.trim(),
    } as InstallModalPayload)
  }

  function close(): void {
    if (!canClose.value) {
      return
    }
    emit('close')
  }

  // Cierre por Escape (solo cuando la instalación ya terminó o no hay una).
  function onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape' && props.open && canClose.value) {
      close()
    }
  }
  onMounted(() => {
    window.addEventListener('keydown', onKey)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onKey)
  })

  return {
    destination,
    instances,
    loadingInstances,
    selectedInstance,
    newInstanceName,
    canClose,
    canConfirm,
    progressPercent,
    progressIndeterminate,
    progressPhaseLabel,
    confirm,
    close,
  }
}
