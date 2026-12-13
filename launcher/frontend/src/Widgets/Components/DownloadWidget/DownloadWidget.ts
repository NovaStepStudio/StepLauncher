// Lógica del widget flotante de descargas (menú principal).
// Presentacional: lee la descarga compartida del dominio y avisa cuando
// se quiere ver el panel. Sin efectos de panel (sin manifiesto ni Escape).
// También muestra las descargas de Java, que viven fuera de Ajustes para que
// sigan viéndose cuando el gestor se cierra.
import { computed } from 'vue'
import { displayPercent, useActiveDownload } from '@/Downloads/Index'
import {
  cancelJavaDownload,
  ensureJavaEvents,
  javaDownload,
  javaDownloadIndeterminate,
  javaDownloadPercent,
  javaDownloadPhase,
  javaDownloadRunning,
  requestJavaManager,
} from '@/Common/Composables/JavaDownloads'

// Destino del botón "ver": la descarga del juego o el gestor de Java.
export type DownloadWidgetKind = 'game' | 'java'

// Crea el cableado del widget (visibilidad, textos y controles).
export function useDownloadWidget(emitView: (kind: DownloadWidgetKind) => void) {
  // Los eventos de Java se enganchan una sola vez en toda la app.
  ensureJavaEvents()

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

  // La descarga del juego solo estorba cuando hay algo en curso.
  const gameActive = computed<boolean>(() => {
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

  // Descarga de Java en marcha (el estado final se avisa con un toast y se
  // queda en el gestor, no en el widget).
  const javaActive = computed<boolean>(() => javaDownloadRunning.value)

  // Qué descarga manda en el widget (el juego tiene prioridad).
  const mode = computed<DownloadWidgetKind | null>(() => {
    if (gameActive.value) {
      return 'game'
    }
    if (javaActive.value) {
      return 'java'
    }
    return null
  })

  // El widget solo se pinta cuando hay algo en curso.
  const visible = computed<boolean>(() => mode.value !== null)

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
    if (mode.value === 'java') {
      return javaDownloadPercent.value
    }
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

  // Barra en modo ocupado (sin porcentaje real todavía).
  const isBusy = computed<boolean>(() => {
    if (mode.value === 'java') {
      return javaDownloadIndeterminate.value || javaDownloadPercent.value <= 0
    }
    return isLoaderBusy.value
  })

  // Título según la fase (con la instancia destino si la hay).
  const titleText = computed<string>(() => {
    if (mode.value === 'java') {
      const target = javaDownload.value
      if (target === null) {
        return 'Descargando Java'
      }
      const phase = javaDownloadPhase.value
      const verb = phase === 'verifying' ? 'Verificando'
        : phase === 'extracting' ? 'Extrayendo'
          : phase === 'installing' ? 'Instalando' : 'Descargando'
      return `${verb} Java ${target.version}`
    }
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
    if (mode.value === 'java') {
      const target = javaDownload.value
      if (target === null) {
        return ''
      }
      const message = target.message !== '' ? ` · ${target.message}` : ''
      return `${percent.value} %${message}`
    }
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

  // ¿Se puede pausar o reanudar ahora mismo? (Java no admite pausa).
  const canPause = computed<boolean>(
    () => mode.value === 'game' && download.value?.state === 'downloading' && !isLoaderActive.value,
  )
  const canResume = computed<boolean>(
    () => mode.value === 'game' && download.value?.state === 'paused' && !isLoaderActive.value,
  )

  // Salta al panel que corresponde a la descarga activa.
  function view(): void {
    if (mode.value === 'java') {
      requestJavaManager()
      emitView('java')
      return
    }
    viewDownload()
    emitView('game')
  }

  // Pausa o reanuda según el estado.
  function togglePause(): void {
    if (canPause.value) {
      void pauseDownload()
    } else if (canResume.value) {
      void resumeDownload()
    }
  }

  // Cancela la descarga en curso (del juego o de Java).
  function cancel(): void {
    if (mode.value === 'java') {
      void cancelJavaDownload()
      return
    }
    void cancelDownload()
  }

  return {
    visible,
    percent,
    isBusy,
    titleText,
    metaText,
    canPause,
    canResume,
    view,
    togglePause,
    cancel,
  }
}
