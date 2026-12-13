// Lógica de la pestaña "Más" del detalle de una instancia.
// Mantenimiento y zona de peligro, todo autocontenido: abrir la carpeta,
// crear un respaldo zip, clonar la instancia, verificar la integridad de
// sus versiones y borrarla. Solo necesita el nombre, así que no ata al
// padre (que puede recargar la ficha mientras esto trabaja).
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  backupGameInstance,
  cancelGameInstanceVerify,
  cloneGameInstance,
  deleteGameInstance,
  gameInstanceVerifyStatus,
  getGameInstance,
  startGameInstanceVerify,
  updateGameInstanceConfig,
  verifyGameInstance,
  type InstanceVerifyResult,
  type InstanceVerifyState,
} from '@/Common/NativeWails/Index'

// Props de la pestaña.
export interface InstanceMoreProps {
  // Instancia abierta.
  name: string
  // Ruta del último respaldo creado (vacía = ninguno).
  backupPath: string
}

// Estado inicial de la verificación (idle sin backend).
const IDLE_VERIFY: InstanceVerifyState = { state: 'idle', phase: '', version: '', percent: 0, found: 0, issues: 0, error: '' }

// Crea el estado de la pestaña. Recibe los avisos ya cableados desde el .vue
// (clonado y borrado, que el padre necesita para recargar la lista).
export function useInstanceMore(
  props: InstanceMoreProps,
  emit: {
    (event: 'cloned', name: string): void
    (event: 'deleted'): void
  },
) {
  // Creando el respaldo zip.
  const backingUp = ref<boolean>(false)
  // Último respaldo creado en esta sesión.
  const backupPath = ref<string>(props.backupPath)
  // Formulario de clonado abierto.
  const cloneOpen = ref<boolean>(false)
  const cloneName = ref<string>('')
  const cloneCopyVersions = ref<boolean>(true)
  const cloneError = ref<string>('')
  const cloning = ref<boolean>(false)
  // Verificación en curso y sus resultados.
  const verifyState = ref<InstanceVerifyState>({ ...IDLE_VERIFY })
  const verifyResults = ref<InstanceVerifyResult[]>([])
  const verifyError = ref<string>('')
  let verifyTimer = 0
  // Borrado armado (pide el segundo toque).
  const confirmDelete = ref<boolean>(false)
  // Respaldo automático.
  const backupSchedule = ref<string>('off')
  const backupInterval = ref<string>('24')
  const savingBackupSchedule = ref<boolean>(false)

  // Verificando ahora mismo (barra en vivo).
  const verifying = computed<boolean>(() => verifyState.value.state === 'verifying')
  // Resumen de la verificación para el titular.
  const verifySummary = computed<string>(() => {
    const state = verifyState.value
    if (state.state === 'verifying') {
      return `Verificando${state.version !== '' ? ` ${state.version}` : ''}… ${state.percent} %`
    }
    if (state.state === 'done') {
      return `Verificación completa: ${state.found} versiones, ${state.issues} problemas.`
    }
    if (state.state === 'cancelled') {
      return 'Verificación detenida.'
    }
    if (state.state === 'error') {
      return `No se pudo verificar${state.error !== '' ? `: ${state.error}` : '.'}`
    }
    return 'Sin verificar en esta sesión.'
  })

  // Texto legible de un tipo de problema de integridad.
  function issueText(issue: { type: string; file: string; message: string }): string {
    return `${issue.file !== '' ? `${issue.file}: ` : ''}${issue.message !== '' ? issue.message : issue.type}`
  }

  // Crea un respaldo zip de la instancia.
  async function backup(): Promise<void> {
    if (backingUp.value) {
      return
    }
    backingUp.value = true
    try {
      const done = await backupGameInstance(props.name)
      if (done.path === null) {
        notify({ type: 'danger', title: 'No se pudo respaldar', message: done.error ?? 'Inténtalo de nuevo.' })
        return
      }
      backupPath.value = done.path
      notify({ type: 'success', title: 'Respaldo creado', message: done.path })
    } finally {
      backingUp.value = false
    }
  }

  // Abre el formulario de clonado con un nombre sugerido.
  function openClone(): void {
    cloneName.value = `${props.name}-copia`
    cloneCopyVersions.value = true
    cloneError.value = ''
    confirmDelete.value = false
    cloneOpen.value = true
  }

  // Cierra el clonado sin clonar.
  function cancelClone(): void {
    cloneOpen.value = false
    cloneError.value = ''
  }

  // Guarda la planificación de respaldos automáticos.
  async function saveBackupSchedule(): Promise<void> {
    if (savingBackupSchedule.value) {
      return
    }
    savingBackupSchedule.value = true
    try {
      const failure = await updateGameInstanceConfig(props.name, {
        version: '',
        javaExec: '',
        minRam: null,
        maxRam: null,
        useOfficialJava: null,
        fullscreen: null,
        customResolution: null,
        resWidth: null,
        resHeight: null,
        javaArgs: null,
        gameArgs: null,
        serverAddress: '',
        serverPort: null,
        detailedLogs: null,
        backupSchedule: backupSchedule.value,
        backupInterval: backupSchedule.value === 'hours' || backupSchedule.value === 'days' ? Math.max(1, Number.parseInt(backupInterval.value, 10) || 1) : null,
      })
      if (failure !== null) {
        notify({ type: 'danger', title: 'No se pudo guardar', message: failure })
        return
      }
      notify({ type: 'success', title: 'Respaldo automático', message: backupSchedule.value })
    } finally {
      savingBackupSchedule.value = false
    }
  }

  // Clona la instancia.
  async function submitClone(): Promise<void> {
    const target = cloneName.value.trim()
    if (target === '') {
      cloneError.value = 'El clon necesita un nombre.'
      return
    }
    cloneError.value = ''
    cloning.value = true
    try {
      const failure = await cloneGameInstance(props.name, target, cloneCopyVersions.value)
      if (failure !== null) {
        cloneError.value = failure.includes('already exists') ? 'Ya existe una instancia con ese nombre.' : failure
        return
      }
      cloneOpen.value = false
      notify({ type: 'success', title: 'Instancia clonada', message: target })
      emit('cloned', target)
    } finally {
      cloning.value = false
    }
  }

  // Arranca la verificación asíncrona con su progreso vivo.
  async function startVerify(): Promise<void> {
    verifyError.value = ''
    const failure = await startGameInstanceVerify(props.name)
    if (failure !== null) {
      verifyError.value = failure
      return
    }
    verifyResults.value = []
    stopVerifyPoll()
    verifyTimer = window.setInterval(() => {
      void pollVerify()
    }, 1000)
    void pollVerify()
  }

  // Lee el progreso (al terminar trae el detalle de problemas).
  async function pollVerify(): Promise<void> {
    const status = await gameInstanceVerifyStatus(props.name)
    verifyState.value = status
    if (status.state !== 'verifying') {
      stopVerifyPoll()
      if (status.state === 'done' || status.state === 'error') {
        verifyResults.value = await verifyGameInstance(props.name)
      }
    }
  }

  // Para el seguimiento de la verificación.
  function stopVerifyPoll(): void {
    if (verifyTimer !== 0) {
      window.clearInterval(verifyTimer)
      verifyTimer = 0
    }
  }

  // Cancela la verificación en curso.
  async function cancelVerify(): Promise<void> {
    await cancelGameInstanceVerify(props.name)
    void pollVerify()
  }

  // Borra en dos toques (el primero arma, el segundo confirma).
  async function remove(): Promise<void> {
    if (!confirmDelete.value) {
      confirmDelete.value = true
      return
    }
    confirmDelete.value = false
    const ok = await deleteGameInstance(props.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar la instancia.' })
      return
    }
    notify({ type: 'success', title: 'Instancia borrada', message: props.name })
    emit('deleted')
  }

  // Si la pestaña se desmonta, para el sondeo de la verificación.
  onMounted(() => {
    void (async () => {
      const detail = await getGameInstance(props.name)
      if (detail !== null) {
        backupSchedule.value = detail.settings.backupSchedule.trim() !== '' ? detail.settings.backupSchedule : 'off'
        backupInterval.value = detail.settings.backupInterval !== null ? String(detail.settings.backupInterval) : '24'
      }
    })()
  })

  onUnmounted(() => {
    stopVerifyPoll()
  })

  return {
    backingUp,
    backupPath,
    backupSchedule,
    backupInterval,
    savingBackupSchedule,
    cloneOpen,
    cloneName,
    cloneCopyVersions,
    cloneError,
    cloning,
    verifyState,
    verifyResults,
    verifyError,
    verifying,
    verifySummary,
    confirmDelete,
    issueText,
    backup,
    openClone,
    cancelClone,
    submitClone,
    saveBackupSchedule,
    startVerify,
    cancelVerify,
    remove,
  }
}