// Lógica de la pestaña "Ajustes" del detalle de una instancia.
// Solo el lanzamiento: qué Java usar, cuánta memoria, pantalla, argumentos
// y servidor. Los datos de la instancia (nombre visible, descripción,
// grupo, etiquetas, icono y fondo) NO viven aquí: se editan con el lápiz
// del héroe, que es donde se ve la tarjeta. Así cada opción está en un
// único sitio y no hay que buscarla.
// El formulario es local: se abre con lo guardado y al guardar avisa al
// padre, que es quien escribe (la versión a jugar la fija el padre).
import { computed, ref, watch } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { InstanceLaunchSettings } from '@/Common/NativeWails/Index'
import type { InstanceLaunchFields } from '../../Types'

// Props de la pestaña.
export interface InstanceLaunchProps {
  // Config guardada de la instancia (vacíos y nulos = heredar lo global).
  settings: InstanceLaunchSettings
  // Guardando en el backend.
  saving: boolean
}

// Triestados de la config (nulo = heredar lo global).
const TRI_OPTIONS: UiSelectOption[] = [
  { value: 'inherit', label: 'Heredar lo global' },
  { value: 'yes', label: 'Sí' },
  { value: 'no', label: 'No' },
]

// Triestado → booleano o nulo.
function triToBool(value: string): boolean | null {
  if (value === 'yes') {
    return true
  }
  if (value === 'no') {
    return false
  }
  return null
}

// Booleano o nulo → triestado.
function boolToTri(value: boolean | null): string {
  if (value === true) {
    return 'yes'
  }
  if (value === false) {
    return 'no'
  }
  return 'inherit'
}

// Número positivo o nulo (vacío o inválido = heredar).
function parsePositive(raw: string): number | null {
  const clean = raw.trim()
  if (clean === '' || !/^\d+$/.test(clean)) {
    return null
  }
  const value = Number.parseInt(clean, 10)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

// Texto con espacios → lista (vacío = heredar lo global).
function splitArgs(raw: string): string[] | null {
  const list = raw.split(/\s+/).map((part) => part.trim()).filter((part) => part !== '')
  return list.length > 0 ? list : null
}

// Crea el estado de la pestaña. Recibe los avisos ya cableados desde el .vue
// (guardar y restablecer).
export function useInstanceLaunch(
  props: InstanceLaunchProps,
  emit: {
    (event: 'save', fields: InstanceLaunchFields): void
    (event: 'reset'): void
  },
) {
  // Borrador del formulario.
  const javaExec = ref<string>('')
  const minRam = ref<string>('')
  const maxRam = ref<string>('')
  const useOfficialJava = ref<string>('inherit')
  const fullscreen = ref<string>('inherit')
  const customResolution = ref<string>('inherit')
  const resWidth = ref<string>('')
  const resHeight = ref<string>('')
  const javaArgs = ref<string>('')
  const gameArgs = ref<string>('')
  const serverAddress = ref<string>('')
  const serverPort = ref<string>('')
  const detailedLogs = ref<string>('inherit')
  // Aviso local: falta memoria coherente o faltan alto y ancho.
  const formNotice = ref<string>('')

  // Puso algo propio (para poder ofrecer «volver a los globales»).
  const hasOverrides = computed<boolean>(() =>
    javaExec.value.trim() !== '' ||
    minRam.value.trim() !== '' ||
    maxRam.value.trim() !== '' ||
    useOfficialJava.value !== 'inherit' ||
    fullscreen.value !== 'inherit' ||
    customResolution.value !== 'inherit' ||
    resWidth.value.trim() !== '' ||
    resHeight.value.trim() !== '' ||
    javaArgs.value.trim() !== '' ||
    gameArgs.value.trim() !== '' ||
    serverAddress.value.trim() !== '' ||
    serverPort.value.trim() !== '' ||
    detailedLogs.value !== 'inherit',
  )

  // Pone el formulario con lo guardado.
  function fill(settings: InstanceLaunchSettings): void {
    javaExec.value = settings.javaExec
    minRam.value = settings.minRam !== null ? String(settings.minRam) : ''
    maxRam.value = settings.maxRam !== null ? String(settings.maxRam) : ''
    useOfficialJava.value = boolToTri(settings.useOfficialJava)
    fullscreen.value = boolToTri(settings.fullscreen)
    customResolution.value = boolToTri(settings.customResolution)
    resWidth.value = settings.resWidth !== null ? String(settings.resWidth) : ''
    resHeight.value = settings.resHeight !== null ? String(settings.resHeight) : ''
    javaArgs.value = settings.javaArgs.join(' ')
    gameArgs.value = settings.gameArgs.join(' ')
    serverAddress.value = settings.serverAddress
    serverPort.value = settings.serverPort !== null ? String(settings.serverPort) : ''
    detailedLogs.value = boolToTri(settings.detailedLogs)
    formNotice.value = ''
  }

  // Avisa si algo no cuadra antes de escribir.
  function validate(): boolean {
    formNotice.value = ''
    const low = parsePositive(minRam.value)
    const high = parsePositive(maxRam.value)
    if (low !== null && high !== null && low > high) {
      formNotice.value = 'La RAM mínima no puede ser mayor que la máxima.'
      return false
    }
    if (customResolution.value === 'yes' && (resWidth.value.trim() === '' || resHeight.value.trim() === '')) {
      formNotice.value = 'Pon el ancho y el alto, o vuelve a heredar la resolución.'
      return false
    }
    if (serverPort.value.trim() !== '' && !/^\d+$/.test(serverPort.value.trim())) {
      formNotice.value = 'El puerto tiene que ser un número.'
      return false
    }
    return true
  }

  // Devuelve el borrador de campos (la versión la pone el padre).
  function toFields(): InstanceLaunchFields {
    return {
      javaExec: javaExec.value.trim(),
      minRam: parsePositive(minRam.value),
      maxRam: parsePositive(maxRam.value),
      useOfficialJava: triToBool(useOfficialJava.value),
      fullscreen: triToBool(fullscreen.value),
      customResolution: triToBool(customResolution.value),
      resWidth: parsePositive(resWidth.value),
      resHeight: parsePositive(resHeight.value),
      javaArgs: splitArgs(javaArgs.value),
      gameArgs: splitArgs(gameArgs.value),
      serverAddress: serverAddress.value.trim(),
      serverPort: parsePositive(serverPort.value),
      detailedLogs: triToBool(detailedLogs.value),
    }
  }

  // Valida y avisa al padre para que guarde.
  function submit(): void {
    if (props.saving || !validate()) {
      return
    }
    emit('save', toFields())
  }

  // Vacía todo lo propio para que vuelva a mandar lo global.
  function reset(): void {
    if (props.saving) {
      return
    }
    fill({
      version: props.settings.version,
      javaExec: '',
      minRam: null,
      maxRam: null,
      useOfficialJava: null,
      fullscreen: null,
      customResolution: null,
      resWidth: null,
      resHeight: null,
      javaArgs: [],
      gameArgs: [],
      serverAddress: '',
      serverPort: null,
      detailedLogs: null,
    })
    emit('reset')
  }

  // Si la ficha cambia desde fuera, el formulario se resincroniza.
  watch(() => props.settings, () => fill(props.settings), { immediate: true, deep: true })

  return {
    javaExec,
    minRam,
    maxRam,
    useOfficialJava,
    fullscreen,
    customResolution,
    resWidth,
    resHeight,
    javaArgs,
    gameArgs,
    serverAddress,
    serverPort,
    detailedLogs,
    formNotice,
    hasOverrides,
    triOptions: TRI_OPTIONS,
    submit,
    reset,
  }
}