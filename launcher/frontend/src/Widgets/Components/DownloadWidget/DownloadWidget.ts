// Lógica del widget flotante de descargas (menú principal).
// Presentacional: lee la descarga compartida del dominio y avisa cuando
// se quiere ver el panel. Sin efectos de panel (sin manifiesto ni Escape).
import { computed } from 'vue'
import { displayPercent, useActiveDownload } from '@/Downloads/Index'

// Crea el cableado del widget (visibilidad, textos y controles).
export function useDownloadWidget(emitView: () => void) {
  const {
    download,
    viewDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    etaText,
  } = useActiveDownload()

  // Paso extra del modloader visible (instalando sin error, o por
  // arrancar: la base ya terminó y no se enseña finalizado en medio).
  const isLoaderActive = computed<boolean>(() => {
    if (download.value?.loaderPending === true) {
      return true
    }
    const install = download.value?.loaderInstall ?? null
    return install !== null && !install.done && install.error === ''
  })

  // El widget solo estorba cuando hay algo en curso.
  const visible = computed<boolean>(() => {
    const target = download.value
    if (target === null) {
      return false
    }
    if (isLoaderActive.value) {
      return true
    }
    return (
      target.state === 'downloading' ||
      target.state === 'paused' ||
      target.state === 'verifying' ||
      target.state === 'redownloading'
    )
  })

  // El instalador oficial no avisa de avance (solo mensajes): sin total no
  // hay porcentaje real y la barra va en modo ocupado, sin mentir.
  const isLoaderBusy = computed<boolean>(() => {
    if (download.value?.loaderPending === true) {
      return true
    }
    const install = download.value?.loaderInstall ?? null
    return install !== null && !install.done && install.error === '' && install.total <= 0
  })

  // Porcentaje visible (del loader en su fase, de la descarga si no;
  // nunca 100 % antes de terminar).
  const percent = computed<number>(() => {
    const target = download.value
    const install = target?.loaderInstall ?? null
    if (install !== null && !install.done && install.error === '' && install.total > 0) {
      if (!Number.isFinite(install.progress) || install.total <= 0) {
        return 0
      }
      return Math.min(99, Math.floor((install.progress / install.total) * 100))
    }
    if (target === null) {
      return 0
    }
    return displayPercent(target.state, target.percent)
  })

  // Título según la fase (con la instancia destino si la hay).
  const titleText = computed<string>(() => {
    const target = download.value
    if (target === null) {
      return ''
    }
    const suffix = target.instanceName !== '' ? ` · ${target.instanceName}` : ''
    const install = target.loaderInstall
    if (install !== null && !install.done && install.error === '') {
      return `Instalando ${install.loaderLabel}${suffix}`
    }
    if (target.loaderPending) {
      return `Instalando ${target.loader}${suffix}`
    }
    if (target.state === 'verifying') {
      return `Verificando ${target.version}${suffix}`
    }
    if (target.state === 'paused') {
      return `${target.version} en pausa${suffix}`
    }
    return `Descargando ${target.version}${suffix}`
  })

  // Velocidad con coma decimal (formato español).
  const speedText = computed<string>(
    () => `${(download.value?.speedMbps ?? 0).toFixed(1).replace('.', ',')} Mbps`,
  )

  // Línea secundaria: cifras en la descarga, paso o mensaje en el modloader.
  const metaText = computed<string>(() => {
    const target = download.value
    const install = target?.loaderInstall ?? null
    if (install !== null && !install.done && install.error === '') {
      if (install.total > 0) {
        return `${percent.value} % · paso ${install.progress} de ${install.total}`
      }
      return install.message !== '' ? install.message : 'Ejecutando instalador oficial…'
    }
    if (target?.loaderPending === true) {
      return `Preparando ${target.loader}…`
    }
    if (target === null) {
      return ''
    }
    return `${percent.value} % · ${speedText.value} · ${etaText(target)}`
  })

  // ¿Se puede pausar o reanudar ahora mismo?
  const canPause = computed<boolean>(() => download.value?.state === 'downloading' && !isLoaderActive.value)
  const canResume = computed<boolean>(() => download.value?.state === 'paused' && !isLoaderActive.value)

  // Salta al panel en la vista de la descarga.
  function view(): void {
    viewDownload()
    emitView()
  }

  // Pausa o reanuda según el estado.
  function togglePause(): void {
    if (canPause.value) {
      void pauseDownload()
    } else if (canResume.value) {
      void resumeDownload()
    }
  }

  // Cancela la descarga en curso.
  function cancel(): void {
    void cancelDownload()
  }

  return {
    visible,
    percent,
    isLoaderBusy,
    titleText,
    metaText,
    canPause,
    canResume,
    view,
    togglePause,
    cancel,
  }
}
