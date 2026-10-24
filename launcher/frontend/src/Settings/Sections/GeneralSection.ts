// Sección General del panel de configuración (solo datos estáticos).
// Textos visibles en español; identificadores en inglés.
import SlidersHorizontal from '@animated-color-icons/lucide-vue/SlidersHorizontal.vue'
import Power from '@animated-color-icons/lucide-vue/Power.vue'
import RotateCcw from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import Newspaper from '@animated-color-icons/lucide-vue/Newspaper.vue'
import Bell from '@animated-color-icons/lucide-vue/Bell.vue'
import Volume2 from '@animated-color-icons/lucide-vue/Volume2.vue'
import type { SettingSection } from '@/Settings/Types'

// Sistema + zona de peligro (restablecidos por sección o totales).
export const generalSection: SettingSection = {
  id: 'general',
  label: 'General',
  icon: SlidersHorizontal,
  groups: [
    {
      id: 'system',
      label: 'Sistema',
      description: 'Arranque y comportamiento del launcher.',
      icon: Power,
      fields: [
        { kind: 'switch', key: 'checkUpdates', label: 'Buscar actualizaciones al abrir', default: true },
        { kind: 'switch', key: 'trayOnClose', label: 'Minimizar a la bandeja al cerrar', default: true },
        { kind: 'switch', key: 'richPresence', label: 'Estado en Discord', default: true },
        { kind: 'switch', key: 'hideLauncher', label: 'Ocultar el launcher al jugar', default: true },
        { kind: 'switch', key: 'startWithSystem', label: 'Iniciar con el sistema', default: false },
        { kind: 'switch', key: 'launcherFullscreen', label: 'Pantalla completa', hint: 'El launcher ocupa toda la pantalla', default: false },
      ],
    },
    {
      id: 'behavior',
      label: 'Comportamiento',
      description: 'Contenido automático del launcher.',
      icon: Newspaper,
      fields: [
        { kind: 'switch', key: 'showNews', label: 'Mostrar noticias de Minecraft', hint: 'Oculta el widget y apaga su descarga en el backend', default: true },
      ],
    },
    {
      id: 'backgroundMusic',
      label: 'Música de fondo',
      description: 'Una pista que suena en el launcher (máximo una).',
      icon: Volume2,
      fields: [
        { kind: 'switch', key: 'bgMusicEnabled', label: 'Activar música de fondo', default: false },
        {
          kind: 'file',
          key: 'bgTrack',
          label: 'Pista de fondo',
          buttonLabel: 'Añadir música',
          accept: 'audio/*',
          native: 'music',
          default: '',
        },
        { kind: 'slider', key: 'bgVolume', label: 'Sonido de la música de fondo', min: 0, max: 50, step: 1, unit: ' %', default: 50 },
      ],
    },
    {
      id: 'notifications',
      label: 'Notificaciones',
      description: 'Avisos del sistema cuando algo pasa fuera de la app.',
      icon: Bell,
      fields: [
        {
          kind: 'switch',
          key: 'notifyInstall',
          label: 'Avisar cuando termine de instalarse',
          hint: 'Versiones e instancias. No salta si estás mirando el launcher',
          default: true,
        },
        {
          kind: 'switch',
          key: 'notifyLaunch',
          label: 'Avisar al lanzar Minecraft',
          hint: 'Confirma en 10 s si arrancó o falló',
          default: true,
        },
      ],
    },
    {
      id: 'danger',
      label: 'Zona de peligro',
      description: 'Vuelve valores a fábrica: todo o sección por sección.',
      icon: RotateCcw,
      fields: [
        { kind: 'button', key: 'reset:colors', label: 'Colores', buttonLabel: 'Restablecer colores', variant: 'ghost' },
        { kind: 'button', key: 'reset:general', label: 'General', buttonLabel: 'Restablecer general', variant: 'ghost' },
        { kind: 'button', key: 'reset:game', label: 'Juego', buttonLabel: 'Restablecer juego', variant: 'ghost' },
        { kind: 'button', key: 'reset:downloads', label: 'Descargas', buttonLabel: 'Restablecer descargas', variant: 'ghost' },
        { kind: 'button', key: 'reset:network', label: 'Red', buttonLabel: 'Restablecer red', variant: 'ghost' },
        { kind: 'button', key: 'reset:storage', label: 'Almacenamiento', buttonLabel: 'Restablecer almacenamiento', variant: 'ghost' },
        { kind: 'button', key: 'reset:appearance', label: 'Apariencia', buttonLabel: 'Restablecer apariencia', variant: 'ghost' },
        { kind: 'button', key: 'reset:experimental', label: 'Experimental', buttonLabel: 'Restablecer experimental', variant: 'ghost' },
        { kind: 'button', key: 'reset:all', label: 'Todo', buttonLabel: 'Restablecer todo', variant: 'primary' },
      ],
    },
  ],
}
