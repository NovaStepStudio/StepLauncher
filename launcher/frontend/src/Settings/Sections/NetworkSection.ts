// Sección Red FUERA DEL PANEL (legado, sin borrar): el proxy se mudó a
// Descargas (DownloadsSection: grupos proxy + credentials) y el downloader lo
// respeta de verdad (BuildProxyFunc). Se conserva el archivo para no perder
// las claves, pero el modal ya no lo registra.
import Wifi from '@animated-color-icons/lucide-vue/Wifi.vue'
import Server from '@animated-color-icons/lucide-vue/Server.vue'
import KeyRound from '@animated-color-icons/lucide-vue/KeyRound.vue'
import type { SettingSection } from '@/Settings/Types'

// Proxy y sus credenciales.
export const networkSection: SettingSection = {
  id: 'network',
  label: 'Red',
  icon: Wifi,
  groups: [
    {
      id: 'proxy',
      label: 'Servidor proxy',
      description: 'Conexión a través de un proxy.',
      icon: Server,
      fields: [
        { kind: 'switch', key: 'proxyEnabled', label: 'Usar proxy', default: false },
        { kind: 'text', key: 'proxyHost', label: 'Servidor proxy', placeholder: '127.0.0.1', default: '' },
        { kind: 'text', key: 'proxyPort', label: 'Puerto', placeholder: '8080', default: '' },
      ],
    },
    {
      id: 'credentials',
      label: 'Credenciales del proxy',
      description: 'Acceso al servidor proxy.',
      icon: KeyRound,
      fields: [
        { kind: 'text', key: 'proxyUser', label: 'Usuario', placeholder: 'usuario', default: '' },
        { kind: 'text', key: 'proxyPass', label: 'Contraseña', placeholder: '••••••••', secret: true, default: '' },
      ],
    },
  ],
}
