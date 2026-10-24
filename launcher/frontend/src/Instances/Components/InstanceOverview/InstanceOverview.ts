// Lógica de la pestaña "Jugar" del detalle de una instancia.
// Solo compone lo que ya vive en el padre: la versión a jugar, el botón y las
// cifras del resumen. Nada más: si un dato necesita explicarse, su explicación
// va en el sitio donde se usa, no en un bloque aparte.
import { computed } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { InstalledInstanceLoader } from '@/Common/NativeWails/Index'
import { formatBackendDate, formatPlayTime } from '../../Format'

// Props de la pestaña.
export interface InstanceOverviewProps {
  // Versiones dentro de la instancia.
  versions: string[]
  // Versión configurada para jugar (vacía = sin fijar).
  playVersion: string
  // Bloqueos del botón (lanzando o descargando la versión elegida).
  playLabel: string
  playDisabled: boolean
  // Aviso de descarga viva de la versión elegida.
  busyHint: string
  // Mods y capturas instalados.
  modsCount: number
  shotsCount: number
  // Modloader instalado (nulo = vainilla).
  loader: InstalledInstanceLoader | null
  // Tiempo jugado y última sesión (texto del backend).
  playTime: number
  lastPlayed: string
}

// Crea el estado de la pestaña.
export function useInstanceOverview(props: InstanceOverviewProps) {
  // Opciones de la versión a jugar (la que se descarga va marcada).
  const playOptions = computed<UiSelectOption[]>(() =>
    props.versions.map((entry) => ({ value: entry, label: entry })),
  )

  // Etiqueta del modloader instalado (vacía = vainilla).
  const loaderLabel = computed<string>(() =>
    props.loader !== null && props.loader.loader !== ''
      ? `${props.loader.loader} ${props.loader.loaderVersion}`.trim()
      : 'Vainilla',
  )

  // Minecraft al que se instaló el modloader.
  const loaderMcLabel = computed<string>(() => props.loader?.mcVersion ?? '')

  // Cifras del resumen, en el orden en que se pintan.
  const stats = computed<{ value: string; label: string }[]>(() => [
    { value: String(props.versions.length), label: props.versions.length === 1 ? 'Versión' : 'Versiones' },
    { value: loaderLabel.value, label: 'Modloader' },
    { value: String(props.modsCount), label: props.modsCount === 1 ? 'Mod' : 'Mods' },
    { value: String(props.shotsCount), label: props.shotsCount === 1 ? 'Captura' : 'Capturas' },
    { value: formatPlayTime(props.playTime), label: 'Tiempo jugado' },
    { value: formatBackendDate(props.lastPlayed) !== '' ? formatBackendDate(props.lastPlayed) : '—', label: 'Última vez' },
  ])

  return {
    playOptions,
    loaderLabel,
    loaderMcLabel,
    stats,
  }
}