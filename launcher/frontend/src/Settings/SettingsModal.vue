<template>
  <div class="settings-overlay" @click.self="requestClose">
    <section class="settings-panel" role="dialog" aria-modal="true" aria-label="Configuración">
      <!-- Cabecera -->
      <header class="settings-header">
        <h2 class="settings-title">Configuración</h2>
        <div class="settings-header-actions">
          <!-- Buscador plegado: se abre junto al cierre y enfoca al tocarlo. -->
          <div class="settings-search" :class="{ 'is-expanded': searchExpanded }">
            <button
              v-if="!searchExpanded"
              type="button"
              class="settings-search-toggle"
              aria-label="Buscar ajustes"
              @click="expandSearch"
            >
              <SearchIcon :size="16" :stroke-width="2" aria-hidden="true" />
            </button>
            <template v-else>
              <SearchIcon :size="16" :stroke-width="2" aria-hidden="true" />
              <input
                :ref="setSearchInput"
                v-model="query"
                class="settings-search-input"
                type="text"
                placeholder="Buscar ajustes…"
                aria-label="Buscar ajustes"
                @blur="onSearchBlur"
              />
            </template>
          </div>
          <UiButton variant="icon" aria-label="Cerrar configuración" @click="requestClose">
            <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </div>
      </header>

      <div class="settings-body">
        <!-- Secciones -->
        <nav class="settings-nav" aria-label="Secciones de configuración">
          <button
            v-for="section in sections"
            :key="section.id"
            type="button"
            class="settings-nav-item al-icon-wrapper"
            :class="{ 'is-active': section.id === activeSection && query === '' }"
            @click="selectSection(section.id)"
          >
            <component
              :is="section.icon"
              class="settings-nav-icon"
              :size="18"
              :stroke-width="1.8"
              aria-hidden="true"
            />
            <span>{{ section.label }}</span>
            <!-- Estado de la sección (Coming Soon / Beta), al final de la fila -->
            <UiBadge v-if="section.badge" :kind="section.badge" placement="inline" />
          </button>
        </nav>

        <!-- Grupos de la vista (sección o resultados) -->
        <div :key="activeSection + query" class="settings-content">
          <UiMotion
            v-for="(entry, groupIndex) in visibleGroups"
            :key="entry.group.id"
            class="settings-group"
            :class="{ 'is-collapsed': isCollapsed(entry.group.id) && query === '' }"
            :index="groupIndex"
          >
            <button
              type="button"
              class="settings-group-head al-icon-wrapper"
              @click="toggleGroup(entry.group.id)"
            >
              <component
                :is="entry.group.icon"
                class="settings-group-icon"
                :size="18"
                :stroke-width="1.8"
                aria-hidden="true"
              />
              <span class="settings-group-text">
                <strong>{{ entry.group.label }}</strong>
                <small>{{ entry.group.description }}</small>
              </span>
              <ChevronIcon
                class="settings-group-chevron"
                :class="{ 'is-collapsed': isCollapsed(entry.group.id) && query === '' }"
                :size="16"
                :stroke-width="2"
                aria-hidden="true"
              />
            </button>
            <div class="settings-group-collapse">
              <div class="settings-group-fields">
                <!-- Zona de peligro: filas compactas (etiqueta + restablecer) -->
                <UiMotion v-if="entry.group.id === 'danger'" :index="groupIndex">
                  <div class="settings-danger">
                    <div
                      v-for="field in entry.group.fields"
                      :key="field.key"
                      class="settings-danger-row"
                      :class="{ 'is-total': field.key === 'reset:all' }"
                    >
                      <span class="settings-danger-label">{{ field.label }}</span>
                      <UiButton
                        v-if="field.kind === 'button'"
                        :variant="field.variant ?? 'ghost'"
                        @click="onFieldButton(field.key)"
                      >
                        {{ isPressed(field.key) ? '¡Listo!' : field.key === 'reset:all' ? field.buttonLabel : 'Restablecer' }}
                      </UiButton>
                    </div>
                  </div>
                </UiMotion>
                <!-- Campos genéricos: en 'menu' van antes del editor; en 'danger' no se pintan -->
                <template v-if="entry.group.id !== 'danger'">
                  <UiMotion
                    v-for="(field, fieldIndex) in entry.group.fields"
                    :key="field.key"
                    class="settings-field"
                    :index="groupIndex + fieldIndex + 1"
                  >
                    <UiSwitch
                      v-if="field.kind === 'switch'"
                      :model-value="switches[field.key] ?? false"
                      :label="field.label"
                      @update:model-value="setSwitch(field.key, $event)"
                    />
                    <UiSlider
                      v-else-if="field.kind === 'slider'"
                      :model-value="numbers[field.key] ?? field.min"
                      :label="field.label"
                      :min="field.min"
                      :max="field.max"
                      :step="field.step"
                      :unit="field.unit"
                      @update:model-value="setNumber(field.key, $event)"
                      @change="commitNumber(field.key)"
                    />
                    <UiSelect
                      v-else-if="field.kind === 'select'"
                      :model-value="texts[field.key] ?? ''"
                      :label="field.label"
                      :options="fieldOptions(field)"
                      @update:model-value="setSelect(field.key, $event)"
                    />
                    <UiTextInput
                      v-else-if="field.kind === 'text'"
                      :model-value="texts[field.key] ?? ''"
                      :label="field.label"
                      :placeholder="field.placeholder"
                      :hint="field.hint"
                      :secret="field.secret"
                      @update:model-value="setText(field.key, $event)"
                      @change="commitText(field.key)"
                    />
                    <UiColorInput
                      v-else-if="field.kind === 'color'"
                      :model-value="texts[field.key] ?? ''"
                      :label="field.label"
                      :palette="field.palette"
                      :show-alpha="field.showAlpha ?? true"
                      @update:model-value="setText(field.key, $event)"
                      @change="commitText(field.key)"
                    />
                    <div v-else-if="field.kind === 'shortcut'" class="settings-file">
                      <span class="settings-file-label">{{ field.label }}</span>
                      <div class="settings-shortcut-row">
                        <UiButton variant="ghost" @click="capturing === field.key ? cancelCapture() : startCapture(field.key)">
                          <template v-if="capturing === field.key">Pulsa las teclas…</template>
                          <template v-else>
                            <span
                              v-for="(part, partIndex) in comboParts(combos[field.key] ?? field.default)"
                              :key="partIndex"
                              class="settings-kbd"
                            >{{ part }}</span>
                          </template>
                        </UiButton>
                        <UiButton variant="ghost" @click="resetShortcut(field.key)">
                          Restablecer
                        </UiButton>
                      </div>
                      <p v-if="capturing === field.key && captureError !== ''" class="settings-hint">
                        {{ captureError }}
                      </p>
                    </div>
                    <div v-else-if="field.kind === 'file'" class="settings-file">
                      <span class="settings-file-label">{{ field.label }}</span>
                      <div v-if="fileChosen(field.key) !== ''" class="settings-file-chip">
                        <span class="settings-file-name">{{ fileChosen(field.key) }}</span>
                        <UiButton variant="icon" aria-label="Quitar archivo" @click="clearFile(field.key)">
                          <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
                        </UiButton>
                      </div>
                      <UiButton variant="ghost" @click="pickFile(field.key)">
                        <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
                        {{ fileChosen(field.key) !== '' ? 'Cambiar' : field.buttonLabel }}
                      </UiButton>
                      <input
                        v-if="field.native === undefined"
                        :ref="(element) => setFileRef(field.key, element)"
                        type="file"
                        class="settings-file-input"
                        :accept="field.accept"
                        tabindex="-1"
                        aria-hidden="true"
                        @change="(event) => onFilePicked(field.key, event)"
                      />
                    </div>
                    <div v-else-if="field.kind === 'fonts'" class="settings-file">
                      <span class="settings-file-label">{{ field.label }}</span>
                      <UiButton variant="ghost" @click="openFontManager">
                        <TypeIcon :size="16" :stroke-width="2" aria-hidden="true" />
                        Gestionar tipografías ({{ fontCount }})
                      </UiButton>
                    </div>
                    <UiButton
                      v-else-if="field.kind === 'button'"
                      :variant="field.variant ?? 'ghost'"
                      @click="onFieldButton(field.key)"
                    >
                      {{ isPressed(field.key) ? '¡Listo!' : field.buttonLabel }}
                    </UiButton>
                    <div
                      v-else-if="field.kind === 'notice'"
                      class="settings-notice"
                      :data-tone="field.tone ?? 'info'"
                      role="note"
                    >
                      <p class="settings-notice-text">{{ field.text }}</p>
                    </div>
                    <div v-else class="settings-list">
                      <div
                        v-for="(_row, rowIndex) in lists[field.key]"
                        :key="rowIndex"
                        class="settings-list-row"
                      >
                        <UiTextInput
                          :model-value="lists[field.key]?.[rowIndex] ?? ''"
                          :placeholder="field.placeholder"
                          :disabled="field.hideManualAdd === true"
                          @update:model-value="setListItem(field.key, rowIndex, $event)"
                        />
                        <UiButton
                          variant="icon"
                          :aria-label="`Quitar fila ${rowIndex + 1}`"
                          @click="removeListItem(field.key, rowIndex)"
                        >
                          <XIcon :size="14" :stroke-width="2" aria-hidden="true" />
                        </UiButton>
                      </div>
                      <UiButton
                        v-if="!field.hideManualAdd"
                        variant="ghost"
                        @click="addListItem(field.key)"
                      >
                        <PlusIcon :size="16" :stroke-width="2" aria-hidden="true" />
                        {{ field.addLabel }}
                      </UiButton>
                      <UiButton
                        v-if="field.nativeFiles !== undefined"
                        variant="ghost"
                        @click="pickNativeFiles(field.key)"
                      >
                        <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
                        Elegir imagen
                      </UiButton>
                      <UiButton
                        v-if="field.picker !== undefined"
                        variant="ghost"
                        @click="pickListFiles(field.key, field.picker === 'directory')"
                      >
                        <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
                        Añadir manual
                      </UiButton>
                      <input
                        v-if="field.picker !== undefined"
                        :ref="(element) => setFileRef(`list:${field.key}`, element)"
                        type="file"
                        class="settings-file-input"
                        multiple
                        tabindex="-1"
                        aria-hidden="true"
                        @change="(event) => onListFilesPicked(field.key, event)"
                      />
                    </div>
                    <p v-if="field.hint && field.kind !== 'text'" class="settings-hint">
                      {{ field.hint }}
                    </p>
                  </UiMotion>
                </template>
                <!-- Orden del menú: editor propio (va al final, tras sus campos) -->
                <UiMenuOrder v-if="entry.group.id === 'menu'" />
                <!-- Posicionamiento: rejilla visual en vez de desplegables -->
                <PositionPicker v-if="entry.group.id === 'positioning'" />
                <!-- Pantalla de carga: catálogo de intros y vista previa -->
                <LoadingScreenEditor v-if="entry.group.id === 'loadingScreen'" />
              </div>
            </div>
          </UiMotion>
          <About v-if="activeSection === 'about' && query.trim() === ''" />
          <p v-else-if="visibleGroups.length === 0" class="settings-empty">
            Sin resultados para esa búsqueda.
          </p>
        </div>
      </div>
    </section>

    <!-- Sub-modal de tipografías (modal dentro del modal) -->
    <div v-if="fontManagerOpen" class="settings-suboverlay" @click.self="closeFontManager">
      <section class="settings-subpanel" role="dialog" aria-modal="true" aria-label="Tipografías">
        <header class="settings-subheader">
          <div class="settings-subhead-text">
            <h3 class="settings-subtitle">Tipografías</h3>
            <p class="settings-subhint">
              Importa tus fuentes y decide cuál usa la interfaz y cuál los títulos.
              Los tamaños y las sombras de aquí son propios de cada fuente: si no
              los defines, mandan los generales de arriba.
            </p>
          </div>
          <UiButton variant="icon" aria-label="Cerrar tipografías" @click="closeFontManager">
            <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </header>
        <div class="settings-subbody">
          <FontList :on-assign-font="applyFontFamily" />
        </div>
      </section>
    </div>

    <!-- Sub-modal de Java (descarga y gestión de instalaciones) -->
    <div v-if="javaManagerOpen" class="settings-suboverlay" @click.self="closeJavaManager">
      <section
        class="settings-subpanel settings-subpanel--wide"
        role="dialog"
        aria-modal="true"
        aria-label="Java"
      >
        <header class="settings-subheader">
          <div class="settings-subhead-text">
            <h3 class="settings-subtitle">Java</h3>
            <p class="settings-subhint">
              Descarga un Java desde Mojang, Eclipse Temurin o Azul Zulu y
              elígelo para el juego. Tienes {{ javaCount }}
              {{ javaCount === 1 ? 'Java descargado' : 'Javas descargados' }}
              por el launcher; cada uno se guarda como una instalación más.
            </p>
          </div>
          <UiButton variant="icon" aria-label="Cerrar Java" @click="closeJavaManager">
            <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
          </UiButton>
        </header>
        <div class="settings-subbody">
          <JavaManager
            :current-path="texts['javaManagedPath'] ?? ''"
            :on-use="applyManagedJava"
            :on-installed="onJavaInstalled"
            :on-removed="onJavaRemoved"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import ChevronIcon from '@animated-color-icons/lucide-vue/ChevronDown.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import PlusIcon from '@animated-color-icons/lucide-vue/Plus.vue'
import TypeIcon from '@animated-color-icons/lucide-vue/Type.vue'
import {
  UiBadge,
  UiButton,
  UiColorInput,
  UiMenuOrder,
  UiMotion,
  UiSelect,
  UiSlider,
  UiSwitch,
  UiTextInput,
} from '@/Common/Components/Ui/Index'
import FontList from './Components/FontList/FontList.vue'
import PositionPicker from './Components/PositionPicker/PositionPicker.vue'
import LoadingScreenEditor from './Components/LoadingScreenEditor/LoadingScreenEditor.vue'
import JavaManager from './Components/JavaManager/JavaManager.vue'
import About from './Components/About/About.vue'
import { useSettingsModal } from './SettingsModal'

// Cableado mínimo: cierre hacia el menú y estado del modal.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const {
  sections,
  activeSection,
  query,
  searchExpanded,
  expandSearch,
  onSearchBlur,
  setSearchInput,
  visibleGroups,
  switches,
  numbers,
  texts,
  lists,
  combos,
  capturing,
  captureError,
  comboParts,
  startCapture,
  cancelCapture,
  resetShortcut,
  setSwitch,
  setNumber,
  commitNumber,
  setText,
  commitText,
  setSelect,
  setListItem,
  fieldOptions,
  selectSection,
  toggleGroup,
  isCollapsed,
  setFileRef,
  pickFile,
  onFilePicked,
  clearFile,
  fileChosen,
  onFieldButton,
  isPressed,
  addListItem,
  removeListItem,
  pickListFiles,
  pickNativeFiles,
  onListFilesPicked,
  fontManagerOpen,
  openFontManager,
  closeFontManager,
  fontCount,
  applyFontFamily,
  javaManagerOpen,
  closeJavaManager,
  javaCount,
  applyManagedJava,
  onJavaInstalled,
  onJavaRemoved,
} = useSettingsModal(() => emit('close'))

// Cierra el modal (si un sub-modal está abierto, cierra ese primero).
function requestClose(): void {
  if (javaManagerOpen.value) {
    closeJavaManager()
    return
  }
  if (fontManagerOpen.value) {
    closeFontManager()
    return
  }
  emit('close')
}
</script>
<style src="./Styles/SettingsModal.scss" scoped lang="scss"></style>
