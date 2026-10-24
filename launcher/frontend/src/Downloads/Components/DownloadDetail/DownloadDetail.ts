// Lógica de la vista de descarga dedicada (progreso + acciones).
// Presentacional: recibe la descarga en curso y avisa qué botón se pulsó.
// Muestra el nivel premium del panel en dos columnas (anillo a la izquierda,
// datos y elementos compactos a la derecha) con los detalles completos
// plegables y las acciones fijadas al pie. Tras la versión base, el
// modloader tiene su propia fase (paso extra con eventos del backend).
// Los textos salen de los ayudantes del dominio.
import { computed, onUpdated, ref, watch } from 'vue'
import type { MockDownload, MockSectionProgress } from '../../Types'
import { LOADER_OPTIONS, displayPercent, etaText, formatMb, sectionLabel, stateLabel } from '../../Downloads'

// Props de la vista.
export interface DownloadDetailProps {
  download: MockDownload
}

// Radio del anillo de progreso (SVG de 120x120).
const RING_RADIUS = 52

// Crea el cableado de la vista (ayudantes, anillo y plegado de detalles).
export function useDownloadDetail(props: DownloadDetailProps) {
  // Detalles técnicos plegados por defecto (abiertos abruman al usuario).
  const showDetails = ref<boolean>(false)

  // Cada descarga o cada terminada re-pliega los detalles.
  watch(
    () => props.download.id,
    () => {
      showDetails.value = false
    },
  )
  watch(
    () => props.download.state,
    (state) => {
      if (state === 'completed') {
        showDetails.value = false
      }
    },
  )

  // Icono de instalar (bloque de césped de vainilla).
  const installIcon = computed<string>(
    () => LOADER_OPTIONS.find((entry) => entry.id === 'vanilla')?.icon ?? '',
  )

  // Paso extra del modloader visible (instalando sin error, o por
  // arrancar: la base ya terminó y no se enseña finalizado en medio).
  const isLoaderActive = computed<boolean>(() => {
    if (props.download.loaderPending) {
      return true
    }
    const install = props.download.loaderInstall
    return install !== null && !install.done && install.error === ''
  })

  // El instalador oficial no avisa de avance (solo mensajes): sin total no
  // hay porcentaje real y la barra va en modo ocupado, sin mentir.
  const isLoaderBusy = computed<boolean>(() => {
    const install = props.download.loaderInstall
    return isLoaderActive.value && (install?.total ?? 0) <= 0
  })

  // Chip de la cabecera: en fase modloader manda el instalador, no el
  // estado de la base (que ya figura como completada y confunde).
  const headStateLabel = computed<string>(() =>
    isLoaderActive.value ? 'Instalando modloader' : stateLabel(props.download.state),
  )
  const headStateKey = computed<string>(() =>
    isLoaderActive.value ? 'downloading' : props.download.state,
  )

  // Paso del modloader (cifras si hay avance real, vacío si no: el
  // titular ya dice la fase y no se repite).
  const loaderStepText = computed<string>(() => {
    const install = props.download.loaderInstall
    if (install === null) {
      return props.download.loaderPending ? 'Preparando instalador…' : ''
    }
    if (install.total > 0) {
      return `Paso ${install.progress} de ${install.total}`
    }
    return ''
  })

  // Registro del instalador para la consola (cola).
  const loaderLogLines = computed<string[]>(() => {
    const install = props.download.loaderInstall
    return install === null ? [] : install.log.slice(-30)
  })

  // Estado de la consola (fase cuidada + cifras solo con avance real).
  const loaderStatusText = computed<string>(() => {
    if (props.download.loaderPending) {
      return 'Preparando instalador…'
    }
    const install = props.download.loaderInstall
    if (install === null) {
      return ''
    }
    if (install.total > 0) {
      return `${install.message} · ${install.progress}/${install.total}`
    }
    return install.message
  })

  // Caja de la consola (para bajarla sola con cada línea nueva).
  const loaderLogBox = ref<HTMLElement | null>(null)
  let lastLoaderLogLength = 0

  // Guarda la caja de la consola (ref de función para la plantilla).
  function setLoaderLogBox(element: unknown): void {
    loaderLogBox.value = element instanceof HTMLElement ? element : null
  }

  // Baja la consola sola al llegar líneas (solo la fase modloader).
  onUpdated(() => {
    const box = loaderLogBox.value
    const length = props.download.loaderInstall?.log.length ?? 0
    if (box !== null && length !== lastLoaderLogLength) {
      lastLoaderLogLength = length
      box.scrollTop = box.scrollHeight
    }
  })

  // Porcentaje del paso del modloader (nunca 100 % antes de terminarlo).
  const loaderPercent = computed<number>(() => {
    const install = props.download.loaderInstall
    if (install === null || install.total <= 0) {
      return 0
    }
    if (install.done) {
      return 100
    }
    return Math.min(99, Math.floor((install.progress / install.total) * 100))
  })

  // Clave de la fase visible (re-dispara la transición al cambiar).
  const phaseKey = computed<string>(() => {
    if (props.download.state === 'verifying') {
      return 'verifying'
    }
    if (isLoaderActive.value) {
      return 'loader'
    }
    if (props.download.state === 'completed') {
      return 'completed'
    }
    return 'progress'
  })
  // Título de la cabecera según el estado (sin repetir la versión).
  const headTitle = computed<string>(() => {
    if (isLoaderActive.value) {
      const label = props.download.loaderInstall?.loaderLabel ?? props.download.loader
      return `Instalando ${label}`
    }
    if (props.download.state === 'verifying') {
      return `Verificando ${props.download.version}`
    }
    if (props.download.state === 'completed') {
      return `${props.download.version} instalada`
    }
    return `Instalar ${props.download.version}`
  })

  // Subtítulo de la cabecera según el estado.
  const headMeta = computed<string>(() => {
    if (isLoaderActive.value) {
      return props.download.loaderInstall?.message ?? 'Paso extra del modloader'
    }
    if (props.download.state === 'verifying') {
      return 'Comprobando la integridad de los archivos'
    }
    if (props.download.state === 'completed') {
      return `${props.download.loader} · lista para jugar`
    }
    if (props.download.state === 'error') {
      return props.download.errorMessage !== '' ? props.download.errorMessage : 'Error en la descarga'
    }
    if (props.download.state === 'cancelled') {
      return 'Descarga cancelada'
    }
    if (props.download.state === 'paused') {
      return `${props.download.loader} · en pausa`
    }
    return props.download.loader
  })

  // Porcentaje visible (nunca 100 % antes de terminar).
  const displayValue = computed<number>(() =>
    displayPercent(props.download.state, props.download.percent),
  )
  const roundedPercent = computed<number>(() => displayValue.value)

  // Geometría del anillo (circunferencia y desplazamiento según avance visible).
  const ringCircumference = computed<number>(() => 2 * Math.PI * RING_RADIUS)
  const ringOffset = computed<number>(
    () => ringCircumference.value * (1 - Math.min(100, Math.max(0, displayValue.value)) / 100),
  )

  // Desplazamiento del mini-anillo según el avance de verificación.
  const verifyRingOffset = computed<number>(
    () => ringCircumference.value * (1 - Math.min(100, Math.max(0, props.download.verifyPercent)) / 100),
  )
  // Velocidad con coma decimal (formato español).
  const speedText = computed<string>(
    () => `${props.download.speedMbps.toFixed(1).replace('.', ',')} Mbps`,
  )

  // Archivo en curso (el primero activo o el actual del backend).
  const currentFileLabel = computed<string>(
    () => props.download.currentFile || props.download.activeFiles[0]?.name || 'Preparando archivos…',
  )

  // Porcentaje del archivo en curso (nunca 100 % antes de soltarlo).
  const currentFilePercent = computed<number>(() => {
    const raw = props.download.activeFiles[0]?.percent ?? props.download.percent
    if (!Number.isFinite(raw) || raw < 0) {
      return 0
    }
    return Math.min(99, Math.floor(raw))
  })

  // Etiqueta de la sección en curso.
  const currentSectionLabel = computed<string>(() => sectionLabel(props.download.currentSection))

  // Fila técnica del modloader (etiqueta, instalando o fallo corto).
  const loaderFactText = computed<string>(() => {
    const install = props.download.loaderInstall
    if (install === null) {
      return ''
    }
    if (install.error !== '') {
      return 'Falló (queda la base)'
    }
    if (install.done) {
      return install.loaderLabel
    }
    return 'Instalando…'
  })
  // Duración total acumulada (simulación y sondeo real la suman).
  const durationText = computed<string>(() => {
    const seconds = Math.round(props.download.elapsedSeconds)
    if (seconds < 60) {
      return `~${seconds} s`
    }
    return `~${Math.floor(seconds / 60)} min`
  })

  // Velocidad media de lo bajado entre lo tardado (en terminada la
  // instantánea ya es 0 y no dice nada).
  const avgSpeedText = computed<string>(() => {
    const seconds = props.download.elapsedSeconds
    if (!(seconds > 0) || !(props.download.mbDownloaded > 0)) {
      return '—'
    }
    const avgMbps = (props.download.mbDownloaded / seconds) * 8
    return `${avgMbps.toFixed(1).replace('.', ',')} Mbps`
  })

  // Verificados honesto: el backend real no reporta conteo (queda en 0 y el
  // "0/1535" parece un fallo). Sin dato se enseña como omitida.
  const verifiedFactText = computed<string>(() => {
    if (props.download.verifiedFiles > 0) {
      return `${props.download.verifiedFiles}/${props.download.filesDownloaded}`
    }
    return 'Omitida'
  })

  // Origen de la descarga (real del backend Go o simulación local).
  const originText = computed<string>(() =>
    props.download.backendId !== null ? 'Real (backend Go)' : 'Simulación local',
  )
  // Porcentaje de una sección (por megas si hay, si no por archivos).
  function sectionPercent(section: MockSectionProgress): number {
    if (section.mbTotal > 0) {
      return Math.min(100, Math.round((section.mbDownloaded / section.mbTotal) * 100))
    }
    if (section.totalFiles > 0) {
      return Math.min(100, Math.round((section.doneFiles / section.totalFiles) * 100))
    }
    return 0
  }

  // Elementos terminados (secciones al 100 %).
  const completedSections = computed<number>(
    () => props.download.sections.filter((section) => sectionPercent(section) >= 100).length,
  )

  // Pliega o despliega los detalles técnicos.
  function toggleDetails(): void {
    showDetails.value = !showDetails.value
  }

  return {
    etaText,
    formatMb,
    stateLabel,
    sectionLabel,
    sectionPercent,
    showDetails,
    toggleDetails,
    installIcon,
    headTitle,
    headMeta,
    phaseKey,
    isLoaderActive,
    isLoaderBusy,
    headStateLabel,
    headStateKey,
    loaderStepText,
    loaderStatusText,
    loaderLogLines,
    setLoaderLogBox,
    loaderPercent,
    loaderFactText,
    roundedPercent,
    ringCircumference,
    ringOffset,
    verifyRingOffset,
    speedText,
    currentFileLabel,
    currentFilePercent,
    currentSectionLabel,
    completedSections,
    durationText,
    avgSpeedText,
    verifiedFactText,
    originText,
  }
}
