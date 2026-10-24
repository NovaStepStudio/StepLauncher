// Sección Experimental del panel de configuración (solo datos estáticos).
// Herramientas en desarrollo de NovaStepStudios: pueden cambiar el juego e
// inyectar código en él. Textos visibles en español; identificadores en inglés.
import FlaskConical from '@animated-color-icons/lucide-vue/FlaskConical.vue'
import TriangleAlert from '@animated-color-icons/lucide-vue/TriangleAlert.vue'
import Package from '@animated-color-icons/lucide-vue/Package.vue'
import Cpu from '@animated-color-icons/lucide-vue/Cpu.vue'
import type { SettingSection } from '@/Settings/Types'

// Aviso, cliente personalizado (--javaagent) y desofuscación del cliente.
export const experimentalSection: SettingSection = {
  id: 'experimental',
  label: 'Experimental',
  icon: FlaskConical,
  // Las herramientas van en desarrollo: la sección se marca como tal.
  badge: 'soon',
  groups: [
    {
      id: 'warning',
      label: 'Aviso',
      description: 'Lee esto antes de tocar nada.',
      icon: TriangleAlert,
      fields: [
        {
          kind: 'notice',
          key: 'expWarning',
          label: 'Aviso experimental',
          text: 'Estas opciones son 100 % experimentales (herramientas en desarrollo de NovaStepStudios): pueden CAMBIAR el juego e incluso INYECTAR código en él mediante --javaagent. Úsalas solo si sabes lo que haces.',
          tone: 'danger',
        },
      ],
    },
    {
      id: 'customClient',
      label: 'Cliente personalizado',
      description: 'JAR propio de NovaStepStudios dentro del juego.',
      icon: Package,
      fields: [
        {
          kind: 'switch',
          key: 'customClient',
          label: 'Cliente personalizado',
          hint: 'Descarga el JAR de NovaStepStudios y lo ejecuta con el juego vía --javaagent para añadir cosas y mejorar la experiencia',
          default: false,
        },
        {
          kind: 'notice',
          key: 'customClientWarning',
          label: 'Aviso de versión',
          text: 'Solo funciona en Minecraft 26.1 en adelante. Para usar este JAR en versiones viejas (de la 1.0 a la 1.21.11) activa también la desofuscación del cliente de abajo.',
          tone: 'danger',
        },
      ],
    },
    {
      id: 'deobfuscate',
      label: 'Desofuscación del cliente',
      description: 'Cliente legible para el cliente personalizado.',
      icon: Cpu,
      fields: [
        {
          kind: 'switch',
          key: 'deobfuscateClient',
          label: 'Desofuscación del cliente',
          hint: 'Desofusca el cliente del juego para hacerlo compatible con el cliente personalizado',
          default: false,
        },
        {
          kind: 'notice',
          key: 'deobfuscateWarning',
          label: 'Aviso de compatibilidad',
          text: 'Funciona desde la 1.0 hasta la 1.21.11. En la 26.1 en adelante Mojang ya entrega el juego sin ofuscar, así que los modloaders (Forge, Fabric, etc.) vuelven a funcionar ahí. En versiones ofuscadas solo vale con MINECRAFT VAINILLA: con modloaders el juego dará ERROR o se cerrará, porque buscan el código ofuscado y no encontrarán sus variables.',
          tone: 'danger',
        },
        {
          kind: 'notice',
          key: 'deobfuscateSlowness',
          label: 'Aviso de arranque',
          text: 'Al activarlo, el primer arranque de cada versión tarda más: tiene que desofuscarla, y eso solo se hace una vez por versión. Se intentará desofuscar siempre que se pueda, pero no en todos los casos se conseguirá.',
          tone: 'info',
        },
      ],
    },
  ],
}
