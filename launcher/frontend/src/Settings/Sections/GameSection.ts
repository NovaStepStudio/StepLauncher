// Sección Juego del panel de configuración (solo datos estáticos).
// Textos visibles en español; identificadores en inglés.
import Gamepad2 from '@animated-color-icons/lucide-vue/Gamepad2.vue'
import Play from '@animated-color-icons/lucide-vue/Play.vue'
import Cpu from '@animated-color-icons/lucide-vue/Cpu.vue'
import Coffee from '@animated-color-icons/lucide-vue/Coffee.vue'
import Monitor from '@animated-color-icons/lucide-vue/Monitor.vue'
import AppWindow from '@animated-color-icons/lucide-vue/AppWindow.vue'
import Terminal from '@animated-color-icons/lucide-vue/Terminal.vue'
import FlaskConical from '@animated-color-icons/lucide-vue/FlaskConical.vue'
import type { SettingSection } from '@/Settings/Types'

// Lanzamiento, rendimiento, Java, gráficos, ventana, argumentos y logs.
export const gameSection: SettingSection = {
  id: 'game',
  label: 'Juego',
  icon: Gamepad2,
  groups: [
    {
      id: 'launching',
      label: 'Lanzamiento',
      description: 'Verificaciones y modos antes de jugar.',
      icon: Play,
      fields: [
        { kind: 'switch', key: 'verifyBeforeLaunch', label: 'Verificar archivos antes de jugar', default: true },
        { kind: 'switch', key: 'authVerify', label: 'Validar la cuenta al iniciar sesión', default: true },
        { kind: 'switch', key: 'offlineMode', label: 'Modo sin conexión', default: false },
        { kind: 'switch', key: 'compatMode', label: 'Modo compatibilidad', hint: 'Para PCs viejos', default: false },
      ],
    },
    {
      id: 'performance',
      label: 'Rendimiento',
      description: 'Recursos asignados al juego.',
      icon: Cpu,
      fields: [
        { kind: 'slider', key: 'ram', label: 'Memoria RAM', min: 1, max: 32, step: 1, unit: ' GB', default: 2 },
      ],
    },
    {
      id: 'java',
      label: 'Java',
      description: 'Qué Java usa el juego.',
      icon: Coffee,
      fields: [
        {
          kind: 'select',
          key: 'javaMode',
          label: 'Modo de Java',
          options: [
            { value: 'auto', label: 'Automático' },
            { value: 'system', label: 'Del sistema' },
            { value: 'mojang', label: 'Oficial de Mojang' },
            { value: 'manual', label: 'Personalizado' },
          ],
          default: 'mojang',
        },
        {
          kind: 'select',
          key: 'javaSystemPath',
          label: 'Java del sistema',
          hint: 'Qué instalación usa el juego en modo sistema',
          options: [],
          default: '',
          visibleWhen: { key: 'javaMode', equals: 'system' },
        },
        {
          kind: 'text',
          key: 'javaCustomPath',
          label: 'Ruta manual a Java',
          placeholder: 'C:\\Java\\bin\\java.exe',
          visibleWhen: { key: 'javaMode', equals: 'manual' },
          default: '',
        },
      ],
    },
    {
      id: 'gpu',
      label: 'Gráficos',
      description: 'Aceleración y GPU preferida.',
      icon: Monitor,
      fields: [
        { kind: 'switch', key: 'hwEnabled', label: 'Ajustes de GPU personalizados', default: false },
        { kind: 'switch', key: 'hwAccel', label: 'Aceleración por hardware', default: false },
        {
          kind: 'select',
          key: 'gpuType',
          label: 'GPU preferida',
          options: [
            { value: 'auto', label: 'Automática' },
            { value: 'integrated', label: 'Integrada' },
            { value: 'dedicated', label: 'Dedicada' },
            { value: 'disabled', label: 'Desactivada' },
          ],
          default: 'disabled',
        },
        {
          kind: 'select',
          key: 'gpuPreset',
          label: 'Perfil de la GPU',
          options: [
            { value: 'balanced', label: 'Equilibrado' },
            { value: 'performance', label: 'Rendimiento' },
            { value: 'saver', label: 'Ahorro' },
            { value: 'disabled', label: 'Desactivado' },
          ],
          default: 'disabled',
        },
      ],
    },
    {
      id: 'window',
      label: 'Ventana',
      description: 'Tamaño y modo de la ventana del juego.',
      icon: AppWindow,
      fields: [
        { kind: 'switch', key: 'fullscreen', label: 'Abrir en pantalla completa', default: false },
        { kind: 'text', key: 'winWidth', label: 'Ancho', placeholder: '854', default: '854' },
        { kind: 'text', key: 'winHeight', label: 'Alto', placeholder: '480', default: '480' },
      ],
    },
    {
      id: 'args',
      label: 'Argumentos',
      description: 'Parámetros extra de arranque.',
      icon: Terminal,
      fields: [
        { kind: 'text', key: 'javaArgs', label: 'Argumentos de la JVM', placeholder: '-XX:+UseG1GC', default: '' },
        { kind: 'text', key: 'gameArgs', label: 'Argumentos del juego', placeholder: '--demo', default: '' },
      ],
    },
    {
      id: 'advanced',
      label: 'Avanzado',
      description: 'Registro detallado y JavaAgent personalizado.',
      icon: FlaskConical,
      fields: [
        {
          kind: 'switch',
          key: 'detailedLogs',
          label: 'Registro detallado',
          hint: 'El juego registra con más detalle (nivel debug).',
          default: true,
        },
        {
          kind: 'switch',
          key: 'customAgentEnabled',
          label: 'JavaAgent personalizado',
          hint: 'Usa tu propio -javaagent EN LUGAR del authlib-injector (no se suma: el authlib no se inyecta). Aviso: sin authlib-injector puedes perder el aspecto y la capa dentro del juego.',
          default: false,
        },
        {
          kind: 'text',
          key: 'customAgentPath',
          label: 'Ruta del JavaAgent (.jar)',
          placeholder: 'C:\\JavaAgents\\mi-agente.jar',
          hint: 'Debe ser un .jar existente y válido (con Premain-Class en su manifiesto); si no, el juego no arrancará.',
          visibleWhen: { key: 'customAgentEnabled', equals: true },
          default: '',
        },
        {
          kind: 'button',
          key: 'customAgentPick',
          label: 'Elegir el .jar con el explorador',
          buttonLabel: 'Examinar…',
          variant: 'primary',
          visibleWhen: { key: 'customAgentEnabled', equals: true },
        },
        {
          kind: 'text',
          key: 'customAgentArgs',
          label: 'Parámetros del JavaAgent',
          placeholder: 'opcion1=valor opcion2=valor',
          hint: 'Escríbelos a mano tal cual los pida tu agente; se añaden tras "-javaagent:ruta=".',
          visibleWhen: { key: 'customAgentEnabled', equals: true },
          default: '',
        },
      ],
    },
  ],
}
