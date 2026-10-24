// Lógica de configurar versión (resumen + modloader + descarga).
// Presentacional: recibe la versión elegida y el modloader, y avisa qué
// botón se pulsó (descargar o jugar). Los textos salen del dominio.
import { computed } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import type { InspectResult } from '@/Common/NativeWails/Index'
import type { DownloadVersion, LoaderAvailability } from '../../Types'
import {
  LOADER_OPTIONS,
  estimateFiles,
  estimateMb,
  formatBytesMb,
  formatMb,
  loaderAvailability,
  loaderVersionCounts,
  typeLabel,
} from '../../Downloads'

// Props de configurar.
export interface VersionSetupProps {
  selected: DownloadVersion
  selectedLoader: string
  loaderVersion: string
  loaderVersions: string[]
  // Carga de versiones oficiales del modloader.
  loaderLoading: boolean
  loaderError: string
  // Java oficial que pide la versión (vacío = aún sin dato).
  versionJava: string
  versionJavaLoading: boolean
  // Plan real del backend (nulo = sin dato, se usan estimaciones).
  inspect: InspectResult | null
  inspectLoading: boolean
  // Etiqueta del botón Jugar de esta versión.
  playLabel: string
  // Oculta el Jugar (modos instancia y elector: ahí se juega desde la
  // instancia, no desde el catálogo global).
  hidePlay?: boolean
  // Etiqueta del botón de descarga (vacía = «Descargar»).
  actionLabel?: string
}

// Crea el cableado de configurar (opciones y ayudantes para la plantilla).
export function useVersionSetup(props: VersionSetupProps) {
  // Icono del modloader elegido (para el resumen).
  const loaderIcon = computed<string>(
    () => LOADER_OPTIONS.find((entry) => entry.id === props.selectedLoader)?.icon ?? '',
  )

  // Nombre del modloader elegido.
  const loaderName = computed<string>(
    () => LOADER_OPTIONS.find((entry) => entry.id === props.selectedLoader)?.label ?? 'Vainilla',
  )

  // Opciones de versión del modloader (vacío = la última).
  const loaderVersionOptions = computed<UiSelectOption[]>(() => [
    { value: '', label: 'Última' },
    ...props.loaderVersions.map((version) => ({ value: version, label: version })),
  ])

  // Tamaño y archivos estimados con el modloader elegido.
  const estimatedSize = computed<number>(() => estimateMb(props.selected.id, props.selectedLoader))
  const estimatedFiles = computed<number>(() => estimateFiles(props.selected.id, props.selectedLoader))

  // Compatibilidad de cada tarjeta (vanilla siempre vale).
  function availabilityOf(id: string): LoaderAvailability {
    if (id === 'vanilla') {
      return 'ok'
    }
    return loaderAvailability.value[id] ?? 'unknown'
  }

  // Una tarjeta se apaga solo sin versiones confirmadas.
  function isLoaderDisabled(id: string): boolean {
    return id !== 'vanilla' && availabilityOf(id) === 'empty'
  }

  // Sub-etiqueta de cada tarjeta (cuenta de versiones o estado
  // neutro: sin textos de falta de soporte).
  function loaderSubLabel(id: string): string {
    const availability = availabilityOf(id)
    if (id === 'vanilla' || availability === 'unknown' || availability === 'empty') {
      return ''
    }
    if (availability === 'checking') {
      return 'Comprobando…'
    }
    const count = loaderVersionCounts.value[id] ?? 0
    if (count <= 0) {
      return ''
    }
    return count === 1 ? '1 versión' : `${count} versiones`
  }

  // La descarga vale si el modloader elegido sigue disponible.
  const canDownload = computed<boolean>(
    () => props.selectedLoader === 'vanilla' || availabilityOf(props.selectedLoader) !== 'empty',
  )

  // Estado de instalación visible (para requisitos y plan).
  const installStateText = computed<string>(() =>
    props.selected.installed ? 'Instalada en disco' : 'No instalada',
  )

  // Detalle del modloader elegido (para requisitos y cabecera).
  const selectedLoaderDetail = computed<string>(() => {
    const option = LOADER_OPTIONS.find((entry) => entry.id === props.selectedLoader)
    const name = option?.label ?? 'Vainilla'
    if (props.selectedLoader === 'vanilla') {
      return name
    }
    if (props.loaderVersion !== '') {
      return `${name} ${props.loaderVersion}`
    }
    return `${name} · última`
  })

  // Hay plan real del backend (metadatos oficiales, sin estimar).
  const hasRealPlan = computed<boolean>(() => props.inspect !== null)

  // Archivos con su peso (p. ej. "241 archivos · 12,4 MB").
  function filesWithWeight(files: number, bytes: number): string {
    return `${files} archivos · ${formatBytesMb(bytes)}`
  }

  // Cifras de cabecera: lo que falta por bajar (reales o estimados).
  // Igual que el motor: el total es lo pendiente, no la suma con disco.
  const displayWeight = computed<string>(() =>
    props.inspect !== null ? formatBytesMb(props.inspect.bytesPending) : formatMb(estimatedSize.value),
  )
  const displayFiles = computed<string>(() =>
    props.inspect !== null ? `${props.inspect.filesPending} archivos` : `~${estimatedFiles.value} archivos`,
  )

  // Texto del plan: ya descargados / a descargar / peso total.
  // Con plan real salen las cifras oficiales; calculando se avisa;
  // sin backend se usan las estimaciones marcadas como tal.
  const alreadyDownloadedText = computed<string>(() => {
    if (props.inspect !== null) {
      return filesWithWeight(props.inspect.filesExisting, props.inspect.bytesExisting)
    }
    if (props.inspectLoading) {
      return 'Calculando…'
    }
    return props.selected.installed ? 'En disco' : '0 archivos'
  })
  const toDownloadText = computed<string>(() => {
    if (props.inspect !== null) {
      return `${props.inspect.filesPending} archivos`
    }
    if (props.inspectLoading) {
      return 'Calculando…'
    }
    return `~${estimatedFiles.value} archivos`
  })
  // Peso total = solo lo que falta por bajar (igual que el motor, que
  // reporta lo pendiente y no el bruto con lo que ya está en disco).
  const totalWeightText = computed<string>(() => {
    if (props.inspect !== null) {
      return formatBytesMb(props.inspect.bytesPending)
    }
    if (props.inspectLoading) {
      return 'Calculando…'
    }
    return `${formatMb(estimatedSize.value)} (estimado)`
  })

  // Filas de requisitos oficiales (Java, tipo y estado).
  const requirementRows = computed<{ key: string; value: string }[]>(() => [
    { key: 'Java', value: props.versionJava !== '' ? props.versionJava : 'Según Mojang' },
    {
      key: 'Versión',
      value: props.selected.time !== '' ? `${typeLabel(props.selected.type)} · ${props.selected.time}` : typeLabel(props.selected.type),
    },
    { key: 'Estado', value: installStateText.value },
    { key: 'Modloader', value: selectedLoaderDetail.value },
  ])

  // Filas del plan de descarga (cifras previas honestas).
  const planRows = computed<{ key: string; value: string }[]>(() => [
    { key: 'Ya descargados', value: alreadyDownloadedText.value },
    { key: 'A descargar', value: toDownloadText.value },
    { key: 'Peso total', value: totalWeightText.value },
  ])

  // Meta de la sección de modloader (cuenta sin alarmas).
  const loaderSectionMeta = computed<string>(() => {
    if (props.selectedLoader === 'vanilla') {
      return 'Juego limpio, sin instalador extra'
    }
    if (props.loaderVersions.length > 0) {
      const count = props.loaderVersions.length
      return count === 1 ? '1 versión disponible' : `${count} versiones disponibles`
    }
    if (props.loaderLoading) {
      return 'Consultando versiones…'
    }
    return 'Elige la versión del instalador'
  })

  // Carga de la ficha oficial en curso (para el aviso de requisitos).
  const versionJavaLoading = computed<boolean>(() => props.versionJavaLoading)

  return {
    loaderIcon,
    loaderName,
    loaderVersionOptions,
    estimatedSize,
    estimatedFiles,
    displayWeight,
    displayFiles,
    hasRealPlan,
    formatMb,
    typeLabel,
    availabilityOf,
    isLoaderDisabled,
    loaderSubLabel,
    canDownload,
    requirementRows,
    planRows,
    selectedLoaderDetail,
    loaderSectionMeta,
    installStateText,
    versionJavaLoading,
  }
}
