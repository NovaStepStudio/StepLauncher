// Lógica del modal de versión a jugar (tres pestañas con vista previa viva).
// Pestaña Versiones: instaladas con buscador, filtro por tipo (leído de las
// instaladas reales) y orden por fecha; pasar el puntero o el foco por una
// fila la previsualiza en el pie sin elegir todavía. Pestaña Perfiles: creados
// de antemano con buscador y filtro por modloader (también leído de los
// perfiles, sin lista fija) más alta, edición y borrado. Pestaña Crashes:
// fallos guardados con limpieza total en dos toques. Las filas se
// recorren con el teclado (flechas, Inicio y Fin). Los textos van en la
// plantilla.
import { computed, ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'
import { notify } from '@/Common/Components/Ui/Index'
import type { DownloadVersion } from '@/Downloads/Index'
import { typeLabel, versionMeta } from '@/Downloads/Index'
import { popEscapeHandler, pushEscapeHandler, useEscape } from '@/Common/Composables/Escape'
import {
  deleteGameProfile,
  listGameProfiles,
  type GameProfile,
} from '@/Common/NativeWails/Index'
import {
  clearCrashes,
  crashHistory,
  loadCrashHistory,
  openHistoryCrash,
} from '@/Crash/Store'
import { formatCrashDate, reasonLabel, type CrashReport } from '@/Crash/Types'
import { profileIconSrc } from './Components/ProfileForm/ProfileForm'
import { useVersionSelection } from '../VersionSelector/VersionSelection'

// Pestaña visible del modal.
export type VersionPickerTab = 'versions' | 'profiles' | 'crashes'

// Etiqueta visible de un modloader (vacío = vainilla).
function loaderLabel(loader: string): string {
  const clean = loader.trim().toLowerCase()
  if (clean === '' || clean === 'vanilla' || clean === 'none') {
    return 'Vainilla'
  }
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

// Crea el cableado del modal. Recibe el cierre ya cableado.
export function useVersionPicker(emitClose: () => void) {
  const { installed, selection, select, selectProfile, selectedProfileName } = useVersionSelection()

  // Pestaña visible (las versiones directas mandan por defecto).
  const activeTab = ref<VersionPickerTab>('versions')

  // Historial de crashes para la pestaña (solo se enseña si hay).
  // Se carga al abrir: así tras reiniciar el launcher se puede revisar
  // una caída vieja sin esperar a que vuelva a crashear.
  void loadCrashHistory()
  const hasCrashes = computed<boolean>(() => crashHistory.value.length > 0)

  // Limpieza total armada (pulsa de nuevo para confirmar).
  const armedClearCrashes = ref<boolean>(false)

  // Cambia de pestaña.
  function selectTab(tab: VersionPickerTab): void {
    armedClearCrashes.value = false
    if (tab === 'crashes') {
      void loadCrashHistory()
    }
    activeTab.value = tab
    if (tab === 'profiles') {
      void loadProfiles()
    }
  }

  // Abre un crash del historial en su diálogo y cierra el picker.
  // Los textos se leen de sus registros al abrir (los viejos no los traen).
  function openCrash(id: string): void {
    emitClose()
    void openHistoryCrash(id)
  }

  // Limpia todo el historial de crashes (pide confirmación con doble pulsación).
  function clearAllCrashes(): void {
    if (!armedClearCrashes.value) {
      armedClearCrashes.value = true
      return
    }
    armedClearCrashes.value = false
    void clearCrashes().then(() => {
      notify({ type: 'success', title: 'Historial limpiado', message: 'Se borraron los fallos guardados.' })
    })
  }

  // Etiqueta corta de un crash (motivo + fecha).
  function crashSubtitle(entry: CrashReport): string {
    const date = formatCrashDate(entry.timestamp)
    const reason = reasonLabel(entry.reason, entry.exitCode)
    return date !== '' ? `${reason} · ${date}` : reason
  }

  // --- Pestaña Versiones: instaladas con buscador y filtro por tipo ---
  // Texto del buscador.
  const query = ref<string>('')
  // Filtro por tipo (todas las instaladas mandan por defecto).
  const typeFilter = ref<string>('all')
  // Id elegido ahora mismo.
  const selectedId = computed<string | null>(() => selection.value?.id ?? null)
  // Filtros leídos de los types reales de las instaladas (sin lista fija):
  // Todas + un filtro por cada type distinto que haya instalado.
  const typeOptions = computed<UiSelectOption[]>(() => {
    const seen = new Set<string>()
    for (const entry of installed.value) {
      if (entry.type !== '') {
        seen.add(entry.type)
      }
    }
    const options: UiSelectOption[] = [{ value: 'all', label: 'Todas' }]
    for (const type of Array.from(seen).sort()) {
      options.push({ value: type, label: typeLabel(type) })
    }
    return options
  })
  // Instaladas según buscador y filtro.
  const filtered = computed<DownloadVersion[]>(() => {
    const term = query.value.trim().toLowerCase()
    return installed.value.filter((entry) => {
      if (typeFilter.value !== 'all' && entry.type !== typeFilter.value) {
        return false
      }
      return term === '' || entry.id.toLowerCase().includes(term)
    })
  })
  // Elige y cierra (juego directo, se guarda al toque).
  function choose(id: string): void {
    select(id)
    emitClose()
  }

  // --- Pestaña Perfiles: creados de antemano, con buscador y filtros ---
  // Perfiles del backend (se recargan tras cada alta, edición o borrado).
  const profiles = ref<GameProfile[]>([])
  // Carga de perfiles en curso.
  const profilesLoading = ref<boolean>(false)
  // Error de carga (vacío = sin error).
  const profilesError = ref<string>('')
  // Vuelo en curso (no se duplica al cambiar de pestaña rápido).
  let profilesInflight: Promise<void> | null = null
  // Texto del buscador de perfiles.
  const profileQuery = ref<string>('')
  // Filtro por modloader (todos mandan por defecto).
  const profileFilter = ref<string>('all')
  // Filtros leídos de los modloaders reales de los perfiles (sin lista
  // fija): Todos + uno por cada modloader distinto que haya creado.
  const profileOptions = computed<UiSelectOption[]>(() => {
    const seen = new Set<string>()
    for (const entry of profiles.value) {
      seen.add(entry.modLoader.trim().toLowerCase())
    }
    const options: UiSelectOption[] = [{ value: 'all', label: 'Todos' }]
    for (const loader of Array.from(seen).sort()) {
      const key = loader === '' ? 'vanilla' : loader
      if (!options.some((option) => option.value === key)) {
        options.push({ value: key, label: loaderLabel(loader) })
      }
    }
    return options
  })
  // Perfiles según buscador y filtro.
  const filteredProfiles = computed<GameProfile[]>(() => {
    const term = profileQuery.value.trim().toLowerCase()
    return profiles.value.filter((entry) => {
      if (profileFilter.value !== 'all') {
        const loader = entry.modLoader.trim().toLowerCase() === '' ? 'vanilla' : entry.modLoader.trim().toLowerCase()
        if (loader !== profileFilter.value) {
          return false
        }
      }
      if (term === '') {
        return true
      }
      return (
        entry.name.toLowerCase().includes(term) || entry.version.toLowerCase().includes(term)
      )
    })
  })
  // Carga los perfiles creados (una vez por apertura, con reintento).
  async function loadProfiles(): Promise<void> {
    if (profilesInflight !== null) {
      await profilesInflight
      return
    }
    profilesInflight = (async () => {
      profilesLoading.value = true
      profilesError.value = ''
      try {
        profiles.value = await listGameProfiles()
      } catch {
        profilesError.value = 'No se pudieron cargar los perfiles.'
      } finally {
        profilesLoading.value = false
      }
    })()
    try {
      await profilesInflight
    } finally {
      profilesInflight = null
    }
  }
  // Icono visible de un perfil (preset, imagen propia o vacío = punto).
  function profileDisplayIcon(profile: GameProfile): string {
    return profileIconSrc(profile.icon)
  }
  // Reintenta la carga de perfiles.
  function retryProfiles(): void {
    void loadProfiles()
  }
  // Elige un perfil y cierra (su versión pasa a ser la jugable).
  function chooseProfile(profile: GameProfile): void {
    selectProfile(profile.name, profile.version)
    emitClose()
  }
  // Nombre del perfil elegido ahora mismo (vacío = juego directo).
  const selectedProfile = computed<string>(() => selectedProfileName.value)

  // --- Alta y edición de perfiles (formulario dentro de la pestaña) ---
  // Formulario abierto o cerrado.
  const formOpen = ref<boolean>(false)
  // Perfil en edición (nulo = creando uno nuevo).
  const editingProfile = ref<GameProfile | null>(null)
  // Borrado armado (pide confirmación antes de borrar de verdad).
  const confirmDeleteName = ref<string>('')

  // Cierra el formulario (sale de la pila de Escape).
  function closeForm(): void {
    if (formOpen.value) {
      formOpen.value = false
      editingProfile.value = null
      popEscapeHandler(closeForm)
    }
  }

  // Abre el alta de un perfil nuevo.
  function openCreateForm(): void {
    confirmDeleteName.value = ''
    editingProfile.value = null
    if (!formOpen.value) {
      formOpen.value = true
      pushEscapeHandler(closeForm)
    }
  }

  // Abre la edición de un perfil creado.
  function openEditForm(profile: GameProfile): void {
    confirmDeleteName.value = ''
    editingProfile.value = profile
    if (!formOpen.value) {
      formOpen.value = true
      pushEscapeHandler(closeForm)
    }
  }

  // Tras guardar: recarga, marca el perfil como forma de jugar y avisa.
  async function afterFormSaved(profileName: string, profileVersion: string): Promise<void> {
    closeForm()
    selectProfile(profileName, profileVersion)
    await loadProfiles()
    notify({ type: 'success', title: 'Perfil guardado', message: profileName })
  }

  // Borra en dos toques (el primero arma, el segundo confirma).
  async function removeProfile(profile: GameProfile): Promise<void> {
    if (confirmDeleteName.value !== profile.name) {
      confirmDeleteName.value = profile.name
      return
    }
    confirmDeleteName.value = ''
    const ok = await deleteGameProfile(profile.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar el perfil.' })
      return
    }
    if (selectedProfile.value === profile.name) {
      select(null)
    }
    await loadProfiles()
    notify({ type: 'success', title: 'Perfil borrado', message: profile.name })
  }

  // Cierra el formulario primero; si no hay, cierra el modal.
  function requestClose(): void {
    if (formOpen.value) {
      closeForm()
      return
    }
    emitClose()
  }

  // --- Presentación viva: orden, vista previa y teclado (sin backend) ---
  // Orden por fecha (true = nuevas primero).
  const sortNewest = ref<boolean>(true)
  // Fila bajo el puntero o el foco (nulo = se enseña la elegida).
  const hoveredVersionId = ref<string | null>(null)
  const hoveredProfileName = ref<string | null>(null)

  // Invierte el orden por fecha de las instaladas.
  function toggleSort(): void {
    sortNewest.value = !sortNewest.value
  }

  // Marca la versión en vista previa (nulo = volver a la elegida).
  function setHovered(id: string | null): void {
    hoveredVersionId.value = id
  }

  // Marca el perfil en vista previa (nulo = volver al elegido).
  function setHoveredProfile(name: string | null): void {
    hoveredProfileName.value = name
  }

  // Instaladas según buscador y filtro, ordenadas por fecha (sin fecha al final).
  const sortedVersions = computed<DownloadVersion[]>(() => {
    const list = filtered.value.slice()
    list.sort((first, second) => {
      const dateA = first.time !== '' ? first.time : '0000-00-00'
      const dateB = second.time !== '' ? second.time : '0000-00-00'
      const byDate = sortNewest.value ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB)
      return byDate !== 0 ? byDate : first.id.localeCompare(second.id)
    })
    return list
  })

  // Perfiles según buscador y filtro, ordenados por nombre.
  const sortedProfiles = computed<GameProfile[]>(() =>
    filteredProfiles.value.slice().sort((first, second) => first.name.localeCompare(second.name)),
  )

  // Versión en vista previa: la señalada si sigue instalada, si no la elegida.
  const previewVersion = computed<DownloadVersion | null>(
    () => installed.value.find((entry) => entry.id === hoveredVersionId.value) ?? selection.value,
  )
  // Meta visible de la vista previa (vacía si no hay nada que enseñar).
  const previewVersionMeta = computed<string>(() =>
    previewVersion.value !== null ? versionMeta(previewVersion.value) : '',
  )
  // Perfil en vista previa: el señalado si existe, si no el elegido.
  const previewProfile = computed<GameProfile | null>(
    () =>
      profiles.value.find((entry) => entry.name === hoveredProfileName.value) ??
      profiles.value.find((entry) => entry.name === selectedProfile.value) ??
      null,
  )

  // Subtítulo vivo del encabezado (cuenta según la pestaña visible).
  const headerSubtitle = computed<string>(() => {
    if (activeTab.value === 'crashes') {
      if (crashHistory.value.length === 0) {
        return 'Sin fallos guardados'
      }
      return crashHistory.value.length === 1
        ? '1 fallo guardado'
        : `${crashHistory.value.length} fallos guardados`
    }
    if (activeTab.value === 'profiles') {
      if (profiles.value.length === 0) {
        return 'Aún no hay perfiles creados'
      }
      return profiles.value.length === 1 ? '1 perfil guardado' : `${profiles.value.length} perfiles guardados`
    }
    if (installed.value.length === 0) {
      return 'Aún no hay versiones instaladas'
    }
    return installed.value.length === 1
      ? '1 instalada · lista para jugar'
      : `${installed.value.length} instaladas · listas para jugar`
  })

  // Recorre las filas con el teclado (flechas mueven el foco, Inicio/Fin saltan).
  function handleListKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return
    }
    const host = event.currentTarget as HTMLElement | null
    if (host === null) {
      return
    }
    const rows = Array.from(host.querySelectorAll<HTMLButtonElement>('button.version-picker-row, button.version-picker-choose'))
    if (rows.length === 0) {
      return
    }
    event.preventDefault()
    if (event.key === 'Home') {
      rows[0]?.focus()
      return
    }
    if (event.key === 'End') {
      rows[rows.length - 1]?.focus()
      return
    }
    const forward = event.key === 'ArrowDown'
    const at = rows.findIndex((row) => row === document.activeElement)
    const next =
      at === -1 ? (forward ? 0 : rows.length - 1) : (at + (forward ? 1 : -1) + rows.length) % rows.length
    rows[next]?.focus()
  }

  // Los perfiles se cargan al abrir (la pestaña los tiene listos).
  void loadProfiles()

  // Escape cierra el formulario primero y luego el modal (pila global:
  // lo de arriba cierra primero).
  useEscape(requestClose)
  return {
    activeTab,
    selectTab,
    hasCrashes,
    crashHistory,
    openCrash,
    crashSubtitle,
    armedClearCrashes,
    clearAllCrashes,
    requestClose,
    installed,
    filtered,
    sortedVersions,
    selectedId,
    query,
    typeFilter,
    typeOptions,
    choose,
    versionMeta,
    profiles,
    filteredProfiles,
    sortedProfiles,
    selectedProfile,
    profileQuery,
    profileFilter,
    profileOptions,
    profilesLoading,
    profilesError,
    retryProfiles,
    chooseProfile,
    loaderLabel,
    formOpen,
    editingProfile,
    confirmDeleteName,
    openCreateForm,
    openEditForm,
    afterFormSaved,
    removeProfile,
    closeForm,
    profileDisplayIcon,
    sortNewest,
    toggleSort,
    setHovered,
    setHoveredProfile,
    previewVersion,
    previewVersionMeta,
    previewProfile,
    headerSubtitle,
    handleListKeydown,
  }
}
