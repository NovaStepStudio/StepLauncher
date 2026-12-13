// Lógica del banco de pruebas de intros. La intro, colores y tipografía viven
// en el composable LoadingScreen; la animación y el fondo sí se guardan en
// launcher_config.json al elegirlos.
import { computed, onMounted, ref, watch } from 'vue'
import { INTRO_REGISTRY, findIntro } from '@/Bootstrap/Registry'
import { baseFileName, pickNativeBackground } from '@/Settings/SettingsBackend'
import { notify } from '@/Common/Components/Ui/Index'
import {
  useLoadingScreen,
  type IntroFont,
  type IntroScale,
  type IntroSpacing,
  type IntroWeight,
  type LoaderStyle,
} from '@/Common/Composables/LoadingScreen'

const FONT_OPTIONS: readonly { value: IntroFont; label: string }[] = [
  { value: 'launcher', label: 'La del launcher' },
  { value: 'launcherSecondary', label: 'Launcher secundaria' },
  { value: 'sans', label: 'Sans' },
  { value: 'display', label: 'Display' },
  { value: 'serif', label: 'Serif' },
  { value: 'mono', label: 'Mono' },
]

const WEIGHT_OPTIONS: readonly { value: IntroWeight; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'bold', label: 'Negrita' },
  { value: 'black', label: 'Extra' },
]

const SPACING_OPTIONS: readonly { value: IntroSpacing; label: string }[] = [
  { value: 'tight', label: 'Compacto' },
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'Abierto' },
]

const SCALE_OPTIONS: readonly { value: IntroScale; label: string }[] = [
  { value: 'small', label: 'Pequeño' },
  { value: 'medium', label: 'Mediano' },
  { value: 'large', label: 'Grande' },
]

const LOADER_OPTIONS: readonly { value: LoaderStyle; label: string }[] = [
  { value: 'bar', label: 'Barra' },
  { value: 'dots', label: 'Puntos' },
  { value: 'orbit', label: 'Órbita' },
  { value: 'pulse', label: 'Pulso' },
]

export function useLoadingScreenEditor() {
  const screen = useLoadingScreen()
  const playing = ref<boolean>(false)
  const playKey = ref<number>(0)
  const currentIntro = computed(() => findIntro(screen.introId.value).component)
  const introVideoIsGif = computed<boolean>(
    () =>
      screen.introVideoSrc.value.startsWith('data:image/gif') ||
      /\.gif$/i.test(screen.introVideoPath.value),
  )

  // La ruta guardada se resuelve al abrir el panel para que la vista previa ya
  // muestre la animación y el fondo elegidos.
  onMounted(() => {
    void screen.resolveIntroMedia()
  })
  // Si se restablece Apariencia (o cambia la ruta desde fuera del editor),
  // se vuelven a resolver los medios para que la vista previa no quede vieja.
  watch([screen.introVideoPath, screen.introBgImagePath], () => {
    void screen.resolveIntroMedia()
  })

  // Elige la animación de carga con el diálogo nativo (MP4/WEBM/GIF). El fallo
  // real avisa; cancelar queda en silencio. Al confirmar se guarda al toque y
  // se resuelve de nuevo para la vista previa.
  async function pickIntroVideo(): Promise<void> {
    const picked = await pickNativeBackground('video')
    if (picked.error !== null) {
      notify({ type: 'danger', title: 'No se pudo usar la animación', message: picked.error })
      return
    }
    if (picked.path === null) return
    screen.setIntroVideo(picked.path)
    notify({ type: 'success', title: 'Animación aplicada', message: 'Se usará en la pantalla de carga.' })
  }

  // Elige la imagen de fondo del bootstrap (solo se ve si no hay animación).
  async function pickIntroBgImage(): Promise<void> {
    const picked = await pickNativeBackground('image')
    if (picked.error !== null) {
      notify({ type: 'danger', title: 'No se pudo usar el fondo', message: picked.error })
      return
    }
    if (picked.path === null) return
    screen.setIntroBgImage(picked.path)
    notify({ type: 'success', title: 'Fondo aplicado', message: 'Se usará en la pantalla de carga.' })
  }

  function clearIntroVideo(): void {
    screen.setIntroVideo('')
  }

  function clearIntroBgImage(): void {
    screen.setIntroBgImage('')
  }

  // Subir la clave remonta la intro: sus temporizadores arrancan de cero.
  function play(): void {
    playKey.value += 1
    playing.value = true
  }

  function close(): void {
    playing.value = false
  }

  return {
    ...screen,
    intros: INTRO_REGISTRY,
    fontOptions: FONT_OPTIONS,
    weightOptions: WEIGHT_OPTIONS,
    spacingOptions: SPACING_OPTIONS,
    scaleOptions: SCALE_OPTIONS,
    loaderOptions: LOADER_OPTIONS,
    playing,
    playKey,
    currentIntro,
    introVideoIsGif,
    baseFileName,
    pickIntroVideo,
    pickIntroBgImage,
    clearIntroVideo,
    clearIntroBgImage,
    play,
    close,
  }
}
