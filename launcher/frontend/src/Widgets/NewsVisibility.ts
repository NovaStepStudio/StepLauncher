// Visibilidad global del widget de noticias de Minecraft.
// El interruptor vive en Ajustes > General y en Apariencia > Menú principal
// ("Mostrar noticias de Minecraft"): aquí solo el estado compartido que leen
// el menú y la tarjeta. Persiste en launcher_config.json cuando hay backend
// (binding SetNewsEnabled) y vale en memoria cuando no lo hay. Sin backend no
// hay fetch que desactivar: la tarjeta tampoco pide nada en ese caso.
import { ref } from 'vue'
import { IsNewsEnabled, SetNewsEnabled } from '@/Common/NativeWails/Index'

// Visible por defecto (primera noticia del feed oficial).
const visible = ref<boolean>(true)

// Promesa única de carga inicial (evita pedir el valor varias veces).
let loaded: Promise<void> | null = null

// Carga el valor guardado (una sola vez; sin backend conserva el defecto).
export function ensureNewsVisibilityLoaded(): Promise<void> {
  if (loaded !== null) {
    return loaded
  }
  loaded = (async () => {
    try {
      const saved = await IsNewsEnabled()
      if (typeof saved === 'boolean') {
        visible.value = saved
      }
    } catch {
      // Sin backend: vale el defecto en memoria.
    }
  })()
  return loaded
}

// Dice si el widget de noticias debe mostrarse.
export function isNewsVisible(): boolean {
  return visible.value
}

// Referencia reactiva para plantillas (v-if del menú).
export const newsVisible = visible

// Guarda el interruptor (al toque, como el resto de ajustes).
export function setNewsVisible(value: boolean): void {
  visible.value = value
  void SetNewsEnabled(value).catch(() => {
    // Sin backend: solo vale en memoria.
  })
}
