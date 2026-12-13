// Lógica de la pestaña "Versiones" del detalle de una instancia.
// Lista lo que hay dentro de la instancia y deja añadir más con el panel
// compartido de Descargas (destino instancia), que es donde ya viven los
// modloaders: aquí no se vuelve a elegirlos, se explicarían dos veces.
// El progreso de la descarga en curso lo aporta el dominio Downloads (que
// es quien la está haciendo) y esta pestaña solo lo enseña y lo controla.
import { computed } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { displayPercent, type MockDownload } from '@/Downloads/Index'
import type { InstalledInstanceLoader } from '@/Common/NativeWails/Index'

// Props de la pestaña.
export interface InstanceVersionsProps {
  // Versiones dentro de la instancia.
  versions: string[]
  // Versión configurada para jugar.
  playVersion: string
  // Estado del botón de juego (texto y bloqueo).
  playLabel: string
  playDisabled: boolean
  // Modloader instalado (nulo = vainilla).
  loader: InstalledInstanceLoader | null
  // Descarga dirigida a esta instancia (nula = ninguna).
  download: MockDownload | null
  // Quita la última versión marcada para borrar (vacío = ninguna).
  armedRemoveVersion: string
}

// Crea el estado de la pestaña.
export function useInstanceVersions(props: InstanceVersionsProps) {
  // Hay una descarga viva hacia esta instancia.
  const downloadActive = computed<boolean>(() => {
    const target = props.download
    if (target === null) {
      return false
    }
    if (target.loaderPending) {
      return true
    }
    const install = target.loaderInstall
    if (install !== null && !install.done && install.error === '') {
      return true
    }
    return (
      target.state === 'pending' ||
      target.state === 'downloading' ||
      target.state === 'paused' ||
      target.state === 'verifying' ||
      target.state === 'redownloading'
    )
  })

  // Una versión está ocupada si es la que se descarga ahora mismo.
  function isVersionBusy(version: string): boolean {
    const target = props.download
    return downloadActive.value && target !== null && target.version === version
  }

  // Porcentaje visible de la descarga (nunca 100 % antes de terminar).
  const percent = computed<number>(() =>
    props.download === null ? 0 : displayPercent(props.download.state, props.download.percent),
  )

  // Fase visible: instalador del modloader, preparando o archivo en curso.
  const phaseText = computed<string>(() => {
    const target = props.download
    if (target === null) {
      return ''
    }
    const install = target.loaderInstall
    if (install !== null && !install.done && install.error === '') {
      return install.message !== '' ? install.message : 'Instalando modloader…'
    }
    if (target.loaderPending) {
      return 'Preparando modloader…'
    }
    return target.currentFile
  })

  // Cifras de la cabecera de la descarga en curso.
  const downloadAmount = computed<string>(() => {
    const target = props.download
    if (target === null) {
      return ''
    }
    const speed = target.speedMbps > 0 ? ` · ${target.speedMbps.toFixed(1)} MB/s` : ''
    return `${percent.value} % · ${target.mbDownloaded.toFixed(1)} de ${target.mbTotal.toFixed(1)} MB${speed}`
  })

  // Estado de la descarga en una palabra (para el botón de pausa).
  const downloadState = computed<string>(() => props.download?.state ?? '')

  // Filas ordenadas: la versión a jugar primero y el resto alfabética.
  const rows = computed<{ id: string; isPlay: boolean; busy: boolean }[]>(() => {
    const rest = [...props.versions].sort((left, right) => left.localeCompare(right))
    if (props.playVersion !== '' && rest.includes(props.playVersion)) {
      const picked = rest.filter((entry) => entry === props.playVersion)
      const others = rest.filter((entry) => entry !== props.playVersion)
      return [...picked, ...others].map((id) => ({ id, isPlay: id === props.playVersion, busy: isVersionBusy(id) }))
    }
    return rest.map((id) => ({ id, isPlay: false, busy: isVersionBusy(id) }))
  })

  // Opciones para cambiar la versión a jugar desde esta pestaña.
  const playOptions = computed<UiSelectOption[]>(() =>
    props.versions.map((entry) => ({
      value: entry,
      label: isVersionBusy(entry) ? `${entry} · descargando` : entry,
    })),
  )

  // Etiqueta del modloader instalado (vacía = vainilla).
  const loaderLabel = computed<string>(() =>
    props.loader !== null && props.loader.loader !== ''
      ? `${props.loader.loader} ${props.loader.loaderVersion}`.trim()
      : '',
  )

  // Tipo de versión deducido del id, sin consultar el manifiesto otra vez.
  function kindOf(version: string): string {
    if (version.includes('snapshot')) return 'Snapshot'
    if (version.includes('alpha')) return 'Alpha'
    if (version.includes('beta')) return 'Beta'
    if (version.includes('pre')) return 'Preview'
    return 'Release'
  }

  return {
    downloadActive,
    isVersionBusy,
    percent,
    phaseText,
    downloadAmount,
    downloadState,
    rows,
    playOptions,
    loaderLabel,
    kindOf,
  }
}