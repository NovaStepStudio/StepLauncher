<template>
  <section class="step-configure">
    <StepHead :icon="meta.icon" :title="meta.title" :subtitle="meta.subtitle" />

    <!-- Esqueleto mientras llega la configuración real -->
    <div v-if="loading" class="step-configure-loading" role="status" aria-label="Cargando tu configuración">
      <span class="step-configure-spinner" aria-hidden="true" />
      Leyendo tu configuración…
    </div>

    <div v-else class="step-configure-groups">
      <!-- Comportamiento del launcher -->
      <fieldset class="step-card">
        <legend class="step-card-title">
          <PowerIcon :size="14" :stroke-width="2" aria-hidden="true" />
          Comportamiento
        </legend>
        <UiSwitch
          :model-value="isSwitchOn('checkUpdates')"
          label="Buscar actualizaciones al abrir"
          @update:model-value="setSwitch('checkUpdates', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('trayOnClose')"
          label="Minimizar a la bandeja al cerrar"
          @update:model-value="setSwitch('trayOnClose', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('hideLauncher')"
          label="Ocultar el launcher mientras juegas"
          @update:model-value="setSwitch('hideLauncher', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('showNews')"
          label="Mostrar noticias de Minecraft"
          @update:model-value="setSwitch('showNews', $event)"
        />
      </fieldset>

      <!-- Minecraft -->
      <fieldset class="step-card">
        <legend class="step-card-title">
          <GamepadIcon :size="14" :stroke-width="2" aria-hidden="true" />
          Minecraft
        </legend>
        <UiSlider
          :model-value="numberOf('ram', 2)"
          label="Memoria para el juego"
          :min="1"
          :max="maxRam"
          :step="1"
          unit=" GB"
          @update:model-value="previewNumber('ram', $event)"
          @change="commitNumber('ram', $event)"
        />
        <p class="step-card-hint">Tu equipo tiene {{ maxRam }} GB: no te pases.</p>
        <UiSelect
          :model-value="textOf('javaMode')"
          label="Java del juego"
          :options="javaModes"
          @update:model-value="setText('javaMode', $event)"
        />
        <UiSelect
          v-if="textOf('javaMode') === 'system'"
          :model-value="textOf('javaSystemPath')"
          label="Java del sistema"
          :options="javaOptions"
          @update:model-value="setText('javaSystemPath', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('verifyBeforeLaunch')"
          label="Verificar archivos antes de jugar"
          @update:model-value="setSwitch('verifyBeforeLaunch', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('compatMode')"
          label="Modo compatibilidad (equipos viejos)"
          @update:model-value="setSwitch('compatMode', $event)"
        />
      </fieldset>

      <!-- Almacenamiento -->
      <fieldset class="step-card">
        <legend class="step-card-title">
          <DriveIcon :size="14" :stroke-width="2" aria-hidden="true" />
          Almacenamiento
        </legend>
        <UiSwitch
          :model-value="isSwitchOn('separateGameDir')"
          label="Carpeta «game» separada"
          @update:model-value="setSwitch('separateGameDir', $event)"
        />
        <p class="step-card-hint">
          Con la carpeta separada, cada instancia guarda sus archivos en su
          propio sitio y no se mezclan entre versiones.
        </p>
      </fieldset>

      <!-- Cosas básicas -->
      <fieldset class="step-card">
        <legend class="step-card-title">
          <BellIcon :size="14" :stroke-width="2" aria-hidden="true" />
          Cosas básicas
        </legend>
        <UiSwitch
          :model-value="isSwitchOn('notifyLaunch')"
          label="Avisarme al lanzar Minecraft"
          @update:model-value="setSwitch('notifyLaunch', $event)"
        />
        <UiSwitch
          :model-value="isSwitchOn('detailedLogs')"
          label="Registro detallado (ayuda a diagnosar)"
          @update:model-value="setSwitch('detailedLogs', $event)"
        />
      </fieldset>

      <p class="step-configure-note">
        <InfoIcon :size="14" :stroke-width="2" aria-hidden="true" />
        Todo se guarda al instante. El resto de ajustes vive en
        <strong>Ajustes</strong>, siempre a mano.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import PowerIcon from '@animated-color-icons/lucide-vue/Power.vue'
import GamepadIcon from '@animated-color-icons/lucide-vue/Gamepad2.vue'
import DriveIcon from '@animated-color-icons/lucide-vue/HardDrive.vue'
import BellIcon from '@animated-color-icons/lucide-vue/Bell.vue'
import InfoIcon from '@animated-color-icons/lucide-vue/Info.vue'
import { UiSelect, UiSlider, UiSwitch } from '@/Common/Components/Ui/Index'
import StepHead from '../StepHead/StepHead.vue'
import { useStepConfigure } from './StepConfigure'

// Cableado mínimo: valores vivos de la configuración y sus manejadores.
const {
  meta,
  loading,
  maxRam,
  javaModes,
  javaOptions,
  isSwitchOn,
  numberOf,
  textOf,
  setSwitch,
  previewNumber,
  commitNumber,
  setText,
} = useStepConfigure()
</script>
<style src="./Styles/StepConfigure.scss" scoped lang="scss"></style>