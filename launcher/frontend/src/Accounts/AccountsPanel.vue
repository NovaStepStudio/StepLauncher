<template>
  <div class="accounts-screen" role="dialog" aria-modal="true" aria-label="Cuentas del juego">
    <!-- Barra superior de pantalla completa (no es un modal) -->
    <header class="accounts-topbar">
      <div class="accounts-heading">
        <UiButton variant="icon" aria-label="Volver" @click="requestBack">
          <BackIcon :size="18" :stroke-width="2" aria-hidden="true" />
        </UiButton>
        <div class="accounts-titles">
          <p class="accounts-overline">Tus cuentas</p>
          <h2 class="accounts-title">Cuentas</h2>
        </div>
        <span v-if="!loading && loadError === ''" class="accounts-count" role="status">
          <UsersIcon :size="13" :stroke-width="2.2" aria-hidden="true" />
          {{ accounts.length }} {{ accounts.length === 1 ? 'cuenta' : 'cuentas' }}
        </span>
      </div>
      <div class="accounts-topbar-actions">
        <UiButton variant="icon" aria-label="Cerrar cuentas" @click="emit('close')">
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
      <div class="accounts-page">
        <div class="accounts-feedback" role="alert">
          <span class="accounts-feedback-icon-wrap">
            <AlertIcon :size="22" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <p class="accounts-feedback-title">{{ loadError }}</p>
          <UiButton variant="ghost" @click="retry">Reintentar</UiButton>
        </div>
      </div>
    </div>

    <!-- Vista de alta -->
    <div v-else-if="view === 'add'" class="accounts-scroll">
      <div class="accounts-page">
        <UiButton variant="ghost" class="accounts-back" @click="backToList">
          <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
          Volver a cuentas
        </UiButton>
        <header class="accounts-view-head">
          <div class="accounts-view-heading">
            <h3 class="accounts-subtitle">Añadir una cuenta</h3>
            <p class="accounts-view-hint">Elige cómo quieres entrar al juego. Podrás cambiarla cuando quieras.</p>
          </div>
        </header>
        <div class="accounts-kinds" role="radiogroup" aria-label="Clase de cuenta">
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'offline'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'offline' }"
            @click="openAdd('offline')"
          >
            <span class="accounts-kind-icon" aria-hidden="true">
              <UserIcon :size="18" :stroke-width="1.8" />
            </span>
            <span class="accounts-kind-text">
              <strong>Sin conexión</strong>
              <span>Solo pide un nombre, sin contraseña.</span>
            </span>
            <CheckIcon
              v-if="formKind === 'offline'"
              class="accounts-kind-check"
              :size="15"
              :stroke-width="2.4"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'steplauncher'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'steplauncher' }"
            @click="openAdd('steplauncher')"
          >
            <span class="accounts-kind-icon" aria-hidden="true">
              <ShieldIcon :size="18" :stroke-width="1.8" />
            </span>
            <span class="accounts-kind-text">
              <strong>StepLauncher</strong>
              <span>Tu cuenta oficial, con aspectos y servidores.</span>
            </span>
            <CheckIcon
              v-if="formKind === 'steplauncher'"
              class="accounts-kind-check"
              :size="15"
              :stroke-width="2.4"
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            role="radio"
            :aria-checked="formKind === 'custom'"
            class="accounts-kind"
            :class="{ 'is-active': formKind === 'custom' }"
            @click="openAdd('custom')"
          >
            <span class="accounts-kind-icon" aria-hidden="true">
              <ServerIcon :size="18" :stroke-width="1.8" />
            </span>
            <span class="accounts-kind-text">
              <strong>Servidor externo</strong>
              <span>Otro Yggdrasil con su propia dirección.</span>
            </span>
            <CheckIcon
              v-if="formKind === 'custom'"
              class="accounts-kind-check"
              :size="15"
              :stroke-width="2.4"
              aria-hidden="true"
            />
          </button>
        </div>
        <AccountForm :kind="formKind" @done="backToList" @cancel="backToList" />
      </div>
    </div>

    <!-- Panel de la cuenta oficial -->
    <div v-else-if="view === 'dashboard' && dashboardAccount !== null" class="accounts-scroll">
      <AccountDashboard :account="dashboardAccount" @close="backFromDashboard" />
    </div>

    <!-- Lista de cuentas -->
    <div v-else class="accounts-scroll">
      <div class="accounts-page">
        <header class="accounts-view-head accounts-view-head-row">
          <div class="accounts-view-heading">
            <h3 class="accounts-subtitle">Tus cuentas</h3>
            <p class="accounts-view-hint">Selecciona la cuenta con la que jugarás. La cuenta marcada es la que usará el launcher al iniciar.</p>
          </div>
          <div class="accounts-tools">
            <div class="accounts-search">
              <UiTextInput
                :model-value="query"
                placeholder="Buscar cuenta por nombre o jugador…"
                aria-label="Buscar cuenta por nombre"
                @update:model-value="query = $event"
              />
            </div>
            <UiButton variant="primary" @click="openAdd('offline')">
              <PlusIcon :size="16" :stroke-width="2" aria-hidden="true" />
              Añadir cuenta
            </UiButton>
          </div>
        </header>

        <div class="accounts-controls">
          <UiSelect v-model="serverFilter" :options="serverFilterOptions" label="Servidor" />
          <UiSelect v-model="sortMode" :options="sortOptions" label="Orden" />
          <UiSelect v-model="pageSize" :options="pageSizeOptions" label="Por página" />
          <div class="accounts-view-toggle" role="group" aria-label="Modo de vista">
            <UiButton variant="ghost" :class="{ 'is-active': viewMode === 'rows' }" @click="viewMode = 'rows'">
              <RowsIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </UiButton>
            <UiButton variant="ghost" :class="{ 'is-active': viewMode === 'grid' }" @click="viewMode = 'grid'">
              <GridIcon :size="15" :stroke-width="2" aria-hidden="true" />
            </UiButton>
          </div>
        </div>

        <div v-if="pageItems.length > 0" :class="viewMode === 'grid' ? 'accounts-grid' : 'accounts-list'" role="listbox" aria-label="Cuentas guardadas">
          <UiMotion
            v-for="(entry, index) in pageItems"
            :key="entry.id"
            :index="Math.min(index, 7)"
          >
            <div
              role="option"
              :aria-selected="entry.id === selection?.id"
              class="accounts-row"
              :class="{ 'is-selected': entry.id === selection?.id, 'has-skin-preview': entry.type === 'authlib' && hoveredAccountId === entry.id }"
              @mouseenter="onRowEnter(entry)"
              @mouseleave="onRowLeave(entry)"
            >
              <!-- Editor en línea (nombre siempre; jugador solo en offline) -->
              <div v-if="editingId === entry.id" class="accounts-editor">
                <p class="accounts-editor-title">Editar cuenta</p>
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
                    <span v-if="entry.id === selection?.id" class="accounts-avatar-live" />
                  </span>
                  <span class="accounts-row-text">
                    <span class="accounts-row-title">
                      <strong>{{ entry.username }}</strong>
                      <span v-if="entry.id === selection?.id" class="accounts-used">En uso</span>
                    </span>
                    <span class="accounts-row-meta">
                      <span class="accounts-badge">{{ accountServerLabel(entry) }}</span>
                      <template v-if="entry.type === 'authlib'">
                        <span
                          class="accounts-dot"
                          :class="{ 'is-ok': entry.sessionValid }"
                          :title="entry.sessionValid ? 'Sesión válida' : 'Sesión por renovar'"
                        />
                        <span class="accounts-meta-text">{{ accountSessionLabel(entry) }}</span>
                      </template>
                    </span>
                    <span v-if="privateContactOf(entry) !== ''" class="accounts-contact">
                      {{ revealedContacts.has(entry.id) ? privateContactOf(entry) : maskContact(privateContactOf(entry)) }}
                    </span>
                  </span>
                </button>
                <span class="accounts-side">
                  <button
                    type="button"
                    class="accounts-flag"
                    :class="{ 'is-active': entry.custom?.pinned === '1' }"
                    :aria-label="entry.custom?.pinned === '1' ? 'Desfijar cuenta' : 'Fijar cuenta'"
                    :title="entry.custom?.pinned === '1' ? 'Fijada' : 'Fijar'"
                    @click="togglePin(entry)"
                  >
                    <PinIcon :size="15" :stroke-width="2" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    class="accounts-flag"
                    :class="{ 'is-active': entry.custom?.favorite === '1' }"
                    :aria-label="entry.custom?.favorite === '1' ? 'Quitar de favoritos' : 'Marcar como favorita'"
                    :title="entry.custom?.favorite === '1' ? 'Favorita' : 'Favorita'"
                    @click="toggleFavorite(entry)"
                  >
                    <StarIcon :size="15" :stroke-width="2" aria-hidden="true" />
                  </button>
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
                    v-if="entry.type === 'authlib' && accountServerLabel(entry) === 'StepLauncher'"
                    variant="ghost"
                    :aria-label="`Abrir el panel de ${entry.username}`"
                    :title="`Panel de ${entry.username}`"
                    @click="openDashboard(entry)"
                  >
                    Panel
                  </UiButton>
                  <UiButton
                    v-if="entry.type !== 'authlib'"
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
              <!-- Vista previa 3D al pasar el ratón por cuentas en línea -->
              <div
                v-if="isOnlineAccount(entry) && editingId !== entry.id && hoveredAccountId === entry.id"
                class="accounts-skin-preview"
                aria-hidden="true"
              >
                <canvas
                  :ref="setSkinCanvas"
                  class="accounts-skin-canvas"
                  width="128"
                  height="180"
                />
                <span v-if="previewLoading || previewSkinUrl === ''" class="accounts-skin-empty">
                  {{ previewLoading ? 'Cargando…' : 'Sin skin' }}
                </span>
              </div>
            </div>
          </UiMotion>
        </div>
        <div v-if="accounts.length === 0" class="accounts-feedback" role="status">
          <span class="accounts-feedback-icon-wrap">
            <UserIcon :size="24" :stroke-width="1.8" aria-hidden="true" />
          </span>
          <p class="accounts-feedback-title">Aún no hay cuentas</p>
          <p class="accounts-hint">Crea una cuenta sin conexión o entra con tu cuenta de StepLauncher para jugar con nombre.</p>
          <UiButton variant="primary" @click="openAdd('offline')">Añadir cuenta</UiButton>
        </div>
        <template v-else>
          <div v-if="pageItems.length === 0" class="accounts-feedback" role="status">
            <span class="accounts-feedback-icon-wrap">
              <SearchIcon :size="22" :stroke-width="1.8" aria-hidden="true" />
            </span>
            <p class="accounts-feedback-title">Sin resultados</p>
            <p class="accounts-hint">Ninguna cuenta coincide con «{{ query }}».</p>
          </div>
          <div v-if="pageCount > 1" class="accounts-pagination">
            <UiButton variant="ghost" :disabled="currentPage === 1" @click="currentPage > 1 ? currentPage-- : 0">Anterior</UiButton>
            <span class="accounts-page-indicator">{{ currentPage }} / {{ pageCount }}</span>
            <UiButton variant="ghost" :disabled="currentPage >= pageCount" @click="currentPage < pageCount ? currentPage++ : 0">Siguiente</UiButton>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import PlusIcon from '@animated-color-icons/lucide-vue/Plus.vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import SearchIcon from '@animated-color-icons/lucide-vue/Search.vue'
import AlertIcon from '@animated-color-icons/lucide-vue/TriangleAlert.vue'
import UserIcon from '@animated-color-icons/lucide-vue/User.vue'
import UsersIcon from '@animated-color-icons/lucide-vue/Users.vue'
import ShieldIcon from '@animated-color-icons/lucide-vue/Shield.vue'
import ServerIcon from '@animated-color-icons/lucide-vue/Server.vue'
import RenewIcon from '@animated-color-icons/lucide-vue/RotateCcw.vue'
import TrashIcon from '@animated-color-icons/lucide-vue/Trash2.vue'
import EditIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import EyeIcon from '@animated-color-icons/lucide-vue/Eye.vue'
import EyeOffIcon from '@animated-color-icons/lucide-vue/EyeOff.vue'
import GridIcon from '@animated-color-icons/lucide-vue/Grid.vue'
import PinIcon from '@animated-color-icons/lucide-vue/Pin.vue'
import RowsIcon from '@animated-color-icons/lucide-vue/Rows.vue'
import StarIcon from '@animated-color-icons/lucide-vue/Star.vue'
import { UiButton, UiMotion, UiSelect, UiTextInput } from '@/Common/Components/Ui/Index'
import AccountForm from './Components/AccountForm/AccountForm.vue'
import AccountDashboard from './Components/AccountDashboard/AccountDashboard.vue'
import { useAccountsPanel } from './AccountsPanel'

// Cableado mínimo: cierre hacia el menú y estado del panel.
const emit = defineEmits<{
  (event: 'close'): void
}>()
const {
  accounts,
  selection,
  view,
  dashboardAccount,
  formKind,
  query,
  loading,
  loadError,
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
  toggleFavorite,
  togglePin,
  viewMode,
  pageSize,
  currentPage,
  serverFilter,
  sortMode,
  pageItems,
  pageCount,

  serverFilterOptions,
  sortOptions,
  pageSizeOptions,
  startEdit,
  cancelEdit,
  saveEdit,
  openAdd,
  openDashboard,
  backToList,
  backFromDashboard,
  requestBack,
  setSkinCanvas,
  hoveredAccountId,
  previewSkinUrl,
  previewLoading,
  onRowEnter,
  onRowLeave,
  isOnlineAccount,
  accountServerLabel,
  accountSessionLabel,
  maskContact,
  privateContactOf,
} = useAccountsPanel(() => emit('close'))
</script>
<style src="./Styles/AccountsPanel.scss" scoped lang="scss"></style>
