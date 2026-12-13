// Registro de intros de la pantalla de carga. El bootstrap y la vista
// previa de Ajustes comparten esta única fuente de verdad.
import type { Component } from 'vue'
import type { IntroId } from '@/Common/Composables/LoadingScreen'
import BootstrapIntro from './Components/BootstrapIntro/BootstrapIntro.vue'
import IntroBastidor from './Components/IntroBastidor/IntroBastidor.vue'
import IntroMarea from './Components/IntroMarea/IntroMarea.vue'
import IntroUmbral from './Components/IntroUmbral/IntroUmbral.vue'
import IntroSintonia from './Components/IntroSintonia/IntroSintonia.vue'
import IntroCenit from './Components/IntroCenit/IntroCenit.vue'

export interface IntroDefinition {
  id: IntroId
  name: string
  description: string
  component: Component
}

export const INTRO_REGISTRY: readonly IntroDefinition[] = [
  {
    id: 'ruleta',
    name: 'Ruleta',
    description: 'Doce cilindros giran hasta dejar STEPLAUNCHER.',
    component: BootstrapIntro,
  },
  {
    id: 'bastidor',
    name: 'Bastidor',
    description: 'Un visor con escuadras enmarca STEPLAUNCHER.',
    component: IntroBastidor,
  },
  {
    id: 'marea',
    name: 'Marea',
    description: 'Ondas de líneas finas acompañan al nombre completo.',
    component: IntroMarea,
  },
  {
    id: 'umbral',
    name: 'Umbral',
    description: 'Dos compuertas se abren sobre un marco central.',
    component: IntroUmbral,
  },
  {
    id: 'sintonia',
    name: 'Sintonía',
    description: 'Un dial de sintonía fija el nombre completo.',
    component: IntroSintonia,
  },
  {
    id: 'cenit',
    name: 'Cénit',
    description: 'Una línea con remates revela el nombre.',
    component: IntroCenit,
  },
]

// Devuelve la intro elegida, con Ruleta como red de seguridad.
export function findIntro(id: IntroId): IntroDefinition {
  return INTRO_REGISTRY.find((entry) => entry.id === id) ?? INTRO_REGISTRY[0]
}
