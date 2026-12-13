<template>
  <div class="instance-launch">
    <div class="instance-block-head">
      <p class="instance-block-title">Ajustes de lanzamiento</p>
      <UiButton v-if="hasOverrides" variant="ghost" :disabled="saving" @click="reset">
        <UndoIcon :size="16" :stroke-width="2" aria-hidden="true" />
        Heredar todo lo global
      </UiButton>
    </div>
    <p class="instance-hint">
      Lo que dejes vacío se toma de los ajustes generales del launcher.
    </p>

    <div class="instance-launch-group">
      <div class="instance-block-head">
        <p class="instance-group-title">Java</p>
        <UiButton variant="ghost" :disabled="saving" @click="inheritJava">
          Heredar lo global
        </UiButton>
      </div>
      <div class="instance-grid">
        <UiTextInput
          :model-value="javaExec"
          label="Java propio"
          placeholder="Vacío = el global"
          :disabled="saving"
          @update:model-value="javaExec = $event"
        />
        <UiSelect
          :model-value="useOfficialJava"
          :options="triOptions"
          label="Java oficial"
          :disabled="saving"
          @update:model-value="useOfficialJava = $event"
        />
      </div>
    </div>

    <div class="instance-launch-group">
      <div class="instance-block-head">
        <p class="instance-group-title">Memoria</p>
        <UiButton variant="ghost" :disabled="saving" @click="inheritRam">
          Heredar lo global
        </UiButton>
      </div>
      <UiTextInput
        :model-value="maxRam"
        label="RAM máxima (MB)"
        placeholder="Vacía = global"
        :disabled="saving"
        @update:model-value="maxRam = $event"
      />
    </div>

    <div class="instance-launch-group">
      <p class="instance-group-title">Pantalla</p>
      <div class="instance-grid">
        <UiSelect
          :model-value="fullscreen"
          :options="triOptions"
          label="Pantalla completa"
          :disabled="saving"
          @update:model-value="fullscreen = $event"
        />
        <UiSelect
          :model-value="customResolution"
          :options="triOptions"
          label="Resolución propia"
          :disabled="saving"
          @update:model-value="customResolution = $event"
        />
      </div>
      <div v-if="customResolution === 'yes'" class="instance-grid">
        <UiTextInput
          :model-value="resWidth"
          label="Ancho"
          placeholder="1920"
          :disabled="saving"
          @update:model-value="resWidth = $event"
        />
        <UiTextInput
          :model-value="resHeight"
          label="Alto"
          placeholder="1080"
          :disabled="saving"
          @update:model-value="resHeight = $event"
        />
      </div>
    </div>

    <div class="instance-launch-group">
      <div class="instance-block-head">
        <p class="instance-group-title">Argumentos</p>
        <UiButton variant="ghost" :disabled="saving" @click="inheritArgs">
          Heredar lo global
        </UiButton>
      </div>
      <div class="instance-grid">
        <UiTextInput
          :model-value="javaArgs"
          label="Argumentos de Java"
          placeholder="Vacíos = globales"
          :disabled="saving"
          @update:model-value="javaArgs = $event"
        />
        <UiTextInput
          :model-value="gameArgs"
          label="Argumentos del juego"
          placeholder="Vacíos = globales"
          :disabled="saving"
          @update:model-value="gameArgs = $event"
        />
      </div>
    </div>

    <div class="instance-launch-group">
      <div class="instance-block-head">
        <p class="instance-group-title">Red</p>
        <UiButton variant="ghost" :disabled="saving" @click="inheritNetwork">
          Heredar lo global
        </UiButton>
      </div>
      <div class="instance-grid">
        <UiTextInput
          :model-value="serverAddress"
          label="Servidor al entrar"
          placeholder="p. ej. play.ejemplo.com"
          :disabled="saving"
          @update:model-value="serverAddress = $event"
        />
        <UiTextInput
          :model-value="serverPort"
          label="Puerto del servidor"
          placeholder="Vacío = por defecto"
          :disabled="saving"
          @update:model-value="serverPort = $event"
        />
      </div>
    </div>

    <div class="instance-launch-group">
      <p class="instance-group-title">Registro</p>
      <UiSelect
        :model-value="detailedLogs"
        :options="triOptions"
        label="Registros detallados"
        :disabled="saving"
        @update:model-value="detailedLogs = $event"
      />
    </div>

    <p v-if="formNotice !== ''" class="instance-error" role="alert">{{ formNotice }}</p>
    <div class="instance-row-actions">
      <UiButton variant="primary" :disabled="saving" @click="submit">
        {{ saving ? 'Guardando…' : 'Guardar lanzamiento' }}
      </UiButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import UndoIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import { UiButton, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import type { InstanceLaunchFields } from '../../Types'
import { useInstanceLaunch, type InstanceLaunchProps } from './InstanceLaunch'

const props = defineProps<InstanceLaunchProps>()
const emit = defineEmits<{
  (event: 'save', fields: InstanceLaunchFields): void
  (event: 'reset'): void
}>()
const {
  javaExec,
  maxRam,
  useOfficialJava,
  fullscreen,
  customResolution,
  resWidth,
  resHeight,
  javaArgs,
  gameArgs,
  serverAddress,
  serverPort,
  detailedLogs,
  formNotice,
  hasOverrides,
  triOptions,
  submit,
  reset,
  inheritJava,
  inheritRam,
  inheritArgs,
  inheritNetwork,
} = useInstanceLaunch(props, emit)
</script>
<style src="./Styles/InstanceLaunch.scss" scoped lang="scss"></style>