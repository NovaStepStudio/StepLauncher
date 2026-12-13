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
            { value: 'managed', label: 'Descargado por el launcher' },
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
          kind: 'select',
          key: 'javaManagedPath',
          label: 'Java descargado',
          hint: 'Elige cuál de los Javas descargados usa el juego',
          options: [],
          default: '',
          visibleWhen: { key: 'javaMode', equals: 'managed' },
        },
        {
          kind: 'button',
          key: 'manageJava',
          label: 'Gestionar Javas',
          buttonLabel: 'Descargar o gestionar Javas…',
          variant: 'ghost',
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
      description: 'GPU, backend de Mesa y estabilidad (escritorio).',
      icon: Monitor,
      fields: [
        {
          kind: 'select',
          key: 'gpuDevice',
          label: 'GPU para Minecraft',
          hint: 'La GPU elegida se fuerza al arrancar. En Linux se aplica con PRIME (DRI_PRIME).',
          options: [],
          default: 'auto',
        },
        {
          kind: 'select',
          key: 'gpuBackend',
          label: 'Backend gráfico',
          hint: 'Automático usa el driver del sistema. Zink traduce OpenGL a Vulkan y Software usa llvmpipe (solo afectan al render OpenGL; las versiones nuevas usan Vulkan nativo).',
          options: [
            { value: 'auto', label: 'Automático' },
            { value: 'native', label: 'Nativo (OpenGL del sistema)' },
            { value: 'zink', label: 'Zink (Vulkan)' },
            { value: 'software', label: 'Software (llvmpipe)' },
          ],
          default: 'auto',
        },
        {
          kind: 'select',
          key: 'gpuPreset',
          label: 'Perfil gráfico',
          hint: 'Ajusta el tamaño de la caché de shaders al rendimiento del equipo.',
          options: [
            { value: 'balanced', label: 'Equilibrado' },
            { value: 'performance', label: 'Rendimiento' },
            { value: 'saver', label: 'Ahorro' },
            { value: 'disabled', label: 'Sin perfil' },
          ],
          default: 'balanced',
        },
        {
          kind: 'switch',
          key: 'gpuThreading',
          label: 'Hilo de render aparte (glthread)',
          hint: 'Reparte la carga de OpenGL en otro hilo: ayuda en equipos con CPU floja.',
          default: true,
        },
        {
          kind: 'switch',
          key: 'gpuVsyncOff',
          label: 'Desactivar V-Sync',
          hint: 'Da más FPS, pero puede provocar tearing en la imagen.',
          default: false,
        },
        {
          kind: 'switch',
          key: 'gpuShaderCacheDisabled',
          label: 'Desactivar caché de shaders',
          hint: 'Actívalo si ves texturas o gráficos corruptos con ciertos drivers.',
          default: false,
        },
      ],
    },
    {
      id: 'androidGraphics',
      label: 'Gráficos',
      description: 'Render, pila LWJGL y compatibilidad del motor Android.',
      icon: Monitor,
      fields: [
        {
          kind: 'notice',
          key: 'androidGraphicsHint',
          label: 'Compatibilidad de gráficos en Android',
          text: 'En Android manda StepRuntime: GL4ES sobre ES 2.0 es lo más compatible. Desde 1.21.11 Minecraft pide uniform buffers y glBufferStorage, que GL4ES 1.1.5 no ofrece; el perfil automático usa Zink (Vulkan) para esas versiones. Si el dispositivo no tiene Vulkan, prueba GL4ES manualmente. Si Zink se queda en GLSL 1.30 (Mesa 23.0.4), MobileGlues ofrece GL 4.x sobre el GLES del sistema. La 26.3 usa SDL3 y abre su ventana automáticamente.',
          tone: 'info',
        },
        {
          kind: 'select',
          key: 'androidRenderer',
          label: 'Renderer de Android',
          hint: 'Automático usa GL4ES · ES 2.0 para versiones antiguas y Zink (OSMesa sobre Vulkan) desde 1.21.11. Zink necesita un driver Vulkan compatible; GL4ES sobre ES 3.0 y MobileGlues quedan como opciones manuales. MobileGlues traduce el GL de escritorio al GLES del sistema y suele superar el techo de GLSL 1.30 de Mesa 23.0.4.',
          options: [
            { value: 'auto', label: 'Automático (según la versión)' },
            { value: 'gles2', label: 'GL4ES sobre OpenGL ES 2.0' },
            { value: 'gles3', label: 'GL4ES sobre OpenGL ES 3.0' },
            { value: 'zink', label: 'Zink (Vulkan)' },
            { value: 'mobileglues', label: 'MobileGlues (GL 4.x sobre ES)' },
          ],
          default: 'auto',
        },
        {
          kind: 'select',
          key: 'lwjglStack',
          label: 'Pila LWJGL',
          hint: 'Automático la deduce del classpath del juego (3.3.3 hasta 1.21.11, 3.4.x desde 26.1). Fuerza otra pila solo para diagnosticar incompatibilidades.',
          options: [
            { value: 'auto', label: 'Automático' },
            { value: 'lwjgl33', label: '3.3.3 (1.17 – 1.21.11)' },
            { value: 'lwjgl34', label: '3.4.x (26.1 y posteriores, con SDL3)' },
          ],
          default: 'auto',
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
      id: 'androidScreen',
      label: 'Pantalla',
      description: 'Margen horizontal de la ventana del juego en Android.',
      icon: Monitor,
      fields: [
        {
          kind: 'slider',
          key: 'gameMargin',
          label: 'Margen horizontal',
          hint: 'Separación a los lados del juego para esquivar la cámara frontal. La altura siempre es el 100 %. 0 deja el juego a pantalla completa.',
          min: 0,
          max: 64,
          step: 1,
          unit: 'dp',
          default: 0,
        },
        {
          kind: 'select',
          key: 'gameMarginSide',
          label: 'Lado del margen',
          hint: 'Elige en qué borde se recorta el ancho. El otro lado queda pegado a la pantalla.',
          options: [
            { value: 'both', label: 'Ambos lados' },
            { value: 'left', label: 'Izquierda' },
            { value: 'right', label: 'Derecha' },
          ],
          default: 'both',
        },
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
