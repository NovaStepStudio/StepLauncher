<template>
  <Teleport to="body">
    <div v-if="open" class="install-modal-backdrop" @click.self="close">
      <div class="install-modal" role="dialog" aria-modal="true" :aria-label="`Instalar ${title}`">
        <header class="install-modal-head">
          <div class="install-modal-icon" aria-hidden="true">
            <img v-if="iconUrl" :src="iconUrl" alt="" />
            <span v-else>{{ title.charAt(0).toUpperCase() }}</span>
          </div>
          <div class="install-modal-titles">
            <p class="install-modal-kicker">{{ progress ? 'Instalando contenido' : 'Instalar contenido' }}</p>
            <h3 class="install-modal-title">{{ title }}</h3>
          </div>
          <button type="button" class="install-modal-close" aria-label="Cerrar" :disabled="!canClose" @click="close">✕</button>
        </header>

        <!-- Progreso real de la instalación en curso -->
        <section v-if="progress" class="install-modal-body install-progress">
          <p class="install-progress-message">{{ progress.message }}</p>
          <div
            class="install-progress-track"
            :class="{
              'is-indeterminate': progressIndeterminate,
              'is-done': progress.state === 'done',
              'is-error': progress.state === 'error',
            }"
            role="progressbar"
            :aria-valuenow="progressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="progressPhaseLabel"
          >
            <div
              class="install-progress-fill"
              :style="progressIndeterminate ? undefined : { width: `${progressPercent}%` }"
            />
          </div>
          <p class="install-progress-meta">
            <span>{{ progressPhaseLabel }}</span>
            <span v-if="progress.total > 1 && progress.state !== 'error'">{{ progressPercent }} %</span>
          </p>
          <p v-if="progress.state === 'done' && progress.instance !== ''" class="install-progress-note">
            Instancia «{{ progress.instance }}» creada y lista para jugar.
          </p>
          <p v-if="progress.state === 'error'" class="install-progress-note is-error">
            {{ progress.error }}
          </p>
        </section>

        <!-- Elección de destino (antes de empezar) -->
        <template v-else>
          <section class="install-modal-body">
            <p class="install-modal-label">Destino</p>
            <div class="install-modal-destinations">
              <button type="button" class="install-destination" :class="{ 'is-on': destination === 'global' }" @click="destination = 'global'">
                <span class="install-destination-title">Juego global</span>
                <span class="install-destination-note">Se instala en el juego compartido.</span>
              </button>
              <button type="button" class="install-destination" :class="{ 'is-on': destination === 'instance' }" @click="destination = 'instance'">
                <span class="install-destination-title">Instancia existente</span>
                <span class="install-destination-note">Elige una instancia ya creada.</span>
              </button>
              <button v-if="isModpack" type="button" class="install-destination" :class="{ 'is-on': destination === 'new' }" @click="destination = 'new'">
                <span class="install-destination-title">Crear instancia</span>
                <span class="install-destination-note">Crea una instancia nueva a partir del modpack (con su icono).</span>
              </button>
            </div>

            <div v-if="destination === 'instance'" class="install-modal-field">
              <label class="install-modal-field-label">Instancia</label>
              <select class="install-modal-select" :disabled="loadingInstances" :value="selectedInstance" @change="selectedInstance = ($event.target as HTMLSelectElement).value">
                <option v-for="instance in instances" :key="instance.name" :value="instance.name">
                  {{ instance.title || instance.name }}
                </option>
              </select>
              <p v-if="instances.length === 0 && !loadingInstances" class="install-modal-hint">
                No hay instancias creadas todavía.
              </p>
            </div>

            <div v-if="destination === 'new'" class="install-modal-field">
              <label class="install-modal-field-label">Nombre de la instancia</label>
              <input v-model="newInstanceName" class="install-modal-input" type="text" />
            </div>
          </section>

          <footer class="install-modal-footer">
            <button type="button" class="install-modal-button is-ghost" @click="close">Cancelar</button>
            <button type="button" class="install-modal-button is-primary" :disabled="!canConfirm" @click="confirm">
              Instalar
            </button>
          </footer>
        </template>

        <!-- Pie del progreso: cerrable al terminar -->
        <footer v-if="progress" class="install-modal-footer">
          <button type="button" class="install-modal-button is-primary" :disabled="!canClose" @click="close">
            {{ progress.state === 'working' ? 'Instalando…' : 'Cerrar' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useInstallModal, type InstallModalPayload, type InstallModalProps } from './InstallModal'

const props = withDefaults(defineProps<InstallModalProps>(), { iconUrl: '', progress: null })
const emit = defineEmits<{ (event: 'close'): void; (event: 'install', payload: InstallModalPayload): void }>()

const {
  destination,
  instances,
  loadingInstances,
  selectedInstance,
  newInstanceName,
  canClose,
  canConfirm,
  progressPercent,
  progressIndeterminate,
  progressPhaseLabel,
  confirm,
  close,
} = useInstallModal(props, (event, payload) => {
  if (event === 'close') emit('close')
  else if (event === 'install' && payload !== undefined) emit('install', payload as InstallModalPayload)
})
</script>
<style src="./Styles/InstallModal.scss" scoped lang="scss"></style>
