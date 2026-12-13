// Lógica de la tarjeta de instancia de la lista.
// Recibe la fila ya resuelta (datos del backend + arte + estado de la
// descarga en curso) y avisa qué se quiere hacer: abrirla, jugarla,
// cambiar sus marcas o administrarla (editar, clonar, borrar). No guarda
// estado propio más allá del menú de opciones.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { GameInstance } from '@/Common/NativeWails/Index'
import {
  cloneGameInstance,
  deleteGameInstance,
  openGameInstanceFolder,
} from '@/Common/NativeWails/Index'
import { notify } from '@/Common/Components/Ui/Index'
import { formatPlayTime, formatRelativeDate } from '../../Format'

// Emisor de eventos de la tarjeta.
export type InstanceCardEmit = {
  (event: 'open'): void
  (event: 'play'): void
  (event: 'toggle', kind: 'favorite' | 'pinned'): void
  (event: 'deleted'): void
  (event: 'changed'): void
}

// Props de la tarjeta.
export interface InstanceCardProps {
  // Fila de la instancia (datos del backend).
  entry: GameInstance
  // Icono y fondo resueltos (vacío = sin imagen o aún cargando).
  iconUrl: string
  bannerUrl: string
  // Etiqueta del modloader instalado (vacía = vainilla).
  loaderLabel: string
  // La versión a jugar de la instancia (vacía = sin fijar).
  playVersion: string
  // Texto del botón de juego.
  playLabel: string
  // No se puede jugar ahora mismo.
  playDisabled: boolean
  // La instancia recibe una descarga (pinta el progreso).
  downloading: boolean
  // Progreso de esa descarga (0-100).
  downloadPercent: number
  // Vista densa (una fila) o tarjeta con fondo.
  layout: 'cards' | 'rows'
  // Descripción de la instancia (vacía = sin describir).
  description: string
}

// Crea el estado derivado de la tarjeta.
export function useInstanceCard(props: InstanceCardProps, emit: InstanceCardEmit) {
  // Título visible (el nombre de la carpeta es la clave técnica).
  const title = computed<string>(() =>
    props.entry.title.trim() !== '' ? props.entry.title : props.entry.name,
  )
  // ¿Hay título visible propio? Si no, el nombre de la carpeta hace de título y
  // no se repite debajo (solo se enseña la clave cuando el título es otro).
  const usesKeyAsTitle = computed<boolean>(() => props.entry.title.trim() === '')

  // Etiquetas que se enseñan (las cuatro primeras; el resto va como "+n").
  const visibleTags = computed<string[]>(() => props.entry.tags.slice(0, 3))
  // Etiquetas que se esconden detrǭs del contador.
  const hiddenTags = computed<number>(() => Math.max(0, props.entry.tags.length - visibleTags.value.length))

  // Etiqueta de versiones de la instancia.
  const versionsLabel = computed<string>(() =>
    `${props.entry.versions.length} ${props.entry.versions.length === 1 ? 'versión' : 'versiones'}`,
  )

  // Tiempo jugado de la instancia.
  const playTimeLabel = computed<string>(() => formatPlayTime(props.entry.playTime))

  // Última sesión ("Hoy", "Ayer", "Hace 3 días"; vacío = nunca jugada).
  const lastPlayedLabel = computed<string>(() => formatRelativeDate(props.entry.lastPlayed))

  // Marcas de la cabecera (fijada y favorita van arriba a la derecha).
  function flagLabel(kind: 'favorite' | 'pinned'): string {
    const on = kind === 'favorite' ? props.entry.favorite : props.entry.pinned
    const name = title.value
    if (kind === 'favorite') {
      return on ? `Quitar ${name} de favoritas` : `Marcar ${name} favorita`
    }
    return on ? `Soltar ${name}` : `Fijar ${name} arriba`
  }

  // Título emergente de una marca.
  function flagTitle(kind: 'favorite' | 'pinned'): string {
    const on = kind === 'favorite' ? props.entry.favorite : props.entry.pinned
    return kind === 'favorite'
      ? (on ? 'Favorita (toca para quitar)' : 'Marcar favorita')
      : (on ? 'Fijada (toca para soltar)' : 'Fijar arriba')
  }

  // Menú de opciones y administración.
  const menuOpen = ref<boolean>(false)
  const cloneOpen = ref<boolean>(false)
  const cloneName = ref<string>(`${props.entry.name}-copia`)
  const cloneCopyVersions = ref<boolean>(true)
  const cloneError = ref<string>('')
  const cloning = ref<boolean>(false)
  const confirmDelete = ref<boolean>(false)

  function toggleMenu(): void {
    menuOpen.value = !menuOpen.value
    if (menuOpen.value) {
      cloneOpen.value = false
      confirmDelete.value = false
    }
  }

  function closeMenu(): void {
    menuOpen.value = false
  }

  function openClone(): void {
    cloneName.value = `${props.entry.name}-copia`
    cloneCopyVersions.value = true
    cloneError.value = ''
    confirmDelete.value = false
    cloneOpen.value = true
    menuOpen.value = false
  }

  function cancelClone(): void {
    cloneOpen.value = false
    cloneError.value = ''
  }

  // Clona la instancia.
  async function submitClone(): Promise<void> {
    const target = cloneName.value.trim()
    if (target === '') {
      cloneError.value = 'El clon necesita un nombre.'
      return
    }
    cloneError.value = ''
    cloning.value = true
    try {
      const failure = await cloneGameInstance(props.entry.name, target, cloneCopyVersions.value)
      if (failure !== null) {
        cloneError.value = failure.includes('already exists') ? 'Ya existe una instancia con ese nombre.' : failure
        return
      }
      cloneOpen.value = false
      notify({ type: 'success', title: 'Instancia clonada', message: target })
      emit('changed')
    } finally {
      cloning.value = false
    }
  }

  // Abre la carpeta de la instancia en el explorador.
  async function openFolder(): Promise<void> {
    const ok = await openGameInstanceFolder(props.entry.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo abrir la carpeta.' })
    }
  }

  // Borra en dos toques (el primero arma, el segundo confirma).
  async function remove(): Promise<void> {
    if (!confirmDelete.value) {
      confirmDelete.value = true
      return
    }
    confirmDelete.value = false
    const ok = await deleteGameInstance(props.entry.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar la instancia.' })
      return
    }
    notify({ type: 'success', title: 'Instancia borrada', message: props.entry.name })
    emit('deleted')
  }

  // Cierra el men(exports) con Escape.
  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (menuOpen.value) {
        menuOpen.value = false
      }
      if (cloneOpen.value) {
        cloneOpen.value = false
      }
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown)
  })

  return {
    title,
    usesKeyAsTitle,
    visibleTags,
    hiddenTags,
    versionsLabel,
    playTimeLabel,
    lastPlayedLabel,
    flagLabel,
    flagTitle,
    // Administración
    menuOpen,
    cloneOpen,
    cloneName,
    cloneCopyVersions,
    cloneError,
    cloning,
    confirmDelete,
    toggleMenu,
    closeMenu,
    openFolder,
    openClone,
    cancelClone,
    submitClone,
    remove,
  }
}