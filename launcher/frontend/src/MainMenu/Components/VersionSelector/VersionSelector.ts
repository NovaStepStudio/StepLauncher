// Lógica del selector de versión (elemento propio, reutilizable).
// Expone la versión elegida de verdad; el .vue solo la cablea. Con perfil
// elegido manda su nombre, su versión y su icono.
import { computed, onMounted, ref, watch } from 'vue'
import Package from '@animated-color-icons/lucide-vue/Package.vue'
import ChevronDown from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import { typeLabel } from '@/Downloads/Index'
import { listGameProfiles } from '@/Common/NativeWails/Index'
import { profileIconSrc } from '../VersionPicker/Components/ProfileForm/ProfileForm'
import { useVersionSelection } from './VersionSelection'

// Crea el estado del selector de versión.
export function useVersionSelector() {
  const { selection, selectedProfileName } = useVersionSelection()
  // Icono del perfil elegido (preset o imagen propia, vacío = paquete).
  const selectorIcon = ref<string>('')
  // Versión elegida + su tipo (vacío si no hay nada instalado).
  const version = computed<string>(
    () => (selectedProfileName.value !== '' ? selectedProfileName.value : (selection.value?.id ?? '')),
  )
  // Debajo: la versión del perfil o el tipo de la versión directa.
  const sub = computed<string>(() => {
    if (selectedProfileName.value !== '') {
      return selection.value ? selection.value.id : 'Perfil'
    }
    return selection.value ? typeLabel(selection.value.type) : ''
  })
  // Resuelve el icono del perfil elegido (sin perfil = paquete).
  async function refreshSelectorIcon(): Promise<void> {
    const name = selectedProfileName.value
    if (name === '') {
      selectorIcon.value = ''
      return
    }
    const profiles = await listGameProfiles()
    const found = profiles.find((entry) => entry.name === name)
    selectorIcon.value = profileIconSrc(found?.icon ?? '')
  }
  // El perfil cambia al elegirlo, borrarlo o restaurar la sesión.
  watch(selectedProfileName, () => {
    void refreshSelectorIcon()
  })
  onMounted(() => {
    void refreshSelectorIcon()
  })
  return { version, sub, selectorIcon, PackageIcon: Package, ChevronIcon: ChevronDown }
}
