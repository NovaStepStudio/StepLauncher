<template>
  <div class="font-list">
    <!-- Pestañas: biblioteca, importar y Google Fonts -->
    <div class="font-tabs" role="tablist" aria-label="Secciones de tipografías">
      <button
        v-for="entry in FONT_TABS"
        :key="entry.id"
        type="button"
        role="tab"
        class="font-tab"
        :class="{ 'is-active': tab === entry.id }"
        :aria-selected="tab === entry.id"
        @click="selectTab(entry.id)"
      >
        <span>{{ entry.label }}</span>
        <span v-if="entry.id === 'library' && fonts.length > 0" class="font-tab-count">
          {{ fonts.length }}
        </span>
      </button>
    </div>

    <!-- Biblioteca: las fuentes ya importadas -->
    <section
      v-if="tab === 'library'"
      class="font-panel"
      role="tabpanel"
      aria-label="Biblioteca de tipografías"
    >
      <p class="font-panel-note">
        Aquí importas y organizas tus fuentes. El tamaño y la sombra de cada una
        son <strong>propios</strong>: solo se aplican cuando esa fuente está en
        uso. Si no los defines, mandan los generales de «Apariencia».
      </p>

      <!-- Todavía no hay ninguna fuente -->
      <div v-if="fonts.length === 0" class="font-empty">
        <p class="font-empty-text">Todavía no has importado ninguna tipografía.</p>
        <UiButton variant="ghost" @click="selectTab('import')">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Importar una
        </UiButton>
      </div>

      <template v-else>
        <!-- Filtro por nombre (solo si hay bastantes) -->
        <div v-if="fonts.length > 4" class="font-filter">
          <UiTextInput v-model="filter" label="Filtrar" placeholder="Nombre de la tipografía" />
        </div>

        <p v-if="filteredFonts.length === 0" class="font-empty-text">
          Ninguna tipografía coincide con ese nombre.
        </p>

        <!-- Una ficha por fuente -->
        <div
          v-for="slot in pagedFonts"
          :key="slot.path"
          class="font-card"
          :class="{ 'is-open': isExpanded(slot) }"
        >
          <button
            type="button"
            class="font-card-head"
            :aria-expanded="isExpanded(slot)"
            @click="toggleExpanded(slot)"
          >
            <span class="font-card-name" :style="{ fontFamily: `'${slot.name}', sans-serif` }">
              {{ slot.name }}
            </span>
            <span class="font-card-kind">{{ fontKindLabel(slot.type) }}</span>
            <span v-if="usageLabel(slot) !== ''" class="font-card-usage">
              {{ usageLabel(slot) }}
            </span>
            <ChevronIcon
              class="font-card-chevron"
              :class="{ 'is-open': isExpanded(slot) }"
              :size="16"
              :stroke-width="2"
              aria-hidden="true"
            />
          </button>

          <!-- Ficha abierta: los ajustes propios de esta fuente -->
          <div v-if="isExpanded(slot)" class="font-card-body">
            <!-- Dónde se puede usar -->
            <div class="font-card-use">
              <UiButton
                v-if="slot.type === 'secundary'"
                variant="ghost"
                :disabled="usageLabel(slot) === 'Fuente de interfaz'"
                @click="onUseAsInterface(slot)"
              >
                <CheckIcon
                  v-if="usageLabel(slot) === 'Fuente de interfaz'"
                  :size="16"
                  :stroke-width="2"
                  aria-hidden="true"
                />
                Usar como fuente de interfaz
              </UiButton>
              <UiButton
                v-if="slot.type === 'primary'"
                variant="ghost"
                :disabled="usageLabel(slot) === 'Fuente destacada'"
                @click="onUseAsDisplay(slot)"
              >
                <CheckIcon
                  v-if="usageLabel(slot) === 'Fuente destacada'"
                  :size="16"
                  :stroke-width="2"
                  aria-hidden="true"
                />
                Usar como fuente destacada
              </UiButton>
            </div>
            <p class="font-card-hint">
              <template v-if="slot.type === 'secundary'">
                Una fuente «Normal» sirve para el texto de la interfaz. Cambia su
                tipo a «Destacada» si la quieres para los títulos.
              </template>
              <template v-else>
                Una fuente «Destacada» sirve para los títulos. Cambia su tipo a
                «Normal» si la quieres para el texto de la interfaz.
              </template>
            </p>

            <!-- Tipo -->
            <UiSelect
              :model-value="slot.type"
              label="Tipo"
              :options="FONT_KIND_OPTIONS"
              @update:model-value="(value) => onKind(slot, value)"
            />

            <!-- Tamaño propio -->
            <UiSwitch
              :model-value="hasOwnSize(slot)"
              label="Tamaño propio"
              @update:model-value="(value) => onSizeEnabled(slot, value)"
            />
            <UiSlider
              v-if="hasOwnSize(slot)"
              :model-value="slot.sizePx ?? 17"
              :min="10"
              :max="56"
              :step="1"
              unit=" px"
              @update:model-value="(value) => onSize(slot, value)"
              @change="onSizeCommit(slot)"
            />
            <p v-else class="font-card-hint">
              Sin tamaño propio: manda «{{ slot.type === 'primary' ? 'Tamaño de títulos' : 'Tamaño de textos' }}»
              de Apariencia.
            </p>

            <!-- Sombra propia -->
            <UiSwitch
              :model-value="hasOwnShadow(slot)"
              label="Sombra propia"
              @update:model-value="(value) => onShadowEnabled(slot, value)"
            />
            <template v-if="hasOwnShadow(slot)">
              <UiColorInput
                :model-value="slot.shadow?.color ?? '#000000'"
                label="Color de la sombra"
                @update:model-value="(value) => onShadowColor(slot, value)"
                @change="onShadowColorCommit(slot)"
              />
              <UiSlider
                :model-value="slot.shadow?.blur ?? 0"
                label="Desenfoque de sombra"
                :min="0"
                :max="12"
                :step="1"
                unit=" px"
                @update:model-value="(value) => onShadowBlur(slot, value)"
                @change="onShadowBlurCommit(slot)"
              />
              <UiSlider
                :model-value="slot.shadow?.offsetX ?? 0"
                label="Sombra horizontal"
                :min="-8"
                :max="8"
                :step="1"
                unit=" px"
                @update:model-value="(value) => onShadowOffset(slot, 'x', value)"
                @change="onShadowOffsetCommit(slot)"
              />
              <UiSlider
                :model-value="slot.shadow?.offsetY ?? 0"
                label="Sombra vertical"
                :min="-8"
                :max="8"
                :step="1"
                unit=" px"
                @update:model-value="(value) => onShadowOffset(slot, 'y', value)"
                @change="onShadowOffsetCommit(slot)"
              />
            </template>
            <p v-else class="font-card-hint">
              Sin sombra propia: manda «{{ slot.type === 'primary' ? 'Sombra en títulos' : 'Sombra en textos' }}»
              de Apariencia.
            </p>

            <!-- Eliminar -->
            <div class="font-card-danger">
              <UiButton variant="danger" @click="onDelete(slot)">
                <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
                Eliminar
              </UiButton>
            </div>
          </div>
        </div>

        <!-- Paginación (si hay más de una página) -->
        <div v-if="totalPages > 1" class="font-list-pager">
          <UiButton variant="ghost" :disabled="page <= 1" @click="prevPage">Anterior</UiButton>
          <span class="font-list-page">{{ page }} de {{ totalPages }}</span>
          <UiButton variant="ghost" :disabled="page >= totalPages" @click="nextPage">Siguiente</UiButton>
        </div>
      </template>
    </section>

    <!-- Importar desde el disco -->
    <section
      v-else-if="tab === 'import'"
      class="font-panel"
      role="tabpanel"
      aria-label="Importar tipografía"
    >
      <p class="font-panel-note">
        Elige un archivo de tu disco (.ttf, .otf, .woff o .woff2). Se copia a la
        biblioteca del launcher y queda disponible para la interfaz y los títulos.
      </p>
      <div class="font-import">
        <UiTextInput v-model="nextName" label="Nombre" placeholder="Mi tipografía" />
        <UiSelect v-model="nextKind" label="Tipo" :options="FONT_KIND_OPTIONS" />
      </div>
      <div class="font-import-actions">
        <UiButton variant="primary" :disabled="importing" @click="onImport">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ importing ? 'Importando…' : 'Elegir archivo e importar' }}
        </UiButton>
      </div>
      <p class="font-card-hint">
        Si dejas el nombre vacío se usa el del archivo. El tipo decide si la
        fuente sirve para el texto de la interfaz o para los títulos.
      </p>
    </section>

    <!-- Google Fonts -->
    <section v-else class="font-panel" role="tabpanel" aria-label="Google Fonts">
      <p class="font-panel-note">
        Requiere internet: la búsqueda y la descarga de las tipografías van a
        Google Fonts. El archivo se guarda en el launcher como cualquier otra
        tipografía importada.
      </p>
      <div class="font-import">
        <UiTextInput
          v-model="googleQuery"
          label="Texto de la búsqueda"
          placeholder="Roboto, Inter, Playfair…"
          @change="onGoogleSearch"
        />
        <UiButton
          variant="primary"
          :disabled="googleBusy || googleQuery.trim() === ''"
          @click="onGoogleSearch"
        >
          <SearchIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ googleBusy ? 'Buscando…' : 'Buscar' }}
        </UiButton>
      </div>
      <div class="font-import">
        <UiSelect v-model="googleKind" label="Tipo de las tipografías de Google" :options="FONT_KIND_OPTIONS" />
      </div>
      <div class="font-google-results">
        <div v-for="entry in googleResults" :key="entry.family" class="font-google-row">
          <span class="font-google-name">{{ entry.family }}</span>
          <span class="font-google-kind">{{ entry.category }}</span>
          <UiButton
            variant="ghost"
            :disabled="googleBusy"
            :aria-label="`Importar ${entry.family}`"
            @click="onGoogleImport(entry.family)"
          >
            <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Importar
          </UiButton>
        </div>
        <p v-if="googleSearched && googleResults.length === 0" class="font-empty-text">
          Ninguna tipografía coincide con ese texto.
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import ChevronIcon from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import {
  UiButton,
  UiColorInput,
  UiSelect,
  UiSlider,
  UiSwitch,
  UiTextInput,
} from '@/Common/Components/Ui/Index'
import { FONT_KIND_OPTIONS, FONT_TABS, useFontList } from './FontList'

// Props: el panel avisa cuando se aplica una familia (para que el desplegable
// de «Fuente de interfaz»/«Fuente destacada» de Apariencia se entere).
const props = defineProps<{
  onAssignFont?: (key: 'uiFontFamily' | 'displayFontFamily', value: string) => void
}>()

// Cableado mínimo: estado del gestor de tipografías.
const {
  fonts,
  filteredFonts,
  pagedFonts,
  page,
  totalPages,
  tab,
  filter,
  selectTab,
  isExpanded,
  toggleExpanded,
  usageLabel,
  onUseAsInterface,
  onUseAsDisplay,
  hasOwnSize,
  hasOwnShadow,
  nextName,
  nextKind,
  importing,
  onImport,
  googleQuery,
  googleKind,
  googleBusy,
  googleSearched,
  googleResults,
  onGoogleSearch,
  onGoogleImport,
  onKind,
  onSizeEnabled,
  onSize,
  onSizeCommit,
  onShadowEnabled,
  onShadowColor,
  onShadowColorCommit,
  onShadowBlur,
  onShadowBlurCommit,
  onShadowOffset,
  onShadowOffsetCommit,
  onDelete,
  prevPage,
  nextPage,
  fontKindLabel,
} = useFontList(props)
</script>
<style src="./Styles/FontList.scss" scoped lang="scss"></style>
