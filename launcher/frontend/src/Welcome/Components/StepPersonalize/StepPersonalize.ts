// Lógica del paso de Personalización.
// Aquí NO hay ninguna maqueta ni vista previa: el launcher real va montado
// detrás del panel translúcido, así que cada cambio se ve solo en él. Por eso
// todo se publica en vivo con applyAppearance y se persiste al confirmar
// (interruptores al tocar, deslizadores y color al soltar/cerrar).
import { useAppearance, applyAppearance, commitAppearance } from '@/Common/Composables/Appearance'
import { WELCOME_STEPS } from '../../Types'
import { WELCOME_PALETTES, applyPalette, isPaletteActive, type WelcomePalette } from '../../Palettes'

// Paleta con sus muestras para pintar (el acento y tres planos de la interfaz).
interface PaletteOption extends WelcomePalette {
  dots: string[]
}

// Prepara una paleta con las muestras de color que se pintan en su botón.
// Las cuatro son representative del ramp real: acento, control, superficie
// base y fondo (en ese orden, como se leen de fuera hacia dentro).
function toOption(palette: WelcomePalette): PaletteOption {
  return {
    ...palette,
    dots: [palette.accent, palette.surface3, palette.surface, palette.background],
  }
}

export function useStepPersonalize() {
  // Cabecera del paso (mismo catálogo que el grafo de pasos).
  const meta = WELCOME_STEPS.find((entry) => entry.id === 'personalize') ?? WELCOME_STEPS[0]

  // Preferencia global de apariencia (la comparte toda la app).
  const appearance = useAppearance()
  // Interruptores del paso (refs de la tienda: la plantilla los desenvuelve).
  const animations = appearance.animations
  const wave = appearance.wave
  const shadows = appearance.shadows
  // Acento y velocidad, listos para el v-model de los campos.
  const accent = appearance.accent
  const animSpeed = appearance.animSpeed

  // Paletas con sus muestras.
  const palettes = WELCOME_PALETTES.map(toOption)

  // ¿Esta paleta es la que está puesta ahora mismo?
  function isActive(palette: WelcomePalette): boolean {
    return isPaletteActive(palette)
  }

  // Elige una paleta entera: se escribe, se publica y se guarda al toque.
  function pick(palette: WelcomePalette): void {
    applyPalette(palette)
  }

  // Interruptores: escriben y confirman al tocar (sin arrastre).
  function setFlag(key: 'animations' | 'wave' | 'shadows', value: boolean): void {
    const target = key === 'animations' ? animations : key === 'wave' ? wave : shadows
    target.value = value
    commitAppearance()
  }

  // Acento: vista previa mientras se mueve, guardado al cerrar el selector.
  function previewAccent(value: string): void {
    appearance.accent.value = value
    applyAppearance()
  }

  function commitAccent(value: string): void {
    appearance.accent.value = value
    commitAppearance()
  }

  // Velocidad: vista previa en el arrastre, guardado al soltar.
  function previewSpeed(value: number): void {
    appearance.animSpeed.value = value
    applyAppearance()
  }

  function commitSpeed(value: number): void {
    appearance.animSpeed.value = value
    commitAppearance()
  }

  return {
    meta,
    palettes,
    animations,
    wave,
    shadows,
    accent,
    animSpeed,
    isActive,
    pick,
    setFlag,
    previewAccent,
    commitAccent,
    previewSpeed,
    commitSpeed,
  }
}