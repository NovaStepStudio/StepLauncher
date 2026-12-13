// Lógica de la tarjeta de un resultado de Modrinth.
// Solo muestra datos; la instalación sigue pendiente de cablear el flujo de
// descarga, así que avisa de que aún no está disponible.
import { computed } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import { useDominantColor } from '@/Common/Components/DominantColor/DominantColor'
import { MOD_CATEGORY_LABELS, type ModCategory, type ModItem } from '@/Mods/Types'

// Props de la tarjeta.
export interface ModCardProps {
  // Mod de Modrinth a mostrar.
  mod: ModItem
  // Densidad: grilla (vertical) o fila (horizontal).
  layout?: 'grid' | 'rows'
}

// Composable de la tarjeta.
export function useModCard(props: ModCardProps) {
  // Inicial del título cuando el proyecto no tiene icono.
  const initial = computed<string>(() => props.mod.title.charAt(0).toUpperCase())

  // Etiqueta legible de la categoría.
  const categoryLabel = computed<string>(
    () => MOD_CATEGORY_LABELS[props.mod.category as ModCategory] ?? props.mod.category,
  )

  // Descargas formateadas de forma compacta (K/M).
  const downloadsLabel = computed<string>(() => {
    const value = props.mod.downloads
    if (value >= 1_000_000) {
      return `${(value / 1_000_000).toFixed(1).replace('.', ',')} M`
    }
    if (value >= 1_000) {
      return `${Math.round(value / 1_000)} K`
    }
    return String(value)
  })

  // Me gusta formateados.
  const likesLabel = computed<string>(() => {
    const value = props.mod.likes
    if (value >= 1_000) {
      return `${(value / 1_000).toFixed(1).replace('.', ',')} K`
    }
    return String(value)
  })

  // Color predominante del icono, para tintar la tarjeta suavemente.
  const { color: accent, loading: accentLoading } = useDominantColor(() => props.mod.iconUrl)

  // La tarjeta no conoce la versión/archivo exacto: se abre el detalle
  // para elegir la versión a instalar.
  function install(): void {
    notify({
      type: 'info',
      title: 'Elige una versión',
      message: `Abre el detalle de «${props.mod.title}» y pulsa "Instalar" en la pestaña Versiones.`,
    })
    // El consumidor recibe la misma señal que "Ver más".
    // (La emisión la hace el .vue asociando el clic a view-more.)
  }

  return { categoryLabel, downloadsLabel, likesLabel, initial, accent, accentLoading, install }
}
