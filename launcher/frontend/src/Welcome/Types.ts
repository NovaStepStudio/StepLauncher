// Tipos del dominio Welcome (pantalla de bienvenida del primer arranque).
// La pantalla no es un modal: vive encima del menú real y su panel es
// translúcido a propósito (el usuario ve su launcher detrás mientras
// personaliza; no hay ninguna maqueta ni vista previa aparte).
// Identificadores en inglés; textos visibles en español.
import type { AnimatedIcon } from '@/MainMenu/Types'
import Sparkles from '@animated-color-icons/lucide-vue/Sparkles.vue'
import Compass from '@animated-color-icons/lucide-vue/Compass.vue'
import Wand2 from '@animated-color-icons/lucide-vue/Wand2.vue'
import SlidersHorizontal from '@animated-color-icons/lucide-vue/SlidersHorizontal.vue'
import UserPlus from '@animated-color-icons/lucide-vue/UserPlus.vue'
import Sparkle from '@animated-color-icons/lucide-vue/Sparkle.vue'
import PartyPopper from '@animated-color-icons/lucide-vue/PartyPopper.vue'

// Identificador de cada paso del recorrido.
export type WelcomeStepId =
  | 'welcome'
  | 'intro'
  | 'personalize'
  | 'configure'
  | 'account'
  | 'almost'
  | 'done'

// Ficha de un paso del recorrido (la pintado la vista y el grafo de pasos).
export interface WelcomeStepMeta {
  id: WelcomeStepId
  // Nombre corto del grafo de pasos (no cabe el título entero).
  short: string
  // Título grande de la cabecera del paso.
  title: string
  // Texto de apoyo bajo el título.
  subtitle: string
  icon: AnimatedIcon
}

// El recorrido, en orden. El orden de aquí es el que usan el grafo de pasos,
// los botones Atrás/Continuar y el resumen final.
export const WELCOME_STEPS: WelcomeStepMeta[] = [
  {
    id: 'welcome',
    short: 'Inicio',
    title: 'Bienvenido',
    subtitle: 'Tu launcher de Minecraft, listo para jugar.',
    icon: Sparkles,
  },
  {
    id: 'intro',
    short: 'Intro',
    title: 'Introducción rápida',
    subtitle: 'Lo que StepLauncher hace por ti.',
    icon: Compass,
  },
  {
    id: 'personalize',
    short: 'Personaliza',
    title: 'Personalización',
    subtitle: 'Dale tucolor al launcher: se ve detrás, en directo.',
    icon: Wand2,
  },
  {
    id: 'configure',
    short: 'Ajustes',
    title: 'Configuración del launcher',
    subtitle: 'Lo básico para que juegue a tu manera.',
    icon: SlidersHorizontal,
  },
  {
    id: 'account',
    short: 'Cuenta',
    title: 'Crear una cuenta',
    subtitle: 'Necesitas una para jugar con tu nombre.',
    icon: UserPlus,
  },
  {
    id: 'almost',
    short: 'Opcional',
    title: 'Casi listos',
    subtitle: 'Dos extras que puedes dejar para luego.',
    icon: Sparkle,
  },
  {
    id: 'done',
    short: 'Listo',
    title: 'Terminado',
    subtitle: 'Todo en su sitio. A jugar.',
    icon: PartyPopper,
  },
]