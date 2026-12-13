// Sección "Acerca de" del panel de configuración (solo datos estáticos).
// Su contenido real se pinta con el componente Settings/Components/About.
import Info from '@animated-color-icons/lucide-vue/Info.vue'
import type { SettingSection } from '@/Settings/Types'

export const aboutSection: SettingSection = {
  id: 'about',
  label: 'Acerca de',
  icon: Info,
  groups: [],
}
