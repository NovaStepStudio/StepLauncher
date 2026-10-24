// Paletas de colores predefinidas del paso de Personalización.
// Cada paleta es un juego COMPLETO y coherente de colores planos. Al elegir
// una se escriben todos a la vez sobre la tienda de Apariencia y se publican
// en vivo, así que el launcher real que hay detrás cambia al instante.
//
// Reglas de construcción (importantes para que no se vea feo en los paneles):
//   1. `surface` es la capa base de paneles, tarjetas sueltas y diálogos. Va
//      entre `background` y `surface2`: si se escurre demasiado, los grupos y
//      listas (que usan `surface2`) se leen como un bloque plano.
//   2. `sidebar`, `modal` y `dock` son la MISMA capa base que `surface`: así
//      el menú y el modal de Ajustes se leen como la misma familia y el
//      `--sl-panel-bg` derivado noHighlightsa gris neutro dentro del tema.
//   3. La escalera de luminosidad es siempre: background < surface < surface2
//      < surface3 < border < borderStrong. Si un paso no sube, algo se apaga.
//   4. `faint` es texto sobre fondo: necesita contraste real con `background`.
// Los valores salen de estas mismas reglas, no de ojo: por eso ningún panel
// queda descolgado ni con los grupos fundidos con el fondo del modal.
import { commitAppearance, useAppearance } from '@/Common/Composables/Appearance'

// Paleta completa (los mismos colores que guarda la apariencia).
export interface WelcomePalette {
  id: string
  name: string
  // Acento (botones, interruptores y controles).
  accent: string
  // Fondo de la ventana (la capa más profunda).
  background: string
  // Superficie base: paneles, tarjetas sueltas, diálogos y menús.
  surface: string
  // Superficie elevada: grupos, listas, tarjetas con contenido.
  surface2: string
  // Superficie de control: campos, interruptores y barras.
  surface3: string
  // Bordes y texto tenue.
  border: string
  borderStrong: string
  faint: string
  // Estado de error.
  danger: string
}

// Paletas listas para elegir. Todas son oscuras y planas (sin degradados):
// el acento es el único color vivo y lo usa la interfaz por igual.
export const WELCOME_PALETTES: WelcomePalette[] = [
  {
    id: 'graphite',
    name: 'Grafito',
    accent: '#e8eaf0',
    background: '#0a0a0b',
    surface: '#131315',
    surface2: '#1c1c20',
    surface3: '#28282e',
    border: '#2e343d',
    borderStrong: '#3a414c',
    faint: '#6b7280',
    danger: '#e05656',
  },
  {
    id: 'midnight',
    name: 'Medianoche',
    accent: '#5aa9e6',
    background: '#070a10',
    surface: '#101722',
    surface2: '#18202d',
    surface3: '#222b3a',
    border: '#2c3748',
    borderStrong: '#3d4b61',
    faint: '#71809a',
    danger: '#e05656',
  },
  {
    id: 'forest',
    name: 'Bosque',
    accent: '#62c370',
    background: '#060b08',
    surface: '#0f1712',
    surface2: '#16201a',
    surface3: '#1f2b23',
    border: '#28352c',
    borderStrong: '#3a4b3f',
    faint: '#6b8073',
    danger: '#e05656',
  },
  {
    id: 'amethyst',
    name: 'Amatista',
    accent: '#a371f7',
    background: '#0a070f',
    surface: '#150f20',
    surface2: '#1e1729',
    surface3: '#2a2039',
    border: '#332742',
    borderStrong: '#443458',
    faint: '#7d6f96',
    danger: '#e05656',
  },
  {
    id: 'ember',
    name: 'Brasa',
    accent: '#e8833c',
    background: '#0e0906',
    surface: '#1a120d',
    surface2: '#241a13',
    surface3: '#30231a',
    border: '#3a2a20',
    borderStrong: '#4d382b',
    faint: '#8c7059',
    danger: '#e05656',
  },
  {
    id: 'rose',
    name: 'Rosa',
    accent: '#ec6fa8',
    background: '#0f0709',
    surface: '#1b1014',
    surface2: '#25171d',
    surface3: '#322027',
    border: '#3d2933',
    borderStrong: '#513845',
    faint: '#96707e',
    danger: '#e05656',
  },
]

// Escribe una paleta entera en la tienda de apariencia y la publica en vivo.
// Persiste al toque (commitAppearance), como el resto de la apariencia.
// Las zonas (sidebar/modal/dock) toman la MISMA superficie base: así el menú,
// el dock y los paneles comparten familia y no queda un gris neutro flotando
// en `--sl-panel-bg` dentro del tema.
export function applyPalette(palette: WelcomePalette): void {
  const appearance = useAppearance()
  appearance.accent.value = palette.accent
  appearance.plain.value = {
    ...appearance.plain.value,
    background: palette.background,
    surface: palette.surface,
    surface2: palette.surface2,
    surface3: palette.surface3,
    border: palette.border,
    borderStrong: palette.borderStrong,
    faint: palette.faint,
    danger: palette.danger,
  }
  appearance.sidebar.value = palette.surface
  appearance.modal.value = palette.surface
  appearance.dock.value = palette.surface
  commitAppearance()
}

// Compara los colores de la tienda con los de una paleta. Solo mira acento y
// fondo: si esos dos coinciden, la paleta está activa aunque el usuario haya
// retocado algún tono suelto después.
export function isPaletteActive(palette: WelcomePalette): boolean {
  const appearance = useAppearance()
  if (appearance.accent.value.toLowerCase() !== palette.accent.toLowerCase()) {
    return false
  }
  return (appearance.plain.value['background'] ?? '').toLowerCase() === palette.background.toLowerCase()
}