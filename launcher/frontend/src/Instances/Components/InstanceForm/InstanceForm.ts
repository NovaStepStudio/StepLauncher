// Lógica del alta de instancias (nombre + versión a descargar + datos).
// Crea la carpeta en el backend: la versión inicial se DESCARGA sola (vale
// cualquier id, no solo las instaladas). El icono y el fondo se eligen con
// el explorador y se importan tras crear. El nombre es la clave: sin barras
// ni puntos dobles, como pide el backend. Los textos van en la plantilla.
import { ref } from 'vue'
import {
  createGameInstance,
  importGameInstanceAsset,
  pickGameInstanceAssetFile,
  readProfileIconFile,
  updateGameInstanceMetadata,
} from '@/Common/NativeWails/Index'

// Crea el cableado del alta. Avisa al crear con el nombre.
export function useInstanceForm(emitDone: (name: string) => void) {
  // Campos del alta.
  const name = ref<string>('')
  const version = ref<string>('')
  const title = ref<string>('')
  const description = ref<string>('')
  const group = ref<string>('')
  // Diálogo de descarga para elegir la versión inicial.
  const pickerOpen = ref<boolean>(false)
  // Imagen elegida para el icono (ruta del disco, vacía = sin icono).
  const iconSrc = ref<string>('')
  const iconUrl = ref<string>('')
  // Imagen elegida para el fondo (ruta del disco, vacía = sin fondo).
  const bannerSrc = ref<string>('')
  const bannerUrl = ref<string>('')
  // Error visible (vacío = sin error).
  const formError = ref<string>('')
  // Creando en el backend o con el explorador abierto.
  const busy = ref<boolean>(false)

  // Elige la imagen del icono o del fondo con el explorador.
  async function browseAsset(kind: 'icon' | 'banner'): Promise<void> {
    if (busy.value) {
      return
    }
    busy.value = true
    try {
      const picked = await pickGameInstanceAssetFile()
      if (picked === '') {
        return
      }
      const url = await readProfileIconFile(picked)
      if (kind === 'icon') {
        iconSrc.value = picked
        iconUrl.value = url ?? ''
      } else {
        bannerSrc.value = picked
        bannerUrl.value = url ?? ''
      }
    } finally {
      busy.value = false
    }
  }

  // Elige la versión inicial desde el diálogo.
  function chooseVersion(id: string): void {
    version.value = id
    pickerOpen.value = false
  }
  async function submit(): Promise<void> {
    const cleanName = name.value.trim()
    if (cleanName === '') {
      formError.value = 'La instancia necesita un nombre.'
      return
    }
    if (cleanName.includes('/') || cleanName.includes('\\') || cleanName.includes('..')) {
      formError.value = 'El nombre no puede llevar barras ni puntos dobles.'
      return
    }
    if (version.value.trim() === '') {
      formError.value = 'Elige la versión inicial del manifiesto.'
      return
    }
    formError.value = ''
    busy.value = true
    try {
      const failure = await createGameInstance({
        name: cleanName,
        version: version.value.trim(),
        title: title.value.trim(),
        description: description.value.trim(),
        group: group.value.trim(),
      })
      if (failure !== null) {
        formError.value = failure.includes('already exists') ? 'Ya existe una instancia con ese nombre.' : failure
        return
      }
      await importPickedAssets(cleanName)
      emitDone(cleanName)
    } finally {
      busy.value = false
    }
  }

  // Importa el icono y el fondo elegidos (si la importación falla se avisa
  // pero el alta ya quedó creada).
  async function importPickedAssets(cleanName: string): Promise<void> {
    const jobs: { kind: 'icon' | 'banner'; src: string }[] = []
    if (iconSrc.value !== '') {
      jobs.push({ kind: 'icon', src: iconSrc.value })
    }
    if (bannerSrc.value !== '') {
      jobs.push({ kind: 'banner', src: bannerSrc.value })
    }
    if (jobs.length === 0) {
      return
    }
    const rel: Record<'icon' | 'banner', string> = { icon: '', banner: '' }
    for (const job of jobs) {
      const imported = await importGameInstanceAsset(cleanName, job.kind, job.src)
      if (imported.rel !== null) {
        rel[job.kind] = imported.rel
      }
    }
    if (rel.icon === '' && rel.banner === '') {
      formError.value = 'La instancia se creó, pero no se pudieron importar sus imágenes.'
      return
    }
    const failure = await updateGameInstanceMetadata(cleanName, {
      title: title.value.trim(),
      description: description.value.trim(),
      icon: rel.icon,
      banner: rel.banner,
      group: group.value.trim(),
      tags: [],
      favorite: false,
      pinned: false,
    })
    if (failure !== null) {
      formError.value = 'La instancia se creó, pero sus imágenes no quedaron guardadas.'
    }
  }

  return {
    name,
    version,
    title,
    description,
    group,
    pickerOpen,
    iconSrc,
    iconUrl,
    bannerSrc,
    bannerUrl,
    formError,
    busy,
    browseAsset,
    chooseVersion,
    submit,
  }
}
