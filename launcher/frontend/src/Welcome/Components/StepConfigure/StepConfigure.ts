// Lógica del paso de Configuración del launcher.
// Lee la configuración real al abrir el paso (el mismo snapshot que usa el
// panel de Ajustes, así que no hay dos verdades) y guarda cada cambio al
// toque con saveBackendSetting, igual que allí.
//
// IMPORTANTE (por qué este paso no salía con los valores de fábrica): el
// snapshot del backend trae SOLO lo guardado en launcher_config.json. Sin
// backend (o con una config vieja a la que le falten claves) llega vacío, y
// leerlo tal cual dejaba todos los interruptores apagados y los selectores
// vacíos. La configuración inicial del launcher son los `default` de las
// secciones de Ajustes, así que aquí se siembran esos mismos defaults y
// encima se aplica lo que venga del backend (lo guardado gana). Es
// exactamente el orden que usa `resetAll()` + `applyBackendSnapshot()` del
// panel: los dos sitios enseñan lo mismo pase lo que pase.
import { computed, onMounted, ref } from 'vue'
import type { UiSelectOption } from '@/Common/Components/Ui/Index'
import {
  javaInstallOptions,
  loadBackendSettings,
  saveBackendSetting,
  type BackendSnapshot,
} from '@/Settings/SettingsBackend'
import {
  generalSection,
  gameSection,
  storageSection,
} from '@/Settings/Sections/Index'
import { isNewsVisible, setNewsVisible } from '@/Widgets/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { WELCOME_STEPS } from '../../Types'

// Modos de Java de la interfaz (el backend traduce al arrancar la descarga).
// En Android no se ofrece el Java oficial de Mojang: se usa StepRuntime con
// el Java del sistema/gestionado/manual.
const JAVA_MODES: UiSelectOption[] = isAndroid
  ? [
      { value: 'auto', label: 'Automático' },
      { value: 'system', label: 'Del sistema' },
      { value: 'managed', label: 'Gestionado por el launcher' },
      { value: 'manual', label: 'Personalizado' },
    ]
  : [
      { value: 'mojang', label: 'Oficial de Mojang (recomendado)' },
      { value: 'auto', label: 'Automático' },
      { value: 'system', label: 'Del sistema' },
      { value: 'manual', label: 'Personalizado' },
    ]

// Las secciones cuyos defaults definen la configuración inicial del paso.
// Se leen de los propios datos de Ajustes (no se duplican aquí): si un día un
// default cambia en Ajustes, este paso lo hereda sin tocar nada.
const SEEDED_SECTIONS = [generalSection, gameSection, storageSection]

export function useStepConfigure() {
  // Cabecera del paso (mismo catálogo que el grafo de pasos).
  const meta = WELCOME_STEPS.find((entry) => entry.id === 'configure') ?? WELCOME_STEPS[0]

  // Interruptores, números, textos y listas (defaults + lo guardado).
  const switches = ref<Record<string, boolean>>({})
  const numbers = ref<Record<string, number>>({})
  const texts = ref<Record<string, string>>({})
  const lists = ref<Record<string, string[]>>({})
  // Lectura en curso (el paso enseña un esqueleto hasta que llega).
  const loading = ref<boolean>(true)
  // RAM total del equipo (tope del deslizador) y Java detectados.
  const maxRam = ref<number>(8)
  const javaOptions = ref<UiSelectOption[]>([])

  // Opciones de Java del sistema.
  const javaModes = JAVA_MODES

  // Siembra los valores de fábrica de Ajustes (los `default` de cada campo).
  // Es el mismo `resetAll()` del panel de Ajustes, hecho aquí sobre las tres
  // secciones que usa este paso.
  function seedDefaults(): void {
    const nextSwitches: Record<string, boolean> = {}
    const nextNumbers: Record<string, number> = {}
    const nextTexts: Record<string, string> = {}
    const nextLists: Record<string, string[]> = {}
    for (const section of SEEDED_SECTIONS) {
      for (const group of section.groups) {
        for (const field of group.fields) {
          switch (field.kind) {
            case 'switch':
              nextSwitches[field.key] = field.default
              break
            case 'slider':
              nextNumbers[field.key] = field.default
              break
            case 'text':
              nextTexts[field.key] = field.default
              break
            case 'color':
              nextTexts[field.key] = field.default
              break
            case 'select':
              nextTexts[field.key] = field.default
              break
            case 'list':
              nextLists[field.key] = [...field.default]
              break
            default:
              // Los demás campos (archivo, botón, atajo, aviso, fuentes) no
              // son parte de este paso: se dejan fuera.
              break
          }
        }
      }
    }
    switches.value = nextSwitches
    numbers.value = nextNumbers
    texts.value = nextTexts
    lists.value = nextLists
  }

  // Pisa los defaults con lo que venga guardado (lo guardado siempre gana).
  function applySnapshot(snapshot: BackendSnapshot): void {
    switches.value = { ...switches.value, ...snapshot.switches }
    numbers.value = { ...numbers.value, ...snapshot.numbers }
    texts.value = { ...texts.value, ...snapshot.texts }
    lists.value = { ...lists.value, ...snapshot.lists }
  }

  // Lee la configuración real (cacheada por el bootstrap; si no está, la lee).
  async function load(): Promise<void> {
    loading.value = true
    // Primero los valores de fábrica, luego lo guardado encima.
    seedDefaults()
    // Las noticias viven en su propio estado compartido (no en el snapshot).
    switches.value['showNews'] = isNewsVisible()
    try {
      const snapshot = await loadBackendSettings()
      applySnapshot(snapshot)
      // Una config antigua puede traer el modo oficial: en Android no se ofrece.
      if (isAndroid && (texts.value['javaMode'] === 'mojang' || texts.value['javaMode'] === 'official')) {
        texts.value['javaMode'] = 'auto'
      }
      maxRam.value = Math.max(2, snapshot.totalRamGB)
      javaOptions.value = javaInstallOptions(snapshot.javaOptions, snapshot.texts['javaSystemPath'] ?? '')
    } catch {
      // Sin backend: se quedan los defaults de fábrica (que es lo correcto).
    } finally {
      loading.value = false
    }
  }

  // Valor de un interruptor.
  function isSwitchOn(key: string): boolean {
    return switches.value[key] === true
  }

  // Valor de un número (con defecto si la clave no vino).
  function numberOf(key: string, fallback: number): number {
    const value = numbers.value[key]
    return typeof value === 'number' && !Number.isNaN(value) ? value : fallback
  }

  // Valor de un texto (vacío si no vino).
  function textOf(key: string): string {
    return texts.value[key] ?? ''
  }

  // Interruptor: se escribe en memoria y se guarda al tocar. El de noticias
  // es especial: apaga también el widget y su descarga en el backend.
  function setSwitch(key: string, value: boolean): void {
    switches.value = { ...switches.value, [key]: value }
    if (key === 'showNews') {
      setNewsVisible(value)
    }
    saveBackendSetting('switch', key, value)
  }

  // Número: solo en memoria mientras se arrastra (vista previa).
  function previewNumber(key: string, value: number): void {
    numbers.value = { ...numbers.value, [key]: value }
  }

  // Número: se guarda al soltar.
  function commitNumber(key: string, value: number): void {
    numbers.value = { ...numbers.value, [key]: value }
    saveBackendSetting('number', key, value)
  }

  // Texto (select): se escribe y se guarda al elegir.
  function setText(key: string, value: string): void {
    texts.value = { ...texts.value, [key]: value }
    saveBackendSetting('text', key, value)
  }

  // RAM efectiva del paso (la del equipo, acotada al menos a 2).
  const ramCeiling = computed<number>(() => Math.max(2, maxRam.value))

  onMounted(() => {
    void load()
  })

  return {
    meta,
    loading,
    maxRam: ramCeiling,
    javaModes,
    javaOptions,
    isSwitchOn,
    numberOf,
    textOf,
    setSwitch,
    previewNumber,
    commitNumber,
    setText,
  }
}