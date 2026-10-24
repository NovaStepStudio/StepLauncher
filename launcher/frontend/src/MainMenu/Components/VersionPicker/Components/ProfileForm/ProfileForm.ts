// Lógica del formulario de perfiles de juego (crear y editar).
// Crea en launcher_profiles.json con lo que el backend acepta por perfil:
// nombre, icono (preset o imagen propia del disco), versión a jugar,
// carpeta de juego, java y resolución. El modloader no se elige en el menú:
// al editar se conserva el guardado. El nombre es la clave y no se renombra
// al editar. Los textos van en la plantilla.
import { computed, ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import {
  createGameProfile,
  pickGameDirectory,
  pickJavaExecutable,
  updateGameProfile,
  type GameProfile,
  type ProfileDraft,
} from '@/Common/NativeWails/Index'
import { useVersionSelection } from '../../../VersionSelector/VersionSelection'
import minecraftIcon from '../../../../../../assets/icons/minecraft.webp'
import forgeIcon from '../../../../../../assets/icons/forge.webp'
import fabricIcon from '../../../../../../assets/icons/fabric.webp'
import quiltIcon from '../../../../../../assets/icons/quilt.webp'
import neoforgeIcon from '../../../../../../assets/icons/neoforge.webp'
import legacyfabricIcon from '../../../../../../assets/icons/legacyfabric.webp'

// Props del formulario.
export interface ProfileFormProps {
  // Perfil a editar (nulo = crear uno nuevo).
  initial: GameProfile | null
  // Nombres ya creados (para avisar duplicados al crear).
  takenNames: string[]
}

// Icono elegible del perfil (vacío = por defecto).
export interface ProfileIconOption {
  id: string
  label: string
  src: string
}

// Iconos preset del perfil (los mismos del dominio Descargas, por id).
export const PROFILE_ICON_OPTIONS: ProfileIconOption[] = [
  { id: '', label: 'Por defecto', src: '' },
  { id: 'minecraft', label: 'Minecraft', src: minecraftIcon },
  { id: 'forge', label: 'Forge', src: forgeIcon },
  { id: 'fabric', label: 'Fabric', src: fabricIcon },
  { id: 'quilt', label: 'Quilt', src: quiltIcon },
  { id: 'neoforge', label: 'NeoForge', src: neoforgeIcon },
  { id: 'legacyfabric', label: 'LegacyFabric', src: legacyfabricIcon },
]

// Dice si el icono guardado es una imagen propia (data URL).
export function isCustomProfileIcon(value: string): boolean {
  return value.trim().startsWith('data:')
}

// Imagen del icono guardado (preset o imagen propia; vacío = por defecto).
export function profileIconSrc(id: string): string {
  const clean = id.trim()
  if (clean === '') {
    return ''
  }
  if (clean.startsWith('data:')) {
    return clean
  }
  return PROFILE_ICON_OPTIONS.find((option) => option.id === clean)?.src ?? ''
}

// Archivo de imagen → data URL cuadrada de 96 px (lo que guarda el perfil).
// Nulo si no es imagen válida o pesa más de 3 MB.
function fileToIconDataUrl(file: File): Promise<string | null> {
  const validType = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)
  if (!validType || file.size <= 0 || file.size > 3 * 1024 * 1024) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 96
        canvas.height = 96
        const ctx = canvas.getContext('2d')
        if (ctx === null) {
          resolve(null)
          return
        }
        const side = Math.min(img.width, img.height)
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 96, 96)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

// Entero positivo escrito a mano (vacío o inválido = 0 = global).
function parseResolution(raw: string): number {
  const clean = raw.trim()
  if (clean === '' || !/^\d+$/.test(clean)) {
    return 0
  }
  const value = Number.parseInt(clean, 10)
  return Number.isSafeInteger(value) && value > 0 && value <= 7680 ? value : 0
}

// Crea el cableado del formulario. Avisa al cerrar con lo guardado.
export function useProfileForm(
  props: ProfileFormProps,
  emitDone: (name: string, version: string) => void,
) {
  const { installed } = useVersionSelection()
  const editing = computed<boolean>(() => props.initial !== null)

  // Campos (al editar parten de lo guardado; el modloader guardado se
  // conserva sin mostrarse porque el menú no lo elige).
  const name = ref<string>(props.initial?.name ?? '')
  const icon = ref<string>(props.initial?.icon ?? '')
  const version = ref<string>(props.initial?.version ?? installed.value[0]?.id ?? '')
  const keptModLoader = (props.initial?.modLoader ?? '').trim().toLowerCase()
  const keptModLoaderVersion = (props.initial?.modLoaderVersion ?? '').trim()
  const gameDir = ref<string>(props.initial?.gameDir ?? '')
  const javaExec = ref<string>(props.initial?.javaExec ?? '')
  const javaArgs = ref<string>(props.initial?.javaArgs ?? '')
  const resWidth = ref<string>(props.initial !== null && props.initial.resWidth > 0 ? String(props.initial.resWidth) : '')
  const resHeight = ref<string>(props.initial !== null && props.initial.resHeight > 0 ? String(props.initial.resHeight) : '')
  const fullscreen = ref<boolean>(props.initial?.fullscreen ?? false)
  // Imagen propia cargada (data URL del disco, vacía = sin cargar).
  const customIconUrl = ref<string>('')
  // Error visible (vacío = sin error).
  const formError = ref<string>('')
  // Guardando en el backend o con el explorador abierto.
  const busy = ref<boolean>(false)

  // El icono elegido es una imagen propia.
  const customIcon = computed<boolean>(() => isCustomProfileIcon(icon.value))

  // Versiones instaladas para el selector (ordenadas por id).
  const versionOptions = computed<UiSelectOption[]>(() =>
    installed.value
      .slice()
      .sort((first, second) => first.id.localeCompare(second.id))
      .map((entry) => ({ value: entry.id, label: entry.id })),
  )

  // Carga la vista previa de la imagen propia.
  function refreshCustomIcon(): void {
    customIconUrl.value = isCustomProfileIcon(icon.value) ? icon.value.trim() : ''
  }

  // Elige una imagen propia como icono (se guarda en 96 px).
  async function browseIconFile(file: File | null): Promise<void> {
    if (busy.value || file === null) {
      return
    }
    busy.value = true
    try {
      const dataUrl = await fileToIconDataUrl(file)
      if (dataUrl === null) {
        formError.value = 'Esa imagen no vale (png, jpg, webp o gif de hasta 3 MB).'
        return
      }
      formError.value = ''
      icon.value = dataUrl
      customIconUrl.value = dataUrl
    } finally {
      busy.value = false
    }
  }

  // Elige la carpeta de juego con el explorador del sistema.
  async function browseGameDir(): Promise<void> {
    if (busy.value) {
      return
    }
    busy.value = true
    try {
      const picked = await pickGameDirectory()
      if (picked !== null) {
        gameDir.value = picked
      }
    } finally {
      busy.value = false
    }
  }

  // Elige el ejecutable de Java con el explorador del sistema.
  async function browseJava(): Promise<void> {
    if (busy.value) {
      return
    }
    busy.value = true
    try {
      const picked = await pickJavaExecutable()
      if (picked !== null) {
        javaExec.value = picked
      }
    } finally {
      busy.value = false
    }
  }

  // Guarda (crea o edita según el inicial).
  async function submit(): Promise<void> {
    const cleanName = name.value.trim()
    if (cleanName === '') {
      formError.value = 'El perfil necesita un nombre.'
      return
    }
    if (!editing.value && props.takenNames.some((taken) => taken === cleanName)) {
      formError.value = 'Ya existe un perfil con ese nombre.'
      return
    }
    if (version.value.trim() === '') {
      formError.value = 'Elige la versión a jugar (descarga una primero si no hay).'
      return
    }
    const width = parseResolution(resWidth.value)
    const height = parseResolution(resHeight.value)
    if ((resWidth.value.trim() !== '' && width <= 0) || (resHeight.value.trim() !== '' && height <= 0)) {
      formError.value = 'La resolución usa números enteros (p. ej. 1920 × 1080) o se deja vacía.'
      return
    }
    const draft: ProfileDraft = {
      name: cleanName,
      version: version.value.trim(),
      gameDir: gameDir.value.trim(),
      javaExec: javaExec.value.trim(),
      javaArgs: javaArgs.value.trim(),
      resWidth: width,
      resHeight: height,
      fullscreen: fullscreen.value,
      modLoader: keptModLoader,
      modLoaderVersion: keptModLoaderVersion,
      icon: icon.value.trim(),
    }
    formError.value = ''
    busy.value = true
    try {
      const failure = editing.value && props.initial !== null
        ? await updateGameProfile(props.initial.name, draft)
        : await createGameProfile(draft)
      if (failure !== null) {
        formError.value = failure.includes('already exists')
          ? 'Ya existe un perfil con ese nombre.'
          : failure
        return
      }
      emitDone(draft.name, draft.version)
    } finally {
      busy.value = false
    }
  }

  // Al editar con imagen propia se enseña su vista previa.
  refreshCustomIcon()

  return {
    editing,
    name,
    icon,
    customIcon,
    customIconUrl,
    version,
    gameDir,
    javaExec,
    javaArgs,
    resWidth,
    resHeight,
    fullscreen,
    formError,
    busy,
    versionOptions,
    iconOptions: PROFILE_ICON_OPTIONS,
    browseIconFile,
    browseGameDir,
    browseJava,
    submit,
  }
}
