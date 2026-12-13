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

    <div class="instance-mods-toolbar">
      <div class="instance-search">
        <UiTextInput
          :model-value="query"
          placeholder="Buscar contenido…"
          aria-label="Buscar contenido"
          @update:model-value="query = $event"
        />
      </div>
      <UiSelect
        :model-value="pageSize"
        :options="PAGE_SIZE_OPTIONS.map((value) => ({ value, label: `${value} por página` }))"
        aria-label="Cantidad de contenido por página"
        @update:model-value="pageSize = $event"
      />
    </div>

    <div class="instance-kind-filters">
      <button
        v-for="kind in KIND_OPTIONS"
        :key="kind"
        type="button"
        class="instance-kind-chip"
        :class="{ 'is-on': selectedKinds.includes(kind) }"
        @click="toggleKind(kind)"
      >
        {{ kindLabelForChip(kind) }}
      </button>
    </div>

    <p class="instance-count" role="status">
      {{ filteredCount === total ? total : `${filteredCount} de ${total}` }} contenidos
    </p>

    <p v-if="errorMessage !== ''" class="instance-error" role="alert">{{ errorMessage }}</p>
    <p v-if="loading && groups.length === 0" class="instance-hint" role="status">Leyendo la carpeta…</p>

    <template v-else-if="groups.length > 0">
      <section v-for="group in groups" :key="group.kind" class="instance-block" :aria-label="group.label">
        <p class="instance-group-title">{{ group.label }} ({{ group.items.length }})</p>
        <ul class="instance-list">
          <li v-for="mod in group.items" :key="keyOf(mod)" class="instance-row">
            <span class="instance-mod-icon" aria-hidden="true">
              <img v-if="iconFor(mod) !== ''" :src="iconFor(mod)" alt="" loading="lazy" draggable="false" />
              <span v-else>{{ (mod.modrinthTitle || mod.title || mod.name).charAt(0).toUpperCase() }}</span>
            </span>
            <span class="instance-mods-text">
              <strong>{{ mod.modrinthTitle || mod.title }}</strong>
              <span>{{ sizeLabel(mod) }}</span>
            </span>
            <UiSwitch
              :model-value="mod.enabled"
              :aria-label="`${mod.enabled ? 'Apagar' : 'Encender'} ${mod.title}`"
              @update:model-value="toggle(mod)"
            />
            <UiButton
              v-if="!isAndroid"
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

    <div
      v-if="totalPages > 1"
      class="instance-paginator"
      role="navigation"
      aria-label="Paginación de contenido"
    >
      <UiButton variant="ghost" :disabled="currentPage <= 1" @click="prevPage">‹</UiButton>
      <span class="instance-page-label" role="status">
        Página {{ currentPage }} de {{ totalPages }}
      </span>
      <UiButton variant="ghost" :disabled="currentPage >= totalPages" @click="nextPage">›</UiButton>
    </div>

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
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { useInstanceMods, type InstanceModsProps } from './InstanceMods'

// Cableado mínimo: solo el nombre de la instancia abierta.
const props = defineProps<InstanceModsProps>()
const {
  loading,
  armedRemove,
  errorMessage,
  groups,
  filteredCount,
  total,
  disabledCount,
  hasLoader,
  keyOf,
  sizeLabel,
  iconFor,
  PAGE_SIZE_OPTIONS,
  KIND_OPTIONS,
  kindLabelForChip,
  selectedKinds,
  toggleKind,
  query,
  pageSize,
  currentPage,
  totalPages,
  prevPage,
  nextPage,
  refresh,
  toggle,
  remove,
  reveal,
} = useInstanceMods(props)
</script>
<style src="./Styles/InstanceMods.scss" scoped lang="scss"></style>