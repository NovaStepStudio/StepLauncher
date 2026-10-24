<template>
  <div class="profile-form">
    <!-- Encabezado: icono elegido + título -->
    <div class="profile-form-head">
      <span class="profile-form-avatar" aria-hidden="true">
        <img
          v-if="customIcon && customIconUrl !== ''"
          class="profile-form-avatar-image"
          :src="customIconUrl"
          :alt="name.trim() !== '' ? name.trim() : 'Icono del perfil'"
          draggable="false"
        />
        <img
          v-else-if="!customIcon && icon !== ''"
          class="profile-form-avatar-image"
          :src="profileIconSrc(icon)"
          :alt="name.trim() !== '' ? name.trim() : 'Icono del perfil'"
          draggable="false"
        />
        <LayersIcon v-else :size="22" :stroke-width="1.8" aria-hidden="true" />
      </span>
      <div class="profile-form-titles">
        <h3 class="profile-form-title">{{ editing ? 'Editar perfil' : 'Crear perfil' }}</h3>
        <p class="profile-form-subtitle">
          {{ editing ? 'Ajusta tu forma de jugar (el nombre no se cambia).' : 'Guarda tu forma de jugar.' }}
        </p>
      </div>
    </div>

    <!-- Icono del perfil (preset o imagen propia) -->
    <section class="profile-form-section" aria-label="Icono del perfil">
      <p class="profile-form-section-title">Icono</p>
      <div class="profile-form-icons" role="radiogroup" aria-label="Icono del perfil">
        <button
          v-for="option in iconOptions"
          :key="option.id"
          type="button"
          role="radio"
          :aria-checked="icon === option.id"
          class="profile-form-icon"
          :class="{ 'is-selected': icon === option.id }"
          :title="option.label"
          :aria-label="option.label"
          :disabled="busy"
          @click="icon = option.id"
        >
          <img
            v-if="option.src !== ''"
            class="profile-form-icon-image"
            :src="option.src"
            :alt="option.label"
            draggable="false"
          />
          <LayersIcon v-else :size="20" :stroke-width="1.8" aria-hidden="true" />
          <CheckIcon
            v-if="icon === option.id"
            class="profile-form-icon-check"
            :size="13"
            :stroke-width="3"
            aria-hidden="true"
          />
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="customIcon"
          class="profile-form-icon"
          :class="{ 'is-selected': customIcon }"
          title="Imagen propia"
          aria-label="Elegir imagen propia"
          :disabled="busy"
          @click="fileInput?.click()"
        >
          <img
            v-if="customIcon && customIconUrl !== ''"
            class="profile-form-icon-image"
            :src="customIconUrl"
            alt="Imagen propia"
            draggable="false"
          />
          <ImageIcon v-else :size="20" :stroke-width="1.8" aria-hidden="true" />
          <CheckIcon
            v-if="customIcon"
            class="profile-form-icon-check"
            :size="13"
            :stroke-width="3"
            aria-hidden="true"
          />
        </button>
      </div>
      <p v-if="customIcon" class="profile-form-hint" role="status">Imagen propia elegida.</p>
      <input
        ref="fileInput"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        class="profile-form-file"
        aria-label="Elegir imagen propia"
        tabindex="-1"
        @change="onIconFile"
      />
    </section>

    <!-- Nombre del perfil -->
    <UiTextInput
      :model-value="name"
      label="Nombre del perfil"
      placeholder="p. ej. Supervivencia con mods"
      :disabled="busy || editing"
      @update:model-value="name = $event"
    />

    <!-- Versión a jugar -->
    <UiSelect
      :model-value="version"
      :options="versionOptions"
      label="Versión a jugar"
      placeholder="Elige la versión"
      :disabled="busy || versionOptions.length === 0"
      @update:model-value="version = $event"
    />
    <p v-if="versionOptions.length === 0" class="profile-form-hint" role="status">
      Aún no hay versiones instaladas: descarga una primero.
    </p>

    <!-- Lanzamiento: carpeta, java y argumentos -->
    <section class="profile-form-section" aria-label="Lanzamiento">
      <p class="profile-form-section-title">Lanzamiento</p>
      <div class="profile-form-browse">
        <UiTextInput
          :model-value="gameDir"
          label="Carpeta de juego (opcional)"
          placeholder="Vacía = la del launcher"
          :disabled="busy"
          @update:model-value="gameDir = $event"
        />
        <UiButton variant="ghost" :disabled="busy" @click="browseGameDir">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Examinar…
        </UiButton>
      </div>
      <div class="profile-form-browse">
        <UiTextInput
          :model-value="javaExec"
          label="Java propio (opcional)"
          placeholder="Vacío = el global"
          :disabled="busy"
          @update:model-value="javaExec = $event"
        />
        <UiButton variant="ghost" :disabled="busy" @click="browseJava">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Examinar…
        </UiButton>
      </div>
      <UiTextInput
        :model-value="javaArgs"
        label="Argumentos extra de Java (opcional)"
        placeholder="p. ej. -XX:+UseG1GC"
        :disabled="busy"
        @update:model-value="javaArgs = $event"
      />
    </section>

    <!-- Ventana: resolución y pantalla completa -->
    <section class="profile-form-section" aria-label="Ventana del juego">
      <p class="profile-form-section-title">Ventana del juego</p>
      <div class="profile-form-grid">
        <UiTextInput
          :model-value="resWidth"
          label="Ancho (opcional)"
          placeholder="1920"
          :disabled="busy"
          @update:model-value="resWidth = $event"
        />
        <UiTextInput
          :model-value="resHeight"
          label="Alto (opcional)"
          placeholder="1080"
          :disabled="busy"
          @update:model-value="resHeight = $event"
        />
      </div>
      <UiSwitch
        :model-value="fullscreen"
        label="Pantalla completa (el perfil la decide al lanzar)"
        :disabled="busy"
        @update:model-value="fullscreen = $event"
      />
    </section>

    <p v-if="formError !== ''" class="profile-form-error" role="alert">{{ formError }}</p>

    <div class="profile-form-actions">
      <UiButton variant="ghost" :disabled="busy" @click="$emit('cancel')">Volver</UiButton>
      <UiButton variant="primary" :disabled="busy" @click="submit">
        {{ busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear perfil' }}
      </UiButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import ImageIcon from '@animated-color-icons/lucide-vue/Image.vue'
import LayersIcon from '@animated-color-icons/lucide-vue/Layers.vue'
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { profileIconSrc, useProfileForm, type ProfileFormProps } from './ProfileForm'

// Cableado mínimo: perfil a editar y avisos hacia el picker.
const props = defineProps<ProfileFormProps>()
const emit = defineEmits<{
  (event: 'done', name: string, version: string): void
  (event: 'cancel'): void
}>()
const {
  editing,
  name,
  icon,
  customIcon,
  customIconUrl,
  version,
  gameDir,
  javaExec,
  javaArgs,
  resWidth,
  resHeight,
  fullscreen,
  formError,
  busy,
  versionOptions,
  iconOptions,
  browseIconFile,
  browseGameDir,
  browseJava,
  submit,
} = useProfileForm(props, (profileName, profileVersion) => emit('done', profileName, profileVersion))

// Entrada oculta de la imagen propia (la abre la casilla Personalizado).
const fileInput = ref<HTMLInputElement | null>(null)

// Pasa el archivo elegido al formulario y limpia la entrada.
function onIconFile(event: Event): void {
  const target = event.target as HTMLInputElement | null
  const file = target?.files?.[0] ?? null
  if (target !== null) {
    target.value = ''
  }
  void browseIconFile(file)
}
</script>
<style src="./Styles/ProfileForm.scss" scoped lang="scss"></style>
