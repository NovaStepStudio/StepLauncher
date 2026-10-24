// Sección Atajos del panel de configuración (solo datos estáticos).
// El zoom de la interfaz es el primer atajo configurable y funcional.
// Textos visibles en español; identificadores en inglés.
import Keyboard from '@animated-color-icons/lucide-vue/Keyboard.vue'
import type { SettingSection } from '@/Settings/Types'

// Zoom global: acercar, alejar y volver al tamaño normal.
export const shortcutsSection: SettingSection = {
  id: 'shortcuts',
  label: 'Atajos',
  icon: Keyboard,
  groups: [
    {
      id: 'zoom',
      label: 'Zoom de la interfaz',
      description: 'Acercan o alejan todo el launcher.',
      icon: Keyboard,
      fields: [
        {
          kind: 'shortcut',
          key: 'zoomIn',
          label: 'Acercar interfaz',
          hint: 'Sube el zoom de todo el launcher',
          default: 'Ctrl++',
        },
        {
          kind: 'shortcut',
          key: 'zoomOut',
          label: 'Alejar interfaz',
          hint: 'Baja el zoom de todo el launcher',
          default: 'Ctrl+-',
        },
        {
          kind: 'shortcut',
          key: 'zoomReset',
          label: 'Restablecer zoom',
          hint: 'Vuelve al tamaño normal (100 %)',
          default: 'Ctrl+0',
        },
      ],
    },
    {
      id: 'window',
      label: 'Ventana del launcher',
      description: 'Atajos de la ventana.',
      icon: Keyboard,
      fields: [
        {
          kind: 'shortcut',
          key: 'fullscreen',
          label: 'Pantalla completa',
          hint: 'Pone o quita el launcher a pantalla completa (mismo ajuste que General > Sistema)',
          default: 'F11',
        },
      ],
    },
  ],
}
