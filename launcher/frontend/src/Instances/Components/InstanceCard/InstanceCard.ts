// Lógica de la tarjeta de instancia de la lista.
// Recibe la fila ya resuelta (datos del backend + arte + estado de la
// descarga en curso) y avisa qué se quiere hacer: abrirla, jugarla o
// cambiar sus marcas. No guarda estado propio.
import { computed } from 'vue'
import type { GameInstance } from '@/Common/NativeWails/Index'
import { formatPlayTime, formatRelativeDate } from '../../Format'

// Props de la tarjeta.
export interface InstanceCardProps {
  // Fila de la instancia (datos del backend).
  entry: GameInstance
  // Icono y fondo resueltos (vacío = sin imagen o aún cargando).
  iconUrl: string
  bannerUrl: string
  // Etiqueta del modloader instalado (vacía = vainilla).
  loaderLabel: string
  // La versión a jugar de la instancia (vacía = sin fijar).
  playVersion: string
  // Texto del botón de juego.
  playLabel: string
  // No se puede jugar ahora mismo.
  playDisabled: boolean
  // La instancia recibe una descarga (pinta el progreso).
  downloading: boolean
  // Progreso de esa descarga (0-100).
  downloadPercent: number
  // Vista densa (una fila) o tarjeta con fondo.
  layout: 'cards' | 'rows'
}

// Crea el estado derivado de la tarjeta.
export function useInstanceCard(props: InstanceCardProps) {
  // Título visible (el nombre de la carpeta es la clave técnica).
  const title = computed<string>(() =>
    props.entry.title.trim() !== '' ? props.entry.title : props.entry.name,
  )
  // ¿Hay título visible propio? Si no, el nombre de la carpeta hace de título y
// no se repite debajo (solo se enseña la clave cuando el título es otro).
  const usesKeyAsTitle = computed<boolean>(() => props.entry.title.trim() === '')

  // Etiquetas que se enseñan (las cuatro primeras; el resto va como "+n").
  const visibleTags = computed<string[]>(() => props.entry.tags.slice(0, 3))
  // Etiquetas que se esconden detrás del contador.
  const hiddenTags = computed<number>(() => Math.max(0, props.entry.tags.length - visibleTags.value.length))

  // Etiqueta de versiones de la instancia.
  const versionsLabel = computed<string>(() =>
    `${props.entry.versions.length} ${props.entry.versions.length === 1 ? 'versión' : 'versiones'}`,
  )

  // Tiempo jugado de la instancia.
  const playTimeLabel = computed<string>(() => formatPlayTime(props.entry.playTime))

  // Última sesión ("Hoy", "Ayer", "Hace 3 días"; vacío = nunca jugada).
  const lastPlayedLabel = computed<string>(() => formatRelativeDate(props.entry.lastPlayed))

  // Marcas de la cabecera (fijada y favorita van arriba a la derecha).
  function flagLabel(kind: 'favorite' | 'pinned'): string {
    const on = kind === 'favorite' ? props.entry.favorite : props.entry.pinned
    const name = title.value
    if (kind === 'favorite') {
      return on ? `Quitar ${name} de favoritas` : `Marcar ${name} favorita`
    }
    return on ? `Soltar ${name}` : `Fijar ${name} arriba`
  }

  // Título emergente de una marca.
  function flagTitle(kind: 'favorite' | 'pinned'): string {
    const on = kind === 'favorite' ? props.entry.favorite : props.entry.pinned
    return kind === 'favorite'
      ? (on ? 'Favorita (toca para quitar)' : 'Marcar favorita')
      : (on ? 'Fijada (toca para soltar)' : 'Fijar arriba')
  }

  return {
    title,
    usesKeyAsTitle,
    visibleTags,
    hiddenTags,
    versionsLabel,
    playTimeLabel,
    lastPlayedLabel,
    flagLabel,
    flagTitle,
  }
}