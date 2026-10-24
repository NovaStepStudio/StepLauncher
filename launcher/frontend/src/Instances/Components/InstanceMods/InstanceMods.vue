<template>
  <div class="instance-mods">
    <div class="instance-block-head">
      <p class="instance-block-title">
        Contenido ({{ total }})<template v-if="disabledCount > 0"> · {{ disabledCount }} apagado</template>
      </p>
      <UiButton variant="ghost" :disabled="loading" @click="refresh">
        <RefreshIcon :size="16" :stroke-width="2" aria-hidden="true" />
        {{ loading ? 'Leyendo…' : 'Actualizar' }}
      </UiButton>
    </div>

    <p v-if="errorMessage !== ''" class="instance-error" role="alert">{{ errorMessage }}</p>
    <p v-if="loading && groups.length === 0" class="instance-hint" role="status">Leyendo la carpeta…</p>

    <template v-else-if="groups.length > 0">
      <section v-for="group in groups" :key="group.kind" class="instance-block" :aria-label="group.label">
        <p class="instance-group-title">{{ group.label }} ({{ group.items.length }})</p>
        <ul class="instance-list">
          <li v-for="mod in group.items" :key="keyOf(mod)" class="instance-row">
            <span class="instance-mods-text">
              <strong>{{ mod.title }}</strong>
              <span>{{ sizeLabel(mod) }}</span>
            </span>
            <UiSwitch
              :model-value="mod.enabled"
              :aria-label="`${mod.enabled ? 'Apagar' : 'Encender'} ${mod.title}`"
              @update:model-value="toggle(mod)"
            />
            <UiButton
              variant="icon"
              :aria-label="`Enseñar ${mod.title} en el explorador`"
              title="Enseñar en el explorador"
              @click="reveal(mod)"
            >
              <FolderIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </UiButton>
            <UiButton
              variant="icon"
              :aria-label="armedRemove === keyOf(mod) ? `Pulsa de nuevo para borrar ${mod.title}` : `Borrar ${mod.title}`"
              :title="armedRemove === keyOf(mod) ? 'Pulsa de nuevo para confirmar' : 'Borrar'"
              :class="{ 'instance-armed': armedRemove === keyOf(mod) }"
              @click="remove(mod)"
            >
              <TrashIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </UiButton>
          </li>
        </ul>
      </section>
    </template>

    <p v-else class="instance-hint">
      <template v-if="hasLoader">
        Sin nada instalado: deja tus <code>.jar</code> en la carpeta
        <code>mods</code> de la instancia y pulsa Actualizar.
      </template>
      <template v-else>
        Para usar mods necesitas un modloader: añádelo al añadir una versión.
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import RefreshIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import { UiButton, UiSwitch } from '@/Common/Components/Ui/Index'
import { useInstanceMods, type InstanceModsProps } from './InstanceMods'

// Cableado mínimo: solo el nombre de la instancia abierta.
const props = defineProps<InstanceModsProps>()
const {
  loading,
  armedRemove,
  errorMessage,
  groups,
  total,
  disabledCount,
  hasLoader,
  keyOf,
  sizeLabel,
  refresh,
  toggle,
  remove,
  reveal,
} = useInstanceMods(props)
</script>
<style src="./Styles/InstanceMods.scss" scoped lang="scss"></style>