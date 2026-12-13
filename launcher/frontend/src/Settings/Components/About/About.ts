// Lógica del apartado "Acerca de" del panel de configuración.
// Solo carga la información del launcher y abre los enlaces externos.
import { computed, onMounted, ref } from 'vue'
import { getLauncherVersionInfo, openExternalLink } from '@/Common/NativeWails/Index'

export interface AboutLink {
  label: string
  description: string
  url: string
  // Icono textual corto para no depender de gráficos externos.
  badge: string
}

export interface AboutProject {
  name: string
  description: string
  url: string
}

export function useAbout() {
  const appName = ref<string>('StepLauncher')
  const version = ref<string>('2.7.0')
  const author = ref<string>('NovaStepStudio')

  onMounted(() => {
    void (async () => {
      const info = await getLauncherVersionInfo()
      if (info !== null) {
        appName.value = info.appName
        version.value = info.currentVersion
        author.value = info.appAuthor
      }
    })()
  })

  const links: AboutLink[] = [
    { label: 'GitHub', description: 'Código fuente, issues y contribuciones', url: 'https://github.com/NovaStepStudio/StepLauncher', badge: 'GH' },
    { label: 'Términos y Condiciones', description: 'Condiciones de uso de la app y el sitio web', url: 'https://steplauncher.pages.dev/terms', badge: 'TC' },
    { label: 'Política de Privacidad', description: 'Cómo se tratan tus datos y tu cuenta', url: 'https://steplauncher.pages.dev/privacy', badge: 'PP' },
    { label: 'Créditos a terceros', description: 'Librerías, iconos y recursos utilizados', url: 'https://steplauncher.pages.dev/credits', badge: 'CR' },
  ]

  const social = [
    { label: 'Web', url: 'https://steplauncher.pages.dev' },
    { label: 'Discord', url: 'https://discord.gg/37dYy9apwE' },
    { label: 'YouTube', url: 'https://www.youtube.com/@Stepnicka012' },
    { label: 'Instagram', url: 'https://www.instagram.com/stepnickast' },
    { label: 'Repositorios', url: 'https://github.com/orgs/NovaStepStudio/repositories' },
  ]

  const projects: AboutProject[] = [
    { name: 'StepLauncher', description: 'Launcher no premium para Minecraft: Java Edition', url: 'https://github.com/NovaStepStudio/StepLauncher' },
    { name: 'NovaCore Engine', description: 'Motor backend en Java para launchers', url: 'https://github.com/NovaStepStudio/NovaCore-Engine' },
    { name: 'Minecraft-Core-Master', description: 'Core en TypeScript para descarga y lanzamiento', url: 'https://github.com/NovaStepStudio/Minecraft-Core-Master' },
    { name: 'COptifine / PyOptifine', description: 'Herramientas para manifest y descarga de OptiFine', url: 'https://github.com/NovaStepStudio/COptifine' },
  ]

  const technical = [
    { label: 'Versión', value: version.value },
    { label: 'Autor', value: 'Santiago Stepnicka (NovaStep)' },
    { label: 'Estudio', value: author.value },
    { label: 'Plataformas', value: 'Windows, macOS, Linux, Android' },
    { label: 'Backend', value: 'Go 1.26.4 + Wails v3' },
    { label: 'Frontend', value: 'Vue 3 + TypeScript + Vite' },
    { label: 'Licencia', value: 'GPL-3.0' },
  ]

  // Sustituye el valor reactivo de version en la tabla técnica.
  const technicalView = computed(() => technical.map((entry) =>
    entry.label === 'Versión' ? { ...entry, value: version.value } : entry,
  ))

  async function openLink(url: string): Promise<void> {
    await openExternalLink(url)
  }

  return {
    appName,
    version,
    author,
    links,
    social,
    projects,
    technical: technicalView,
    openLink,
  }
}
