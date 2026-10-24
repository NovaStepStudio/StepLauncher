// Lógica de la pestaña "Mods" del detalle de una instancia.
// Es su propio bloque: lee los mods instalados de la carpeta, los enciende
// o apaga, los enseña en el explorador y los borra en dos toques. Solo
// necesita el nombre de la instancia, así que no depende del padre (que
// mientras tanto puede recargar la ficha sin tocar esto).
import { computed, onMounted, ref } from 'vue'
import { notify } from '@/Common/Components/Ui/Index'
import {
  deleteGameInstanceMod,
  listGameInstanceMods,
  revealGameInstanceMod,
  setGameInstanceModEnabled,
  type InstalledInstanceMod,
} from '@/Common/NativeWails/Index'
import { formatBytesMb } from '../../Format'

// Props de la pestaña.
export interface InstanceModsProps {
  // Instancia abierta.
  name: string
  // Modloader instalado (nulo = vainilla).
  hasLoader: boolean
}

// Tipo de contenido de la instancia (los lee el backend con su nombre).
const KIND_LABELS: Record<string, string> = {
  mods: 'Mods',
  resourcepacks: 'Paquetes de recursos',
  shaderpacks: 'Shaders',
  config: 'Configuración',
}

// Crea el estado de la pestaña.
export function useInstanceMods(props: InstanceModsProps) {
  // Mods instalados en la instancia.
  const mods = ref<InstalledInstanceMod[]>([])
  // Leyendo la carpeta de la instancia.
  const loading = ref<boolean>(false)
  // Mod marcado para borrar (pide el segundo toque).
  const armedRemove = ref<string>('')
  // Aviso de que no hay nada instalado.
  const errorMessage = ref<string>('')

  // Clave estable de un contenido (tipo + nombre).
  function keyOf(mod: InstalledInstanceMod): string {
    return `${mod.kind}:${mod.name}`
  }

  // Título legible del tipo de contenido.
  function kindLabel(kind: string): string {
    return KIND_LABELS[kind] ?? kind
  }

  // Tamaño legible de un contenido.
  function sizeLabel(mod: InstalledInstanceMod): string {
    return formatBytesMb(mod.size)
  }

  // Lista separada por tipo (mods, paquetes, shaders…), para que el usuario
  // no tenga que saber qué carpeta mira el launcher.
  const groups = computed<{ kind: string; label: string; items: InstalledInstanceMod[] }[]>(() => {
    const buckets = new Map<string, InstalledInstanceMod[]>()
    for (const mod of mods.value) {
      const list = buckets.get(mod.kind)
      if (list === undefined) {
        buckets.set(mod.kind, [mod])
      } else {
        list.push(mod)
      }
    }
    return Array.from(buckets.entries())
      .sort((left, right) => left[0].localeCompare(right[0]))
      .map(([kind, items]) => ({ kind, label: kindLabel(kind), items }))
  })

  // Total de contenidos instalados.
  const total = computed<number>(() => mods.value.length)
  // Hay alguno apagado (aviso útil).
  const disabledCount = computed<number>(() => mods.value.filter((mod) => !mod.enabled).length)

  // Relee los contenidos instalados.
  async function refresh(): Promise<void> {
    loading.value = true
    errorMessage.value = ''
    try {
      mods.value = await listGameInstanceMods(props.name)
    } finally {
      loading.value = false
    }
  }

  // Enciende o apaga un contenido al toque.
  async function toggle(mod: InstalledInstanceMod): Promise<void> {
    const ok = await setGameInstanceModEnabled(props.name, mod.kind, mod.name, !mod.enabled)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo cambiar ese contenido.' })
      return
    }
    await refresh()
  }

  // Borra un contenido en dos toques (el primero arma, el segundo borra).
  async function remove(mod: InstalledInstanceMod): Promise<void> {
    const key = keyOf(mod)
    if (armedRemove.value !== key) {
      armedRemove.value = key
      return
    }
    armedRemove.value = ''
    const ok = await deleteGameInstanceMod(props.name, mod.kind, mod.name)
    if (!ok) {
      notify({ type: 'danger', title: 'Sin backend', message: 'No se pudo borrar ese contenido.' })
      return
    }
    notify({ type: 'success', title: 'Borrado', message: mod.title })
    await refresh()
  }

  // Enseña un contenido en el explorador.
  function reveal(mod: InstalledInstanceMod): void {
    void revealGameInstanceMod(props.name, mod.kind, mod.name)
  }

  // ¿Hay modloader instalado? (vivo: puede llegar después de abrir la pestaña).
  const hasLoader = computed<boolean>(() => props.hasLoader)

  // Recarga al abrir la pestaña.
  onMounted(() => {
    void refresh()
  })

  return {
    mods,
    loading,
    armedRemove,
    errorMessage,
    groups,
    total,
    disabledCount,
    hasLoader,
    keyOf,
    sizeLabel,
    refresh,
    toggle,
    remove,
    reveal,
  }
}