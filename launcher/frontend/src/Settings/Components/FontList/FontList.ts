// Lógica del gestor de tipografías (biblioteca propia del launcher).
// El panel se organiza en tres pestañas: la biblioteca con las fuentes ya
// importadas, la importación de un archivo del disco y el catálogo de Google
// Fonts. Cada fuente puede tener ajustes propios (tipo, tamaño y sombra) que
// solo mandan cuando esa fuente está en uso; si no los tiene, mandan los
// ajustes generales del panel de Apariencia (tamaño y sombra globales).
import { computed, ref } from 'vue'
import { refreshActiveFonts, useAppearance } from '@/Common/Composables/Appearance'
import { notify } from '@/Common/Components/Ui/Index'
import {
  baseFileName,
  customFonts,
  deleteCustomFont,
  googleFontResults,
  importCustomFont,
  importGoogleFontFamily,
  loadCustomFonts,
  saveCustomFont,
  searchGoogleFontsInCatalog,
} from '../../SettingsBackend'
import type { FontSlot } from '../../SettingsBackend'
import type { UiSelectOption } from '@/Common/Components/Ui/UiSelect/UiSelect'

// Tipos de fuente (los mismos del backend, con etiqueta visible).
export const FONT_KIND_OPTIONS: UiSelectOption[] = [
  { value: 'secundary', label: 'Normal (texto)' },
  { value: 'primary', label: 'Destacada (títulos)' },
]

// Etiqueta corta del tipo para la ficha de la biblioteca.
export function fontKindLabel(kind: string): string {
  return kind === 'primary' ? 'Destacada' : 'Normal'
}

// Pestañas del gestor de tipografías.
export type FontTab = 'library' | 'import' | 'google'

// Una pestaña del gestor.
export interface FontTabEntry {
  id: FontTab
  label: string
}

// Pestañas del gestor (la biblioteca lleva la cuenta de fuentes importadas).
export const FONT_TABS: FontTabEntry[] = [
  { id: 'library', label: 'Biblioteca' },
  { id: 'import', label: 'Importar' },
  { id: 'google', label: 'Google Fonts' },
]

// Cuántas fuentes caben en una página de la biblioteca.
const PAGE_SIZE = 6

// Props del gestor (el panel le pasa cómo aplicar una familia elegida).
export interface FontListProps {
  onAssignFont?: (key: 'uiFontFamily' | 'displayFontFamily', value: string) => void
}

// Crea el estado del gestor de tipografías.
export function useFontList(props: FontListProps) {
  // Apariencia global: dice qué fuente está en uso y qué tamaño general
  // hereda cada fuente cuando no tiene tamaño propio.
  const appearance = useAppearance()

  // Pestaña activa.
  const tab = ref<FontTab>('library')
  // Fichas abiertas de la biblioteca (por ruta de la fuente).
  const expandedPaths = ref<string[]>([])
  // Filtro por nombre de la biblioteca.
  const filter = ref<string>('')

  // Nombre para la próxima importación (vacío = el del archivo).
  const nextName = ref<string>('')
  // Tipo elegido para la próxima importación.
  const nextKind = ref<string>('secundary')
  // Importando (evita doble clic).
  const importing = ref<boolean>(false)

  // Página visible de la biblioteca.
  const page = ref<number>(1)

  // Carga inicial (el arranque ya la pide; aquí se reintenta si vino vacía).
  if (customFonts.value.length === 0) {
    void loadCustomFonts()
  }

  // --- Biblioteca ---

  // Fuentes que casan con el filtro (todas si el filtro está vacío).
  const filteredFonts = computed<FontSlot[]>(() => {
    const text = filter.value.trim().toLowerCase()
    if (text === '') {
      return customFonts.value
    }
    return customFonts.value.filter((slot) => slot.name.toLowerCase().includes(text))
  })

  // Total de páginas de la biblioteca (mínimo una).
  const totalPages = computed<number>(() => Math.max(1, Math.ceil(filteredFonts.value.length / PAGE_SIZE)))

  // Fuentes de la página visible.
  const pagedFonts = computed<FontSlot[]>(() => {
    const safe = Math.min(page.value, totalPages.value)
    if (safe !== page.value) {
      page.value = safe
    }
    return filteredFonts.value.slice((safe - 1) * PAGE_SIZE, safe * PAGE_SIZE)
  })

  // Cambia de pestaña (al filtrar, la biblioteca vuelve a la primera página).
  function selectTab(next: FontTab): void {
    tab.value = next
    if (next === 'library') {
      page.value = 1
    }
  }

  // ¿Está abierta la ficha de esta fuente?
  function isExpanded(slot: FontSlot): boolean {
    return expandedPaths.value.includes(slot.path)
  }

  // Abre o cierra la ficha de una fuente.
  function toggleExpanded(slot: FontSlot): void {
    if (isExpanded(slot)) {
      expandedPaths.value = expandedPaths.value.filter((path) => path !== slot.path)
      return
    }
    expandedPaths.value = [...expandedPaths.value, slot.path]
  }

  // Dónde está en uso la fuente (vacío = no está en uso).
  function usageLabel(slot: FontSlot): string {
    if (slot.type === 'secundary' && appearance.uiFont.value === slot.name) {
      return 'Fuente de interfaz'
    }
    if (slot.type === 'primary' && appearance.displayFont.value === slot.name) {
      return 'Fuente destacada'
    }
    return ''
  }

  // Usa la fuente como fuente de interfaz (solo las de tipo Normal).
  function onUseAsInterface(slot: FontSlot): void {
    if (slot.type !== 'secundary') {
      return
    }
    props.onAssignFont?.('uiFontFamily', slot.name)
    refreshActiveFonts()
    notify({
      type: 'success',
      title: 'Fuente aplicada',
      message: `${slot.name} ya es la fuente de la interfaz.`,
    })
  }

  // Usa la fuente como fuente destacada (solo las de tipo Destacada).
  function onUseAsDisplay(slot: FontSlot): void {
    if (slot.type !== 'primary') {
      return
    }
    props.onAssignFont?.('displayFontFamily', slot.name)
    refreshActiveFonts()
    notify({
      type: 'success',
      title: 'Fuente aplicada',
      message: `${slot.name} ya es la fuente de los títulos.`,
    })
  }

  // --- Ajustes propios de cada fuente ---

  // ¿Tiene tamaño propio? (si no, manda el tamaño general).
  function hasOwnSize(slot: FontSlot): boolean {
    return (slot.sizePx ?? 0) > 0
  }

  // ¿Tiene sombra propia? (si no, manda la sombra general).
  function hasOwnShadow(slot: FontSlot): boolean {
    return slot.shadow !== null && slot.shadow !== undefined
  }

  // Tamaño general que le toca a la fuente según su tipo.
  function generalSize(slot: FontSlot): number {
    return slot.type === 'primary' ? appearance.titleSize.value : appearance.textSize.value
  }

  // Guarda una fuente al toque (sin retardo: cada confirmación escribe).
  function saveNow(slot: FontSlot): void {
    void saveCustomFont({ ...slot }).then((saved) => {
      refreshActiveFonts()
      if (!saved) {
        notify({ type: 'danger', title: 'No se pudo guardar la tipografía', message: `${slot.name} no se guardó.` })
      }
    })
  }

  // Cambia el tipo de la fuente (Normal o Destacada): el select ya confirma.
  function onKind(slot: FontSlot, kind: string): void {
    if (kind !== 'primary' && kind !== 'secundary') {
      return
    }
    // Si la fuente estaba en uso, cambia de puesto con ella: si no, se
    // quedaría activa en un rol que ya no le corresponde (y el desplegable
    // del panel principal la mostraría sin lista). El puesto que deja se
    // vuelve a la fuente de fábrica, que es lo único seguro que queda.
    const wasInterface = slot.type === 'secundary' && appearance.uiFont.value === slot.name
    const wasDisplay = slot.type === 'primary' && appearance.displayFont.value === slot.name
    slot.type = kind
    if (wasInterface && kind === 'primary') {
      props.onAssignFont?.('displayFontFamily', slot.name)
      props.onAssignFont?.('uiFontFamily', 'inter')
      notify({
        type: 'info',
        title: 'Tipo cambiado',
        message: `${slot.name} ya es la fuente de los títulos. La de la interfaz vuelve a Inter.`,
      })
    } else if (wasDisplay && kind === 'secundary') {
      props.onAssignFont?.('uiFontFamily', slot.name)
      props.onAssignFont?.('displayFontFamily', 'lexend')
      notify({
        type: 'info',
        title: 'Tipo cambiado',
        message: `${slot.name} ya es la fuente de la interfaz. La de los títulos vuelve a Lexend.`,
      })
    }
    saveNow(slot)
    refreshActiveFonts()
  }

  // Enciende o apaga el tamaño propio de la fuente (el interruptor confirma).
  function onSizeEnabled(slot: FontSlot, enabled: boolean): void {
    slot.sizePx = enabled ? generalSize(slot) : 0
    saveNow(slot)
  }

  // Cambia el tamaño propio (vista previa sin guardar).
  function onSize(slot: FontSlot, size: number): void {
    slot.sizePx = Math.min(56, Math.max(10, Math.round(size)))
    refreshActiveFonts()
  }

  // Confirma el tamaño al soltar (guarda al toque).
  function onSizeCommit(slot: FontSlot): void {
    saveNow(slot)
  }

  // Enciende o apaga la sombra propia de la fuente (el interruptor confirma).
  function onShadowEnabled(slot: FontSlot, enabled: boolean): void {
    slot.shadow = enabled ? { color: '#000000', blur: 4, offsetX: 0, offsetY: 2 } : null
    saveNow(slot)
  }

  // Cambia el color de la sombra propia (vista previa sin guardar).
  function onShadowColor(slot: FontSlot, color: string): void {
    if (slot.shadow === null || slot.shadow === undefined) {
      return
    }
    if (/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(color)) {
      slot.shadow.color = color
    }
  }

  // Confirma el color al cerrar el popup (guarda al toque).
  function onShadowColorCommit(slot: FontSlot): void {
    saveNow(slot)
  }

  // Cambia el desenfoque de la sombra (vista previa sin guardar).
  function onShadowBlur(slot: FontSlot, blur: number): void {
    if (slot.shadow === null || slot.shadow === undefined) {
      return
    }
    slot.shadow.blur = Math.min(12, Math.max(0, Math.round(blur)))
    refreshActiveFonts()
  }

  // Confirma el desenfoque al soltar (guarda al toque).
  function onShadowBlurCommit(slot: FontSlot): void {
    saveNow(slot)
  }

  // Cambia el desplazamiento de la sombra (vista previa sin guardar).
  function onShadowOffset(slot: FontSlot, axis: 'x' | 'y', value: number): void {
    if (slot.shadow === null || slot.shadow === undefined) {
      return
    }
    const clamped = Math.min(8, Math.max(-8, Math.round(value)))
    if (axis === 'x') {
      slot.shadow.offsetX = clamped
    } else {
      slot.shadow.offsetY = clamped
    }
    refreshActiveFonts()
  }

  // Confirma el desplazamiento al soltar (guarda al toque).
  function onShadowOffsetCommit(slot: FontSlot): void {
    saveNow(slot)
  }

  // Elimina la fuente (archivo + registro) con aviso del resultado.
  async function onDelete(slot: FontSlot): Promise<void> {
    const deleted = await deleteCustomFont(baseFileName(slot.path))
    refreshActiveFonts()
    if (deleted) {
      notify({ type: 'success', title: 'Tipografía eliminada', message: `${slot.name} se quitó de la biblioteca.` })
    } else {
      notify({ type: 'danger', title: 'No se pudo eliminar', message: `${slot.name} sigue en la biblioteca.` })
    }
  }

  // --- Importar desde el disco ---

  // Importa una tipografía con nombre y tipo elegidos (diálogo nativo).
  async function onImport(): Promise<void> {
    if (importing.value) {
      return
    }
    importing.value = true
    try {
      const result = await importCustomFont(nextKind.value, nextName.value.trim())
      if (result.slot !== null) {
        nextName.value = ''
        refreshActiveFonts()
        notify({
          type: 'success',
          title: 'Tipografía importada',
          message: `${result.slot.name} ya está disponible.`,
        })
        selectTab('library')
      } else if (result.error !== null) {
        notify({ type: 'danger', title: 'No se pudo importar', message: result.error })
      }
    } finally {
      importing.value = false
    }
  }

  // --- Google Fonts (el buscador solo funciona con internet) ---

  // Texto de la búsqueda.
  const googleQuery = ref<string>('')
  // Tipo con el que se importa lo elegido en Google Fonts.
  const googleKind = ref<string>('secundary')
  // Buscando o importando (evita dobles clics).
  const googleBusy = ref<boolean>(false)
  // Ya se buscó alguna vez (para el "sin resultados").
  const googleSearched = ref<boolean>(false)
  // Resultados (los escribe SettingsBackend).
  const googleResults = googleFontResults

  // Busca familias en Google Fonts (texto vacío = no busca).
  async function onGoogleSearch(): Promise<void> {
    const text = googleQuery.value.trim()
    if (text === '' || googleBusy.value) {
      return
    }
    googleBusy.value = true
    googleSearched.value = true
    try {
      const found = await searchGoogleFontsInCatalog(text)
      if (found.length === 0) {
        notify({
          type: 'warning',
          title: 'Sin resultados',
          message: `Google Fonts no devolvió familias para «${text}».`,
        })
      }
    } finally {
      googleBusy.value = false
    }
  }

  // Descarga e importa la familia elegida de Google Fonts.
  async function onGoogleImport(family: string): Promise<void> {
    if (googleBusy.value) {
      return
    }
    googleBusy.value = true
    try {
      const added = await importGoogleFontFamily(family, googleKind.value)
      if (added === null) {
        notify({
          type: 'danger',
          title: 'No se pudo importar',
          message: `No se pudo descargar «${family}» de Google Fonts. Revisa tu conexión.`,
        })
        return
      }
      refreshActiveFonts()
      notify({
        type: 'success',
        title: 'Tipografía importada',
        message: `${added.name} ya está disponible.`,
      })
    } finally {
      googleBusy.value = false
    }
  }

  // Cambia de página sin salirse del rango.
  function prevPage(): void {
    page.value = Math.max(1, page.value - 1)
  }

  // Cambia de página sin salirse del rango.
  function nextPage(): void {
    page.value = Math.min(totalPages.value, page.value + 1)
  }

  return {
    fonts: customFonts,
    filteredFonts,
    pagedFonts,
    page,
    totalPages,
    tab,
    filter,
    expandedPaths,
    selectTab,
    isExpanded,
    toggleExpanded,
    usageLabel,
    onUseAsInterface,
    onUseAsDisplay,
    hasOwnSize,
    hasOwnShadow,
    generalSize,
    nextName,
    nextKind,
    importing,
    onImport,
    googleQuery,
    googleKind,
    googleBusy,
    googleSearched,
    googleResults,
    onGoogleSearch,
    onGoogleImport,
    onKind,
    onSizeEnabled,
    onSize,
    onSizeCommit,
    onShadowEnabled,
    onShadowColor,
    onShadowColorCommit,
    onShadowBlur,
    onShadowBlurCommit,
    onShadowOffset,
    onShadowOffsetCommit,
    onDelete,
    prevPage,
    nextPage,
    fontKindLabel,
    baseFileName,
  }
}
