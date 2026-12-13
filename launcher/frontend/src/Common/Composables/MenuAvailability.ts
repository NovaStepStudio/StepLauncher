// Disponibilidad de las entradas del menú que dependen de datos del jugador.
// Un botón solo se pinta si tiene con qué trabajar: capturas, versión de
// Minecraft instalada o mods instalados. Estado compartido y sin persistir:
// se consulta al arrancar y se recalcula cuando cambia el contenido.
import { ref } from 'vue'
import {
  listDownloadedVersions,
  listGameInstances,
  listInstalledContent,
  listScreenshots,
} from '@/Common/NativeWails/Index'

const hasScreenshots = ref<boolean>(false)
const hasInstalledVersions = ref<boolean>(false)
const hasInstalledMods = ref<boolean>(false)
const loaded = ref<boolean>(false)
let pending: Promise<void> | null = null

// Consulta las tres fuentes. Sin backend los bindings devuelven listas vacías
// y los botones quedan ocultos, que es lo correcto en modo navegador.
async function calculate(): Promise<void> {
  try {
    const [shots, versions, globalContent, instances] = await Promise.all([
      listScreenshots(),
      listDownloadedVersions(),
      listInstalledContent('global', ''),
      listGameInstances(),
    ])
    hasScreenshots.value = shots.some((shot) => (shot.path ?? '') !== '')
    hasInstalledVersions.value = versions.length > 0

    let mods = globalContent.some((item) => item.kind === 'mod')
    if (!mods) {
      // El botón Mods instalados también sirve para las instancias.
      for (const instance of instances) {
        const content = await listInstalledContent('instance', instance.name)
        if (content.some((item) => item.kind === 'mod')) {
          mods = true
          break
        }
      }
    }
    hasInstalledMods.value = mods
  } catch {
    hasScreenshots.value = false
    hasInstalledVersions.value = false
    hasInstalledMods.value = false
  } finally {
    loaded.value = true
  }
}

// Primera carga, una sola vez (patrón ensureNewsVisibilityLoaded).
export function ensureMenuAvailability(): Promise<void> {
  if (pending === null) {
    pending = calculate()
  }
  return pending
}

// Recálculo tras instalar/borrar contenido.
export function refreshMenuAvailability(): Promise<void> {
  pending = calculate()
  return pending
}

// Un id sin requisito siempre está disponible; los tres condicionados
// esperan a que la consulta termine para no aparecer y desaparecer.
export function menuAvailable(id: string): boolean {
  if (!loaded.value) {
    return false
  }
  if (id === 'screenshots') return hasScreenshots.value
  if (id === 'version') return hasInstalledVersions.value
  if (id === 'modmanager') return hasInstalledMods.value
  return true
}
