<template>
  <div class="instance-form">
    <!-- Encabezado: icono elegido + título -->
    <div class="instance-form-head">
      <span class="instance-form-avatar" aria-hidden="true">
        <img
          v-if="iconUrl !== ''"
          class="instance-form-avatar-image"
          :src="iconUrl"
          :alt="name.trim() !== '' ? name.trim() : 'Icono de la instancia'"
          draggable="false"
        />
        <LayoutIcon v-else :size="22" :stroke-width="1.8" aria-hidden="true" />
      </span>
      <div class="instance-form-titles">
        <h3 class="instance-form-title">Crear instancia</h3>
        <p class="instance-form-subtitle">Tu espacio de juego: se descarga su versión inicial.</p>
      </div>
    </div>

    <!-- Estilo propio: icono y fondo -->
    <section class="instance-form-section" aria-label="Estilo de la instancia">
      <p class="instance-form-section-title">Estilo (opcional)</p>
      <div class="instance-form-assets">
        <div class="instance-form-asset">
          <span class="instance-form-asset-preview" aria-hidden="true">
            <img v-if="iconUrl !== ''" :src="iconUrl" alt="" draggable="false" />
            <ImageIcon v-else :size="18" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <UiButton variant="ghost" :disabled="busy" @click="browseAsset('icon')">
            <ImageIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Icono…
          </UiButton>
        </div>
        <div class="instance-form-asset">
          <span class="instance-form-asset-preview is-wide" aria-hidden="true">
            <img v-if="bannerUrl !== ''" :src="bannerUrl" alt="" draggable="false" />
            <ImageIcon v-else :size="18" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <UiButton variant="ghost" :disabled="busy" @click="browseAsset('banner')">
            <ImageIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Fondo…
          </UiButton>
        </div>
      </div>
    </section>

    <!-- Datos -->
    <UiTextInput
      :model-value="name"
      label="Nombre de la instancia"
      placeholder="p. ej. Supervivencia"
      :disabled="busy"
      @update:model-value="name = $event"
    />
    <div class="instance-form-browse">
      <UiTextInput
        :model-value="version"
        label="Versión inicial"
        placeholder="Sin elegir"
        :disabled="true"
      />
      <UiButton variant="ghost" :disabled="busy" @click="pickerOpen = true">
        <DownloadIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Elegir…
      </UiButton>
    </div>
    <div class="instance-form-grid">
        <UiTextInput
          :model-value="title"
          label="Nombre visible (opcional)"
          placeholder="Vacío = el nombre de la carpeta"
          :disabled="busy"
          @update:model-value="title = $event"
        />
        <UiTextInput
          :model-value="group"
          label="Grupo (opcional)"
          placeholder="p. ej. Modpacks"
          :disabled="busy"
          @update:model-value="group = $event"
        />
      </div>
      <UiTextInput
        :model-value="description"
        label="Descripción (opcional)"
        placeholder="De qué va esta instancia"
        :disabled="busy"
        @update:model-value="description = $event"
      />
      <p v-if="formError !== ''" class="instance-form-error" role="alert">{{ formError }}</p>
    <div class="instance-form-actions">
      <UiButton variant="ghost" :disabled="busy" @click="$emit('cancel')">Volver</UiButton>
      <UiButton variant="primary" :disabled="busy" @click="submit">
        {{ busy ? 'Creando…' : 'Crear instancia' }}
      </UiButton>
    </div>

    <!-- Elector de versión inicial con el panel compartido -->
    <DownloadsPanel
      v-if="pickerOpen"
      pick-only
      @pick="chooseVersion"
      @close="pickerOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import LayoutIcon from '@animated-color-icons/lucide-vue/LayoutGrid.vue'
import DownloadIcon from '@animated-color-icons/lucide-vue/Download.vue'
import ImageIcon from '@animated-color-icons/lucide-vue/Image.vue'
import { UiButton, UiTextInput } from '@/Common/Components/Ui/Index'
import DownloadsPanel from '@/Downloads/Downloads.vue'
import { useInstanceForm } from './InstanceForm'

// Cableado mínimo: alta y avisos hacia el panel.
const emit = defineEmits<{
  (event: 'done', name: string): void
  (event: 'cancel'): void
}>()
const {
  name,
  version,
  title,
  description,
  group,
  pickerOpen,
  iconUrl,
  bannerUrl,
  formError,
  busy,
  browseAsset,
  chooseVersion,
  submit,
} = useInstanceForm((instanceName) => emit('done', instanceName))
</script>
<style src="./Styles/InstanceForm.scss" scoped lang="scss"></style>
