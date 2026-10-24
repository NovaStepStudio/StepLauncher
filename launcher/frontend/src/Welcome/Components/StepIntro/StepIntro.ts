// Lógica del paso de Introducción rápida.
// Cuatro bloques de lectura sobre lo que el launcher ya trae: no hay estado,
// solo los textos y sus iconos animados.
import Download from '@animated-color-icons/lucide-vue/Download.vue'
import Blocks from '@animated-color-icons/lucide-vue/Blocks.vue'
import Wand2 from '@animated-color-icons/lucide-vue/Wand2.vue'
import UserPlus from '@animated-color-icons/lucide-vue/UserPlus.vue'
import { WELCOME_STEPS } from '../../Types'

export function useStepIntro() {
  // Cabecera del paso (mismo catálogo que el grafo de pasos).
  const meta = WELCOME_STEPS.find((entry) => entry.id === 'intro') ?? WELCOME_STEPS[0]

  // Las cuatro tarjetas, en rejilla de 2 x 2.
  const cards = [
    {
      icon: Download,
      title: 'Versiones y modloaders',
      text: 'Descarga cualquier versión de Minecraft con Forge, Fabric, NeoForge, Quilt o LegacyFabric.',
    },
    {
      icon: Blocks,
      title: 'Instancias aisladas',
      text: 'Cada instancia tiene su carpeta y su Java: puedes tener varias versiones sin pisarse.',
    },
    {
      icon: Wand2,
      title: 'Todo a tu gusto',
      text: 'Colores, efectos, tipografías y botones del menú. Nada se queda a medias.',
    },
    {
      icon: UserPlus,
      title: 'Tus cuentas',
      text: 'La oficial de StepLauncher, una sin conexión o la de tu servidor Yggdrasil.',
    },
  ]

  return { meta, cards }
}