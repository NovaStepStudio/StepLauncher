// Selección real de la versión a jugar (módulo compartido, sin preset).
// Usa las instaladas del dominio Descargas como única fuente: sin
// instaladas no hay selección y el Dock oculta versión y Jugar.
// La elección persiste en launcher_profiles.json (versión + perfil elegidos)
// y se restaura al arrancar: salir y entrar ya no vuelve a la primera.
// Identificadores en inglés; textos visibles en español (van en la vista).
import { computed, ref } from 'vue'
import { useDownloads, type DownloadVersion } from '@/Downloads/Index'
import {
  getSelectedGameProfile,
  getSelectedGameVersion,
  setSelectedGameProfile,
  setSelectedGameVersion,
} from '@/Common/NativeWails/Index'

// Id elegido a mano (nulo = sin elegir).
const selectedVersionId = ref<string | null>(null)
// Nombre del perfil elegido a mano (vacío = juego directo sin perfil).
const selectedProfileName = ref<string>('')
// Restauración del backend en curso (una sola vez por sesión).
let restoreInflight: Promise<void> | null = null
// Ya se restauró lo guardado (no se repite en cada montaje).
let restored = false

// Restaura la elección guardada (versión + perfil): si la versión guardada
// sigue instalada se respeta; si no, se cae a la primera instalada.
async function restoreStoredSelection(): Promise<void> {
  if (restored) {
    return
  }
  if (restoreInflight !== null) {
    await restoreInflight
    return
  }
  restoreInflight = (async () => {
    const [storedVersion, storedProfile] = await Promise.all([
      getSelectedGameVersion(),
      getSelectedGameProfile(),
    ])
    if (storedProfile !== '') {
      selectedProfileName.value = storedProfile
    }
    if (storedVersion !== '') {
      selectedVersionId.value = storedVersion
    }
  })()
  try {
    await restoreInflight
    restored = true
  } finally {
    restoreInflight = null
  }
}

// Crea el cableado de la selección (instaladas + elegida efectiva).
export function useVersionSelection() {
  const { versions } = useDownloads()
  // Instaladas según el backend (o la simulación sin backend).
  const installed = computed<DownloadVersion[]>(() =>
    versions.value.filter((entry) => entry.installed),
  )
  // Elegida efectiva: la marcada si sigue instalada, si no la primera.
  const selection = computed<DownloadVersion | null>(() => {
    const marked = installed.value.find((entry) => entry.id === selectedVersionId.value) ?? null
    return marked ?? installed.value[0] ?? null
  })
  // Hay algo jugable.
  const hasSelection = computed<boolean>(() => selection.value !== null)
  // Elige a mano (nulo = limpiar): juego directo sin perfil, se guarda al toque.
  function select(id: string | null): void {
    selectedVersionId.value = id
    selectedProfileName.value = ''
    void setSelectedGameVersion(id ?? '')
    void setSelectedGameProfile('')
  }
  // Elige un perfil creado de antemano: su versión pasa a ser la jugable
  // y el perfil queda marcado; se guarda al toque.
  function selectProfile(name: string, version: string): void {
    selectedProfileName.value = name
    selectedVersionId.value = version
    void setSelectedGameProfile(name)
    void setSelectedGameVersion(version)
  }
  // Restaura la elección guardada (el menú la pide al montar).
  void restoreStoredSelection()
  return { installed, selection, hasSelection, select, selectProfile, selectedProfileName }
}
