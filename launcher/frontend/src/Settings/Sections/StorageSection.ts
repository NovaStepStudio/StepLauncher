// Sección Almacenamiento del panel de configuración (solo datos estáticos).
// Textos visibles en español; identificadores en inglés.
import HardDrive from '@animated-color-icons/lucide-vue/HardDrive.vue'
import FolderOpen from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import FileText from '@animated-color-icons/lucide-vue/FileText.vue'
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
      description: 'Dónde vive el launcher. Al aplicar se mueve todo sin cerrar la app.',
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
            { value: 'custom', label: 'Personalizada (microSD u otra carpeta)' },
          ],
          default: 'normal',
        },
        {
          kind: 'text',
          key: 'customDir',
          label: 'Carpeta personalizada',
          placeholder: 'D:\\Juegos\\StepLauncher',
          hint: 'Solo vale con modo Personalizada. También puedes pegar la ruta de la microSD.',
          visibleWhen: { key: 'dirMode', equals: 'custom' },
          default: '',
        },
        {
          kind: 'button',
          key: 'pickStorageDir',
          label: 'Explorador de carpetas',
          buttonLabel: 'Elegir carpeta',
          variant: 'ghost',
          visibleWhen: { key: 'dirMode', equals: 'custom' },
        },
        {
          kind: 'notice',
          key: 'migrationNotice',
          label: 'Aviso de migración',
          text: 'Al pulsar «Mover y aplicar» el launcher traslada todos sus archivos a la carpeta elegida y borra la anterior. No cierres la app mientras se mueve.',
          tone: 'info',
        },
        {
          kind: 'button',
          key: 'applyStorageLocation',
          label: 'Aplicar ubicación',
          buttonLabel: 'Mover y aplicar',
          variant: 'primary',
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
    {
      id: 'logs',
      label: 'Registros',
      description: 'Cuánto se conservan los registros del launcher y de las partidas.',
      icon: FileText,
      fields: [
        {
          kind: 'switch',
          key: 'openOnCrash',
          label: 'Abrir registros al caerse el juego',
          default: false,
        },
        {
          kind: 'select',
          key: 'logsKeepDays',
          label: 'Conservar registros',
          hint: 'Los más antiguos se borran al arrancar y al guardar este ajuste.',
          options: [
            { value: '0', label: 'Sin límite' },
            { value: '7', label: '7 días' },
            { value: '14', label: '14 días' },
            { value: '30', label: '30 días' },
            { value: '60', label: '60 días' },
            { value: '90', label: '90 días' },
          ],
          default: '0',
        },
        {
          kind: 'select',
          key: 'logsMaxSize',
          label: 'Tamaño máximo',
          hint: 'Si se pasa, se borran los más antiguos hasta bajar del tope.',
          options: [
            { value: '0', label: 'Sin límite' },
            { value: '100', label: '100 MB' },
            { value: '250', label: '250 MB' },
            { value: '500', label: '500 MB' },
            { value: '1000', label: '1 GB' },
            { value: '2000', label: '2 GB' },
          ],
          default: '0',
        },
        {
          kind: 'select',
          key: 'logsMaxLines',
          label: 'Líneas del visor',
          hint: 'Cuántas líneas del log en vivo se guardan en memoria.',
          options: [
            { value: '500', label: '500' },
            { value: '1000', label: '1 000' },
            { value: '2000', label: '2 000 (de fábrica)' },
            { value: '5000', label: '5 000' },
            { value: '10000', label: '10 000' },
          ],
          default: '2000',
        },
        {
          kind: 'button',
          key: 'openLogsFolder',
          label: 'Carpeta de registros',
          buttonLabel: 'Abrir carpeta',
          variant: 'ghost',
        },
        {
          kind: 'button',
          key: 'clearLogs',
          label: 'Borrar registros',
          buttonLabel: 'Limpiar registros',
          variant: 'ghost',
        },
      ],
    },
  ],
}
