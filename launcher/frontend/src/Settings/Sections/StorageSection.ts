// Sección Almacenamiento del panel de configuración (solo datos estáticos).
// Textos visibles en español; identificadores en inglés.
import HardDrive from '@animated-color-icons/lucide-vue/HardDrive.vue'
import FolderOpen from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import type { SettingSection } from '@/Settings/Types'

// Carpetas internas del launcher.
export const storageSection: SettingSection = {
  id: 'storage',
  label: 'Almacenamiento',
  icon: HardDrive,
  groups: [
    {
      id: 'location',
      label: 'Ubicación',
      description: 'Dónde vive el launcher. Requiere reiniciar para aplicarse.',
      icon: HardDrive,
      fields: [
        {
          kind: 'select',
          key: 'dirMode',
          label: 'Modo de almacenamiento',
          options: [
            { value: 'normal', label: 'Normal (.StepLauncher)' },
            { value: 'minecraft', label: 'Minecraft oficial (.minecraft)' },
            { value: 'portable', label: 'Portátil (junto al ejecutable)' },
            { value: 'custom', label: 'Personalizada' },
          ],
          default: 'normal',
        },
        {
          kind: 'text',
          key: 'customDir',
          label: 'Carpeta personalizada',
          placeholder: 'D:\\Juegos\\StepLauncher',
          hint: 'Solo vale con modo Personalizada. Requiere reiniciar.',
          visibleWhen: { key: 'dirMode', equals: 'custom' },
          default: '',
        },
      ],
    },
    {
      id: 'folders',
      label: 'Carpetas',
      description: 'Organización interna del launcher.',
      icon: FolderOpen,
      fields: [{ kind: 'switch', key: 'separateGameDir', label: 'Carpeta «game» separada', default: true }],
    },
  ],
}
