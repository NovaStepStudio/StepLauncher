// Lógica del paso de Casi listos.
// Los dos extras son opcionales y no bloquean nada: bajar una versión de
// Minecraft (con la descarga real del backend) y poner una pista de música
// en el launcher (la misma pista que usa Ajustes > General > Música de fondo).
// Ambos estados son los del dominio: lo que empieza aquí se sigue viendo en
// el widget de descarga y en el menú.
import { computed, onMounted, ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/Index'
import { notify } from '@/Common/Components/Ui/Index'
import { useDownloads } from '@/Downloads/Downloads'
import { clearBgTrack, getBgTrackName, pickBgTrack, saveBackendSetting } from '@/Settings/SettingsBackend'
import { WELCOME_STEPS } from '../../Types'

// Cuántas versiones recientes se ofrecen en el desplegable.
const MAX_VERSIONS = 12

// Progreso de la descarga en curso que se enseña en el paso (0 si no hay).
interface BusyState {
  version: string
  percent: number
}

export function useStepAlmost() {
  // Cabecera del paso (mismo catálogo que el grafo de pasos).
  const meta = WELCOME_STEPS.find((entry) => entry.id === 'almost') ?? WELCOME_STEPS[0]

  // Estado compartido de descargas (el mismo del panel y del widget).
  const { versions, selectedId, startDownload, download } = useDownloads()

  // Versión elegida en el desplegable.
  const chosenVersion = ref<string>('')
  // Pista de fondo puesta (nombre visible, vacío si no hay ninguna).
  const trackName = ref<string>('')
  // Diálogo nativo de música abierto.
  const pickingTrack = ref<boolean>(false)

  // Descarga en marcha (para pintar el progreso y apagar el botón).
  const busy = computed<BusyState | null>(() => {
    const current = download.value
    if (current === null || (current.state !== 'downloading' && current.state !== 'verifying')) {
      return null
    }
    return { version: current.version, percent: Math.round(current.percent) }
  })

  // Versiones recientes que se ofrecen (solo las estables, de más nueva a
  // más vieja). El manifiesto oficial llega por red; sin él no hay lista.
  const versionOptions = computed<UiSelectOption[]>(() =>
    versions.value
      .filter((entry) => entry.type === 'release')
      .slice(0, MAX_VERSIONS)
      .map((entry) => ({ value: entry.id, label: `${entry.id}${entry.installed ? ' · instalada' : ''}` })),
  )

  // Arranca la descarga real de la versión elegida (sin backend avisa solo).
  async function startVersionDownload(): Promise<void> {
    const version = chosenVersion.value
    if (version === '') {
      return
    }
    selectedId.value = version
    notify({ type: 'info', title: 'Empezando', message: `Descargando ${version}…` })
    await startDownload()
  }

  // Abre el diálogo nativo y registra la pista elegida (sustituye la anterior).
  async function chooseTrack(): Promise<void> {
    pickingTrack.value = true
    try {
      const picked = await pickBgTrack()
      if (picked.cancelled) {
        return
      }
      if (picked.error !== null) {
        notify({ type: 'danger', title: 'No se pudo añadir', message: picked.error })
        return
      }
      trackName.value = picked.name ?? ''
      // Se enciende también el interruptor: el paso es "añadir música".
      saveBackendSetting('switch', 'bgMusicEnabled', true)
      notify({ type: 'success', title: 'Música puesta', message: picked.name ?? 'La pista sonará en el launcher.' })
    } finally {
      pickingTrack.value = false
    }
  }

  // Quita la pista de fondo (registros y archivo).
  async function removeTrack(): Promise<void> {
    await clearBgTrack()
    trackName.value = ''
    saveBackendSetting('switch', 'bgMusicEnabled', false)
  }

  // Al entrar: leer la pista que ya hubiera (el usuario pudo venir de antes).
  onMounted(() => {
    void getBgTrackName().then((name) => {
      trackName.value = name
    })
  })

  return {
    meta,
    versionOptions,
    chosenVersion,
    busy,
    trackName,
    pickingTrack,
    startVersionDownload,
    chooseTrack,
    removeTrack,
  }
}