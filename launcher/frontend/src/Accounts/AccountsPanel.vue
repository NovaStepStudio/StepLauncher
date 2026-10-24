<template>
  <div class="accounts-screen" role="dialog" aria-modal="true" aria-label="Cuentas del juego">
    <!-- Barra superior de pantalla completa (no es un modal) -->
    <header class="accounts-topbar">
      <div class="accounts-heading">
        <UiButton variant="icon" aria-label="Volver al menú" @click="requestClose">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="accounts-titles">
          <p class="accounts-overline">Tus cuentas</p>
          <h2 class="accounts-title">Cuentas</h2>
        </div>
        <span v-if="!loading && loadError === ''" class="accounts-count" role="status">
          {{ accounts.length }} {{ accounts.length === 1 ? 'cuenta' : 'cuentas' }}
        </span>
      </div>
      <div class="accounts-topbar-actions">
        <UiButton variant="icon" aria-label="Cerrar cuentas" @click="requestClose">
          <XIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
      </div>
    </header>

    <!-- Cargando: esqueleto con la forma de la lista -->
    <div v-if="loading" class="accounts-scroll">
      <div class="accounts-page" role="status" aria-label="Cargando cuentas">
        <div v-for="n in 3" :key="n" class="accounts-skel-row" aria-hidden="true">
          <div class="accounts-skel accounts-skel-avatar" />
          <div class="accounts-skel-texts">
            <div class="accounts-skel accounts-skel-text" />
            <div class="accounts-skel accounts-skel-text-short" />
          </div>
        </div>
      </div>
    </div>

    <!-- Error con reintento -->
    <div v-else-if="loadError !== ''" class="accounts-scroll">
      <div class="accounts-feedback" role="alert">
        <p class="accounts-hint">{{ loadError }}</p>
        <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
      </div>
    </div>

    <!-- Vista de alta -->
    <div v-else-if="view === 'add'" class="accounts-scroll">
      <div class="accounts-page">
        <UiButton variant="ghost" class="accounts-back" @click="backToList">
          <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Volver a cuentas
        </UiButton>
        <div class="accounts-kinds" role="radiogroup" aria-label="Clase de cuenta">
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'offline'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'offline' }"
            @click="openAdd('offline')"
          >
            <UserIcon :size="18" :stroke-width="1.8" aria-hidden="true" />
            <span class="accounts-kind-text">
              <strong>Sin conexión</strong>
              <span>Solo pide un nombre, sin contraseña.</span>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'steplauncher'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'steplauncher' }"
            @click="openAdd('steplauncher')"
          >
            <ShieldIcon :size="18" :stroke-width="1.8" aria-hidden="true" />
            <span class="accounts-kind-text">
              <strong>StepLauncher</strong>
              <span>Tu cuenta oficial, con aspectos y servidores.</span>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'custom'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'custom' }"
            @click="openAdd('custom')"
          >
            <ServerIcon :size="18" :stroke-width="1.8" aria-hidden="true" />
            <span class="accounts-kind-text">
              <strong>Servidor externo</strong>
              <span>Otro Yggdrasil con su propia dirección.</span>
            </span>
          </button>
        </div>
        <AccountForm :kind="formKind" @done="backToList" @cancel="backToList" />
      </div>
    </div>

    <!-- Lista de cuentas -->
    <div v-else class="accounts-scroll">
      <div class="accounts-page">
        <div class="accounts-toolbar">
          <h3 class="accounts-subtitle">Elige con qué jugar</h3>
          <div class="accounts-tools">
            <UiTextInput
              :model-value="query"
              placeholder="Buscar cuenta…"
              aria-label="Buscar cuenta por nombre"
              @update:model-value="query = $event"
            />
            <UiButton variant="primary" @click="openAdd('offline')">
              <PlusIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Añadir cuenta
            </UiButton>
          </div>
        </div>

        <div v-if="filtered.length > 0" class="accounts-list" role="listbox" aria-label="Cuentas guardadas">
          <UiMotion
            v-for="(entry, index) in filtered"
            :key="entry.id"
            :index="Math.min(index, 7)"
          >
            <div
              role="option"
              :aria-selected="entry.id === selection?.id"
              class="accounts-row"
              :class="{ 'is-selected': entry.id === selection?.id }"
            >
              <!-- Editor en línea (nombre siempre; jugador solo en offline) -->
              <div v-if="editingId === entry.id" class="accounts-editor">
                <UiTextInput
                  :model-value="editName"
                  label="Nombre visible"
                  :disabled="savingEdit"
                  @update:model-value="editName = $event"
                />
                <UiTextInput
                  v-if="entry.type !== 'authlib'"
                  :model-value="editUsername"
                  label="Jugador"
                  :disabled="savingEdit"
                  @update:model-value="editUsername = $event"
                />
                <p v-else class="accounts-editor-hint">El jugador lo pone su servidor.</p>
                <p v-if="editError !== ''" class="accounts-editor-error" role="alert">{{ editError }}</p>
                <div class="accounts-editor-actions">
                  <UiButton variant="ghost" :disabled="savingEdit" @click="cancelEdit">Cancelar</UiButton>
                  <UiButton variant="primary" :disabled="savingEdit" @click="saveEdit(entry)">
                    {{ savingEdit ? 'Guardando…' : 'Guardar' }}
                  </UiButton>
                </div>
              </div>
              <template v-else>
                <button
                  type="button"
                  class="accounts-main"
                  :aria-label="`Jugar con ${entry.username}`"
                  @click="choose(entry.id)"
                >
                  <span class="accounts-avatar" aria-hidden="true">
                    <img
                      v-if="avatarFor(entry.id) !== ''"
                      class="accounts-avatar-image"
                      :src="avatarFor(entry.id)"
                      :alt="entry.username"
                      loading="lazy"
                    />
                    <span v-else class="accounts-avatar-fallback">{{ (entry.username || entry.name || '?').charAt(0).toUpperCase() }}</span>
                  </span>
                  <span class="accounts-row-text">
                    <strong>{{ entry.username }}</strong>
                    <span>{{ accountServerLabel(entry) }}</span>
                    <span v-if="privateContactOf(entry) !== ''" class="accounts-contact">
                      {{ revealedContacts.has(entry.id) ? privateContactOf(entry) : maskContact(privateContactOf(entry)) }}
                    </span>
                  </span>
                  <span v-if="entry.id === selection?.id" class="accounts-used">En uso</span>
                  <span v-else class="accounts-badges">
                    <span class="accounts-badge">{{ accountTypeLabel(entry.type) }}</span>
                    <span
                      v-if="entry.type === 'authlib'"
                      class="accounts-dot"
                      :class="{ 'is-ok': entry.sessionValid }"
                      :title="entry.sessionValid ? 'Sesión válida' : 'Sesión por renovar'"
                    />
                  </span>
                </button>
                <span class="accounts-side">
                  <UiButton
                    v-if="privateContactOf(entry) !== ''"
                    variant="icon"
                    :aria-label="revealedContacts.has(entry.id) ? 'Ocultar correo' : 'Mostrar correo'"
                    :title="revealedContacts.has(entry.id) ? 'Ocultar correo' : 'Mostrar correo'"
                    @click="toggleContact(entry.id)"
                  >
                    <component
                      :is="revealedContacts.has(entry.id) ? EyeOffIcon : EyeIcon"
                      :size="16"
                      :stroke-width="2"
                      aria-hidden="true"
                    />
                  </UiButton>
                  <UiButton
                    variant="icon"
                    :aria-label="`Editar ${entry.username}`"
                    :title="`Editar ${entry.username}`"
                    @click="startEdit(entry)"
                  >
                    <EditIcon :size="16" :stroke-width="2" aria-hidden="true" />
                  </UiButton>
                  <UiButton
                    v-if="entry.type === 'authlib'"
                    variant="icon"
                    :aria-label="`Renovar sesión de ${entry.username}`"
                    :title="renewingIds.has(entry.id) ? 'Renovando…' : 'Renovar sesión'"
                    :disabled="renewingIds.has(entry.id)"
                    @click="renew(entry.id)"
                  >
                    <RenewIcon :size="16" :stroke-width="2" aria-hidden="true" />
                  </UiButton>
                  <UiButton
                    variant="icon"
                    :aria-label="confirmDeleteId === entry.id ? `Pulsa de nuevo para borrar ${entry.username}` : `Borrar ${entry.username}`"
                    :title="confirmDeleteId === entry.id ? 'Pulsa de nuevo para confirmar' : 'Borrar cuenta'"
                    :class="{ 'is-armed': confirmDeleteId === entry.id }"
                    @click="remove(entry.id)"
                  >
                    <TrashIcon :size="16" :stroke-width="2" aria-hidden="true" />
                  </UiButton>
                </span>
              </template>
            </div>
          </UiMotion>
        </div>
        <div v-else-if="accounts.length > 0" class="accounts-feedback" role="status">
          <p class="accounts-hint">Sin resultados para esa búsqueda.</p>
        </div>
        <div v-else class="accounts-feedback" role="status">
          <UserIcon class="accounts-feedback-icon" :size="26" :stroke-width="1.6" aria-hidden="true" />
          <p class="accounts-hint">Aún no hay cuentas.</p>
          <p class="accounts-hint">Crea una sin conexión o entra con tu cuenta para jugar con nombre.</p>
          <UiButton variant="primary" @click="openAdd('offline')">Añadir cuenta</UiButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import PlusIcon from '@animated-color-icons/lucide-vue/Plus.vue'
import UserIcon from '@animated-color-icons/lucide-vue/User.vue'
import ShieldIcon from '@animated-color-icons/lucide-vue/Shield.vue'
import ServerIcon from '@animated-color-icons/lucide-vue/Server.vue'
import RenewIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import EditIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import EyeIcon from '@animated-color-icons/lucide-vue/Eye.vue'
import EyeOffIcon from '@animated-color-icons/lucide-vue/EyeOff.vue'
import { UiButton, UiMotion, UiTextInput } from '@/Common/Components/Ui/Index'
import AccountForm from './Components/AccountForm/AccountForm.vue'
import { useAccountsPanel } from './AccountsPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const {
  accounts,
  selection,
  view,
  formKind,
  query,
  loading,
  loadError,
  filtered,
  confirmDeleteId,
  renewingIds,
  revealedContacts,
  editingId,
  editName,
  editUsername,
  editError,
  savingEdit,
  avatarFor,
  retry,
  choose,
  remove,
  renew,
  toggleContact,
  startEdit,
  cancelEdit,
  saveEdit,
  openAdd,
  backToList,
  accountTypeLabel,
  accountServerLabel,
  maskContact,
  privateContactOf,
} = useAccountsPanel(() => emit('close'))

// Cierra el panel.
function requestClose(): void {
  emit('close')
}
</script>
<style src="./Styles/AccountsPanel.scss" scoped lang="scss"></style>
