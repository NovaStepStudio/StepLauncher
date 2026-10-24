// Sección Descargas del panel de configuración (solo datos estáticos).
// Textos visibles en español; identificadores en inglés.
import Download from '@animated-color-icons/lucide-vue/Download.vue'
import Globe from '@animated-color-icons/lucide-vue/Globe.vue'
import Play from '@animated-color-icons/lucide-vue/Play.vue'
import Shield from '@animated-color-icons/lucide-vue/Shield.vue'
import FolderOpen from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import Server from '@animated-color-icons/lucide-vue/Server.vue'
import KeyRound from '@animated-color-icons/lucide-vue/KeyRound.vue'
import type { SettingSection } from '@/Settings/Types'

// Red de descarga, reintentos, integridad y caché temporal.
export const downloadsSection: SettingSection = {
  id: 'downloads',
  label: 'Descargas',
  icon: Download,
  groups: [
    {
      id: 'network',
      label: 'Red',
      description: 'Velocidad y paralelismo de descarga.',
      icon: Globe,
      fields: [
        {
          kind: 'select',
          key: 'downloadPreset',
          label: 'Calidad de conexión',
          hint: 'Ajusta hilos, reintentos y espera de un toque',
          options: [
            { value: 'bad', label: 'Mala conexión' },
            { value: 'normal', label: 'Normal' },
            { value: 'best', label: 'Mejor conexión' },
          ],
          default: 'normal',
        },
        { kind: 'slider', key: 'parallel', label: 'Descargas en paralelo', min: 1, max: 8, step: 1, default: 4 },
        { kind: 'slider', key: 'maxMbps', label: 'Tope de velocidad', hint: '0 = sin límite', min: 0, max: 200, step: 5, unit: ' Mbps', default: 0 },
        { kind: 'slider', key: 'minMbps', label: 'Velocidad mínima', hint: '0 = sin mínimo (recomendado si tu internet es lento)', min: 0, max: 50, step: 1, unit: ' Mbps', default: 0 },
      ],
    },
    {
      id: 'content',
      label: 'Contenido',
      description: 'Qué se descarga con cada versión.',
      icon: Download,
      fields: [
        { kind: 'switch', key: 'downloadJava', label: 'Descargar Java oficial de Mojang', hint: 'Apágalo si ya tienes Java y tu internet es muy lento', default: true },
      ],
    },
    {
      id: 'proxy',
      label: 'Servidor proxy',
      description: 'Las descargas pasan por este proxy.',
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
    {
      id: 'retries',
      label: 'Reintentos',
      description: 'Qué hacer cuando una descarga falla.',
      icon: Play,
      fields: [
        { kind: 'slider', key: 'maxRetries', label: 'Reintentos máximos', min: 0, max: 20, step: 1, default: 15 },
        { kind: 'slider', key: 'stallTimeout', label: 'Tiempo de espera', hint: '60 s o más si tu internet es lento', min: 5, max: 300, step: 5, unit: ' s', default: 60 },
        { kind: 'slider', key: 'maxStallRetries', label: 'Reintentos por bloqueo', min: 0, max: 10, step: 1, default: 10 },
        { kind: 'switch', key: 'skipVerify', label: 'Omitir verificación', default: true },
      ],
    },
    {
      id: 'integrity',
      label: 'Integridad',
      description: 'Verificación de archivos descargados.',
      icon: Shield,
      fields: [{ kind: 'switch', key: 'verifyIntegrity', label: 'Verificar cada descarga', hint: 'Comprueba el hash de cada archivo', default: false }],
    },
    {
      id: 'cache',
      label: 'Caché temporal',
      description: 'Cuánto duran los datos guardados, en horas.',
      icon: FolderOpen,
      fields: [
        { kind: 'slider', key: 'ttlManifest', label: 'Manifiestos', min: 1, max: 168, step: 1, unit: ' h', default: 24 },
        { kind: 'slider', key: 'ttlAssets', label: 'Recursos', min: 1, max: 720, step: 1, unit: ' h', default: 48 },
        { kind: 'slider', key: 'ttlVersions', label: 'Versiones', min: 1, max: 168, step: 1, unit: ' h', default: 24 },
        { kind: 'slider', key: 'ttlModloader', label: 'Modloaders', min: 1, max: 168, step: 1, unit: ' h', default: 24 },
        { kind: 'slider', key: 'ttlJava', label: 'Java', min: 1, max: 720, step: 1, unit: ' h', default: 48 },
        { kind: 'button', key: 'refreshCache', label: 'Actualizar datos', buttonLabel: 'Actualizar ahora', variant: 'primary' },
        { kind: 'button', key: 'clearCache', label: 'Liberar espacio', buttonLabel: 'Eliminar caché', variant: 'ghost' },
      ],
    },
  ],
}
