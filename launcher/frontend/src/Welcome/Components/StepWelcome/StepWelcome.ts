// Lógica del paso de Bienvenida.
// Solo los tres avances que el usuario va a ver, cada uno con su icono
// animado (sin estado: es una pantalla de lectura).

import Wand2Icon from '@animated-color-icons/lucide-vue/Wand2.vue'
import SlidersIcon from '@animated-color-icons/lucide-vue/SlidersHorizontal.vue'
import UserPlusIcon from '@animated-color-icons/lucide-vue/UserPlus.vue'

export function useStepWelcome() {
  // Los tres bloques del recorrido, en orden.
  const highlights = [
    { icon: Wand2Icon, text: 'Pondrás tus colores y efectos: se ve detrás, al instante.' },
    { icon: SlidersIcon, text: 'Dejarás el launcher como quieres: memoria, Java y avisos.' },
    { icon: UserPlusIcon, text: 'Crearás tu cuenta para jugar con tu nombre.' },
  ]

  return { highlights }
}