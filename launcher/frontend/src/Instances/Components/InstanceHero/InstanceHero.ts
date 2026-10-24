// Lógica del héroe de una instancia: banner, identidad y el ÚNICO editor
// de sus datos. Antes el título y la descripción estaban en una tarjeta de
// "Datos" dentro de Ajustes y el icono/fondo en otra tarjeta aparte: para
// cambiar el nombre de una instancia había que entrar a Ajustes a buscarlo.
// Aquí el lápiz del héroe abre un único formulario con nombre visible,
// descripción, grupo, etiquetas, marcas, icono y fondo: todo junto y en el
// sitio donde se mira lo que se quiere cambiar.
// Ojo con el nombre: la carpeta es la clave técnica del backend y no se
// cambia; el "nombre visible" (título) es lo que ve el usuario y sí es
// editable, y es el que sale en la lista y en el resumen.
// Guardar avisa con 'saved' para que el padre recargue la ficha.
import { computed, ref, watch } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  importGameInstanceAsset,
  pickGameInstanceAssetFile,
  updateGameInstanceMetadata,
  type InstanceDetail,
} from '@/Common/NativeWails/Index'
import { formatBackendDate, formatPlayTime, formatRelativeDate } from '../../Format'
import type { InstanceIdentityDraft } from '../../Types'

// Props del héroe.
export interface InstanceHeroProps {
  // Ficha completa de la instancia.
  detail: InstanceDetail
  // Icono y fondo resueltos (vacío = sin imagen).
  iconUrl: string
  bannerUrl: string
  // Recuentos que salen en las pestañas (solo informativo).
  shotsCount: number
  modsCount: number
  // Etiqueta del modloader instalado.
  loaderLabel: string
  // Versión configurada para jugar (vacía = sin fijar).
  playVersion: string
  // Estado del botón de juego.
  playLabel: string
  playDisabled: boolean
}

// Crea el estado del héroe. Recibe el aviso de guardado ya cableado desde
// el .vue: cada escritura correcta pide al padre recargar la ficha.
export function useInstanceHero(
  props: InstanceHeroProps,
  emit: { (event: 'saved'): void },
) {
  // Editor abierto o cerrado.
  const editing = ref<boolean>(false)
  // Borrador de los datos de la ficha.
  const editTitle = ref<string>('')
  const editDescription = ref<string>('')
  const editGroup = ref<string>('')
  const editTags = ref<string>('')
  const editFavorite = ref<boolean>(false)
  const editPinned = ref<boolean>(false)
  // Avisos locales del formulario.
  const formError = ref<string>('')
  const formNotice = ref<string>('')
  // Guardando datos o importando una imagen.
  const saving = ref<boolean>(false)
  const assetBusy = ref<boolean>(false)
  const assetError = ref<string>('')

  // Título visible (vacío = se enseña el nombre clave de la carpeta).
  const displayTitle = computed<string>(() =>
    props.detail.title.trim() !== '' ? props.detail.title : props.detail.name,
  )
  // ¿El título visible está vacío (se está enseñando la clave)?
  const titleIsKey = computed<boolean>(() => props.detail.title.trim() === '')
  // Subtítulo bajo el título: la clave técnica de la carpeta (solo si no es el
  // propio título), más el grupo y las etiquetas.
  const subtitle = computed<string>(() =>
    [
      props.detail.title.trim() === '' ? '' : props.detail.name,
      props.detail.group.trim(),
      props.detail.tags.join(', '),
    ]
      .filter((part) => part !== '')
      .join(' · '),
  )
  // Descripción larga (vacía = sin describir).
  const description = computed<string>(() => props.detail.description.trim())
  // Fecha de creación de la carpeta.
  const createdLabel = computed<string>(() => formatBackendDate(props.detail.createdAt))
  // Última sesión ("Hoy", "Ayer", "Hace 3 días"; vacío = nunca jugada).
  const lastPlayedLabel = computed<string>(() => formatRelativeDate(props.detail.lastPlayed))

  // Escribe los metadatos que ya tiene la ficha, cambiando solo lo pedido
  // (así cambiar el título no pisa grupo, etiquetas ni imágenes).
  async function patchMetadata(patch: Partial<InstanceIdentityDraft> & { icon?: string; banner?: string }): Promise<string | null> {
    return updateGameInstanceMetadata(props.detail.name, {
      title: patch.title ?? props.detail.title,
      description: patch.description ?? props.detail.description,
      icon: patch.icon ?? props.detail.icon,
      banner: patch.banner ?? props.detail.banner,
      group: patch.group ?? props.detail.group,
      tags: patch.tags ?? props.detail.tags,
      favorite: patch.favorite ?? props.detail.favorite,
      pinned: patch.pinned ?? props.detail.pinned,
    })
  }

  // Abre el editor con lo que hay guardado.
  function startEdit(): void {
    formError.value = ''
    formNotice.value = ''
    editTitle.value = props.detail.title
    editDescription.value = props.detail.description
    editGroup.value = props.detail.group
    editTags.value = props.detail.tags.join(', ')
    editFavorite.value = props.detail.favorite
    editPinned.value = props.detail.pinned
    editing.value = true
  }

  // Cierra el editor sin guardar.
  function cancelEdit(): void {
    editing.value = false
    formError.value = ''
    formNotice.value = ''
  }

  // Abre o cierra el editor (el lápiz del héroe).
  function toggleEdit(): void {
    if (editing.value) {
      cancelEdit()
      return
    }
    startEdit()
  }

  // Marca o desmarca favorita o fijada al toque, sin abrir el editor.
  async function toggleFlag(kind: 'favorite' | 'pinned'): Promise<void> {
    if (saving.value) {
      return
    }
    saving.value = true
    try {
      const failure = await patchMetadata(
        kind === 'favorite'
          ? { favorite: !props.detail.favorite }
          : { pinned: !props.detail.pinned },
      )
      if (failure !== null) {
        notify({ type: 'danger', title: 'No se pudo guardar', message: failure })
        return
      }
      notify({
        type: 'success',
        title: kind === 'favorite' ? 'Marca actualizada' : 'Orden actualizado',
        message: displayTitle.value,
      })
      emit('saved')
    } finally {
      saving.value = false
    }
  }

  // Guarda el borrador de identidad y avisa al padre para que recargue.
  async function submitEdit(): Promise<void> {
    if (saving.value) {
      return
    }
    formError.value = ''
    formNotice.value = ''
    const draft: InstanceIdentityDraft = {
      title: editTitle.value.trim(),
      description: editDescription.value.trim(),
      group: editGroup.value.trim(),
      tags: editTags.value.split(',').map((tag) => tag.trim()).filter((tag) => tag !== ''),
      favorite: editFavorite.value,
      pinned: editPinned.value,
    }
    // Sin título visible solo se vería la carpeta: se avisa en vez de perder
    // la descripción o el grupo que sí escribió.
    if (draft.title === '' && (draft.description !== '' || draft.group !== '' || draft.tags.length > 0)) {
      formNotice.value = 'Ponle un nombre visible: si no, solo se verá el nombre de la carpeta.'
      return
    }
    saving.value = true
    try {
      const failure = await patchMetadata(draft)
      if (failure !== null) {
        formError.value = failure
        return
      }
      editing.value = false
      notify({ type: 'success', title: 'Datos guardados', message: draft.title !== '' ? draft.title : props.detail.name })
      emit('saved')
    } finally {
      saving.value = false
    }
  }

  // Elige e importa el icono o el fondo (mismo camino que el alta).
  async function pickAsset(kind: 'icon' | 'banner'): Promise<void> {
    if (assetBusy.value) {
      return
    }
    assetError.value = ''
    assetBusy.value = true
    try {
      const src = await pickGameInstanceAssetFile()
      if (src === '') {
        return
      }
      const imported = await importGameInstanceAsset(props.detail.name, kind, src)
      if (imported.rel === null) {
        assetError.value = imported.error ?? 'No se pudo importar la imagen.'
        return
      }
      const failure = await patchMetadata(kind === 'icon' ? { icon: imported.rel } : { banner: imported.rel })
      if (failure !== null) {
        assetError.value = failure
        return
      }
      notify({
        type: 'success',
        title: kind === 'icon' ? 'Icono actualizado' : 'Fondo actualizado',
        message: displayTitle.value,
      })
      emit('saved')
    } finally {
      assetBusy.value = false
    }
  }

  // Si la ficha cambia desde fuera (respaldo, clonado), el editor abierto se
  // resincroniza para no guardar datos viejos.
  watch(
    () => [props.detail.title, props.detail.description, props.detail.group, props.detail.tags.join(',')],
    () => {
      if (editing.value) {
        startEdit()
      }
    },
  )

  return {
    editing,
    editTitle,
    editDescription,
    editGroup,
    editTags,
    editFavorite,
    editPinned,
    formError,
    formNotice,
    saving,
    assetBusy,
    assetError,
    displayTitle,
    titleIsKey,
    subtitle,
    description,
    createdLabel,
    lastPlayedLabel,
    toggleEdit,
    cancelEdit,
    toggleFlag,
    submitEdit,
    pickAsset,
    formatPlayTime,
  }
}