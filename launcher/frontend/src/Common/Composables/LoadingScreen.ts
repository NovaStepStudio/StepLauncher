// Puerta de la pantalla de carga sobre el store de apariencia.
// Los refs y la foto del backend viven en Appearance.ts (una sola escritura
// para no pisarse con el resto de los ajustes); aquí solo se exponen los
// setters que confirman al toque, igual que el resto de la configuración.
import { ref } from 'vue'
import { applyAppearance, commitAppearance, useAppearance } from './Appearance'
import { readBackgroundFile, readVideoAsDataUri } from '@/Common/NativeWails/Index'
import type {
  IntroFont,
  IntroId,
  IntroScale,
  IntroSpacing,
  IntroWeight,
  LoaderStyle,
} from './Appearance'

export type {
  IntroFont,
  IntroId,
  IntroScale,
  IntroSpacing,
  IntroWeight,
  LoaderStyle,
} from './Appearance'

export function useLoadingScreen() {
  const appearance = useAppearance()

  // Medios resueltos de la pantalla de carga (data URI / URL servida). Se
  // leen de la ruta guardada al confirmar y al arrancar; vacío = sin archivo.
  const introVideoSrc = ref<string>('')
  const introBgImageSrc = ref<string>('')

  // Resuelve la animación y el fondo guardados a URLs usables por el <video> y
  // el fondo del bootstrap. La animación (MP4/WEBM/GIF) va por data URI y la
  // imagen de fondo por readBackgroundFile (data URI en Android, /bgfile/ en
  // escritorio). Siempre resuelve: un fallo deja el medio vacío.
  async function resolveIntroMedia(): Promise<void> {
    const [video, image] = await Promise.all([
      readVideoAsDataUri(appearance.introVideoPath.value),
      readBackgroundFile(appearance.introBgImagePath.value),
    ])
    introVideoSrc.value = video ?? ''
    introBgImageSrc.value = image ?? ''
    applyIntroBackground()
  }

  // Publica (o quita) la imagen de fondo del bootstrap como variable global.
  function applyIntroBackground(): void {
    if (typeof document === 'undefined') {
      return
    }
    const style = document.documentElement.style
    if (introBgImageSrc.value === '') {
      style.removeProperty('--sl-intro-bg-image')
    } else {
      style.setProperty('--sl-intro-bg-image', `url("${introBgImageSrc.value}")`)
    }
  }

  // Elige la animación de carga (ruta relativa importada; vacío = quitar).
  // Opacidad del fondo y la animación: previsualiza al arrastrar y guarda al
  // soltar, igual que los colores y los deslizadores de Apariencia.
  function previewMediaOpacity(value: number): void {
    appearance.introMediaOpacity.value = Math.min(100, Math.max(0, Math.round(value)))
    applyAppearance()
  }

  function commitMediaOpacity(): void {
    commitAppearance()
  }

  // Ocultar la intro central: guarda al toque, como los interruptores.
  function setCentralHidden(value: boolean): void {
    appearance.introCentralHidden.value = value
    commitAppearance()
  }

  function setIntroVideo(path: string): void {
    appearance.introVideoPath.value = path
    commitAppearance()
    void resolveIntroMedia()
  }

  // Elige la imagen de fondo del bootstrap (vacío = color sólido de la intro).
  function setIntroBgImage(path: string): void {
    appearance.introBgImagePath.value = path
    commitAppearance()
    void resolveIntroMedia()
  }

  function setIntro(id: IntroId): void {
    appearance.introId.value = id
    commitAppearance()
  }

  // Los colores previsualizan en vivo mientras se arrastra y se guardan al
  // soltar (change), igual que el resto de los campos de Apariencia.
  function previewAccent(value: string): void {
    appearance.introAccent.value = value
    applyAppearance()
  }

  function previewBackground(value: string): void {
    appearance.introBackground.value = value
    applyAppearance()
  }

  function previewSurface(value: string): void {
    appearance.introSurface.value = value
    applyAppearance()
  }

  function commitColor(): void {
    commitAppearance()
  }

  function setAccent(value: string): void {
    appearance.introAccent.value = value
    commitAppearance()
  }

  function setBackground(value: string): void {
    appearance.introBackground.value = value
    commitAppearance()
  }

  function setSurface(value: string): void {
    appearance.introSurface.value = value
    commitAppearance()
  }

  function setFont(value: IntroFont): void {
    appearance.introFont.value = value
    commitAppearance()
  }

  function setWeight(value: IntroWeight): void {
    appearance.introWeight.value = value
    commitAppearance()
  }

  function setSpacing(value: IntroSpacing): void {
    appearance.introSpacing.value = value
    commitAppearance()
  }

  function setScale(value: IntroScale): void {
    appearance.introScale.value = value
    commitAppearance()
  }

  function setLoader(value: LoaderStyle): void {
    appearance.loaderStyle.value = value
    commitAppearance()
  }

  return {
    introId: appearance.introId,
    accent: appearance.introAccent,
    background: appearance.introBackground,
    surface: appearance.introSurface,
    font: appearance.introFont,
    weight: appearance.introWeight,
    spacing: appearance.introSpacing,
    scale: appearance.introScale,
    loader: appearance.loaderStyle,
    introVideoPath: appearance.introVideoPath,
    introBgImagePath: appearance.introBgImagePath,
    mediaOpacity: appearance.introMediaOpacity,
    centralHidden: appearance.introCentralHidden,
    previewMediaOpacity,
    commitMediaOpacity,
    setCentralHidden,
    introVideoSrc,
    introBgImageSrc,
    resolveIntroMedia,
    setIntroVideo,
    setIntroBgImage,
    setIntro,
    previewAccent,
    previewBackground,
    previewSurface,
    commitColor,
    setAccent,
    setBackground,
    setSurface,
    setFont,
    setWeight,
    setSpacing,
    setScale,
    setLoader,
  }
}
