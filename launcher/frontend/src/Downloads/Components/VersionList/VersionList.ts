// Lógica del explorador de versiones (filtros + filas).
// Presentacional: recibe versiones y la descarga en curso, y avisa qué se
// marca (un clic), qué se abre (doble clic o flecha) y qué se juega.
import { computed, ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { DownloadVersion, MockDownload } from '../../Types'
import { displayPercent, typeLabel, versionMeta } from '../../Downloads'

// Props del explorador.
export interface VersionListProps {
  versions: DownloadVersion[]
  selectedId: string | null
  // La descarga en curso (una sola: mini-barra en su fila).
  download: MockDownload | null
  // Etiqueta del botón Jugar de cada versión.
  playLabel: (id: string) => string
  // Carga del manifiesto oficial (con respaldo fijo si falla la red).
  loading: boolean
  loadError: string
  // Versiones que ya tiene la instancia destino (se marcan aparte).
  ownedIds?: string[]
  // Ámbito del panel: 'global' (juego del menú) o 'instance' (destino a una
  // instancia). En modo instancia la marca "Instalada" NUNCA sale de la parte
  // global: una versión descargada en el juego no está dentro de la instancia,
  // y llamarla instalada hacía creer que ya la tenías.
  scope?: 'global' | 'instance'
  // Oculta el Jugar por fila (modos instancia y elector).
  hidePlay?: boolean
}

// Opciones del filtro por tipo (sin "todas": el manifiesto trae más de
// 700 versiones y cargarlas de golpe no tiene sentido).
const TYPE_OPTIONS: UiSelectOption[] = [
  { value: 'release', label: 'Estables' },
  { value: 'snapshot', label: 'Preliminares' },
  { value: 'old', label: 'Antiguas' },
  { value: 'installed', label: 'Instaladas' },
]

// Actividad visible de una fila (descarga, verificación o modloader).
// Sin actividad la fila va limpia; ocupada (instalador sin avance) la
// barra barre sin porcentaje mentiroso.
export interface RowActivity {
  label: string
  percent: number
  busy: boolean
}

// Crea el estado del explorador.
export function useVersionList(props: VersionListProps) {
  // Texto del buscador.
  const query = ref<string>('')
  // Filtro por tipo (las estables mandan por defecto).
  const typeFilter = ref<string>('release')

  // Versiones según buscador y filtro.
  const filtered = computed<DownloadVersion[]>(() => {
    const term = query.value.trim().toLowerCase()
    return props.versions.filter((entry) => {
      if (typeFilter.value === 'snapshot' && entry.type !== 'snapshot') {
        return false
      }
      if (
        typeFilter.value === 'old' &&
        entry.type !== 'old_beta' &&
        entry.type !== 'old_alpha'
      ) {
        return false
      }
      if (typeFilter.value === 'release' && entry.type !== 'release') {
        return false
      }
      if (typeFilter.value === 'installed' && !entry.installed) {
        return false
      }
      return term === '' || entry.id.toLowerCase().includes(term)
    })
  })

  // La fila ya vive en la instancia destino (pastilla propia).
  function isOwned(id: string): boolean {
    return props.ownedIds?.includes(id) ?? false
  }

  // ¿Está instalada de verdad para donde se está descargando? En una instancia
  // solo cuenta lo que esa instancia tiene: el catálogo global no dice nada
  // sobre su carpeta.
  function isInstalled(id: string): boolean {
    if (props.scope === 'instance') {
      return isOwned(id)
    }
    return isOwned(id) || (props.versions.find((entry) => entry.id === id)?.installed ?? false)
  }

  // Actividad en curso de una versión (nulo = fila limpia).
  function activityFor(id: string): RowActivity | null {
    const target = props.download
    if (target === null || target.version !== id) {
      return null
    }
    if (target.loaderPending) {
      return { label: 'Instalando modloader', percent: 0, busy: true }
    }
    const install = target.loaderInstall
    if (install !== null && !install.done && install.error === '') {
      if (install.total > 0) {
        return {
          label: 'Instalando modloader',
          percent: Math.min(99, Math.floor((install.progress / install.total) * 100)),
          busy: false,
        }
      }
      return { label: 'Instalando modloader', percent: 0, busy: true }
    }
    if (target.state === 'verifying') {
      return { label: 'Verificando', percent: Math.round(target.verifyPercent), busy: false }
    }
    if (
      target.state === 'downloading' ||
      target.state === 'paused' ||
      target.state === 'redownloading'
    ) {
      return { label: '', percent: displayPercent(target.state, target.percent), busy: false }
    }
    return null
  }

  // Texto de la actividad (etiqueta + cifras, o solo cifras al descargar).
  function activityText(activity: RowActivity | null): string {
    if (activity === null) {
      return ''
    }
    if (activity.busy) {
      return activity.label
    }
    return activity.label !== '' ? `${activity.label} · ${activity.percent} %` : `${activity.percent} %`
  }

  return {
    query,
    typeFilter,
    typeOptions: TYPE_OPTIONS,
    filtered,
    typeLabel,
    versionMeta,
    activityFor,
    activityText,
    isOwned,
    isInstalled,
  }
}
