<template>
  <div class="instance-more">
    <!-- Carpeta, respaldo y clon -->
    <section class="instance-block" aria-label="Mantenimiento">
      <p class="instance-block-title">Mantenimiento</p>
      <div class="instance-actions">
        <UiButton v-if="!isAndroid" variant="ghost" @click="$emit('open-folder')">
          <FolderIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Carpeta
        </UiButton>
        <UiButton variant="ghost" :disabled="backingUp" @click="backup">
          <BackupIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ backingUp ? 'Respaldando…' : 'Respaldo' }}
        </UiButton>
        <UiButton variant="ghost" @click="openClone">
          <CloneIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Clonar
        </UiButton>
      </div>
      <p v-if="backupPath !== ''" class="instance-status">Último respaldo: {{ backupPath }}</p>

      <!-- Clonado -->
      <div v-if="cloneOpen" class="instance-more-clone">
        <UiTextInput
          :model-value="cloneName"
          label="Nombre del clon"
          placeholder="p. ej. Supervivencia-copia"
          :disabled="cloning"
          @update:model-value="cloneName = $event"
        />
        <UiSwitch
          :model-value="cloneCopyVersions"
          label="Copiar las versiones descargadas"
          :disabled="cloning"
          @update:model-value="cloneCopyVersions = $event"
        />
        <p class="instance-hint">
          El clon es una copia independiente: cambiar una no toca la otra.
        </p>
        <p v-if="cloneError !== ''" class="instance-error" role="alert">{{ cloneError }}</p>
        <div class="instance-row-actions">
          <UiButton variant="ghost" :disabled="cloning" @click="cancelClone">Cancelar</UiButton>
          <UiButton variant="primary" :disabled="cloning" @click="submitClone">
            {{ cloning ? 'Clonando…' : 'Clonar' }}
          </UiButton>
        </div>
      </div>
    </section>

    <!-- Integridad -->
    <section class="instance-block" aria-label="Integridad">
      <div class="instance-block-head">
        <p class="instance-block-title">Integridad</p>
        <UiButton v-if="!verifying" variant="ghost" @click="startVerify">
          <ShieldIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Verificar
        </UiButton>
        <UiButton v-else variant="ghost" @click="cancelVerify">
          <XIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Detener
        </UiButton>
      </div>
      <div v-if="verifying" class="instance-more-bar" aria-hidden="true">
        <div class="instance-more-fill" :style="{ width: `${verifyState.percent}%` }" />
      </div>
      <p class="instance-status" role="status">{{ verifySummary }}</p>
      <p v-if="verifyError !== ''" class="instance-error" role="alert">{{ verifyError }}</p>
      <ul v-if="verifyResults.length > 0" class="instance-list">
        <li v-for="result in verifyResults" :key="result.version" class="instance-more-result">
          <p class="instance-more-result-title">
            {{ result.version }} · {{ result.valid ? 'Sana' : `${result.issues.length} problemas` }}
          </p>
          <ul v-if="result.issues.length > 0" class="instance-more-issues">
            <li v-for="(issue, index) in result.issues.slice(0, 8)" :key="`${result.version}-${index}`">
              {{ issueText(issue) }}
            </li>
          </ul>
        </li>
      </ul>
    </section>

    <!-- Respaldo automático -->
    <section class="instance-block" aria-label="Respaldo automático">
      <p class="instance-block-title">Respaldo automático</p>
      <p class="instance-hint">
        Copia automática al finalizar sesión o cada intervalo. Desactivado = solo copias manuales.
      </p>
      <div class="instance-grid">
        <UiSelect
          :model-value="backupSchedule"
          :options="[
            { value: 'off', label: 'Desactivado' },
            { value: 'session', label: 'Al terminar una sesión' },
            { value: 'hours', label: 'Cada X horas' },
            { value: 'days', label: 'Cada X días' },
          ]"
          label="Plan"
          @update:model-value="backupSchedule = $event"
        />
        <UiTextInput
          v-if="backupSchedule === 'hours' || backupSchedule === 'days'"
          :model-value="backupInterval"
          label="Intervalo"
          placeholder="24"
          @update:model-value="backupInterval = $event"
        />
      </div>
      <div class="instance-row-actions">
        <UiButton variant="ghost" :disabled="savingBackupSchedule" @click="saveBackupSchedule">
          {{ savingBackupSchedule ? 'Guardando…' : 'Guardar respaldo automático' }}
        </UiButton>
      </div>
    </section>

    <!-- Zona de peligro -->
    <section class="instance-block is-danger" aria-label="Zona de peligro">
      <p class="instance-block-title">Zona de peligro</p>
      <p class="instance-hint">
        Se borra la carpeta entera de esta instancia: versiones, mundos, mods y
        capturas.
      </p>
      <div class="instance-actions">
        <UiButton
          variant="ghost"
          :class="{ 'instance-armed': confirmDelete }"
          :aria-label="confirmDelete ? 'Pulsa de nuevo para borrar' : 'Borrar instancia'"
          :title="confirmDelete ? 'Pulsa de nuevo para confirmar' : 'Borrar instancia'"
          @click="remove"
        >
          <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
          {{ confirmDelete ? 'Pulsa de nuevo para borrar' : 'Borrar instancia' }}
        </UiButton>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import BackupIcon from '@animated-color-icons/lucide-vue/HardDrive.vue'
import CloneIcon from '@animated-color-icons/lucide-vue/Package.vue'
import FolderIcon from '@animated-color-icons/lucide-vue/FolderOpen.vue'
import ShieldIcon from '@animated-color-icons/lucide-vue/Shield.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiSelect, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { isAndroid } from '@/Common/Composables/Platform'
import { useInstanceMore, type InstanceMoreProps } from './InstanceMore'

// Cableado mínimo: nombre de la instancia y avisos hacia el detalle.
const props = defineProps<InstanceMoreProps>()
const emit = defineEmits<{
  (event: 'open-folder'): void
  (event: 'cloned', name: string): void
  (event: 'deleted'): void
}>()
const {
  backingUp,
  backupPath,
  backupSchedule,
  backupInterval,
  savingBackupSchedule,
  cloneOpen,
  cloneName,
  cloneCopyVersions,
  cloneError,
  cloning,
  verifyState,
  verifyResults,
  verifyError,
  verifying,
  verifySummary,
  confirmDelete,
  issueText,
  backup,
  openClone,
  cancelClone,
  submitClone,
  saveBackupSchedule,
  startVerify,
  cancelVerify,
  remove,
} = useInstanceMore(props, emit)
</script>
<style src="./Styles/InstanceMore.scss" scoped lang="scss"></style>