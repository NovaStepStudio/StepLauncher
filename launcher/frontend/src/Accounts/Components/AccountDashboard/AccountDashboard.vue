<template>
  <div class="account-dashboard">
    <div class="account-dashboard-layout">
      <!-- Menú lateral de secciones -->
      <nav class="account-dashboard-sidebar" aria-label="Secciones del panel">
        <div class="account-dashboard-sidebar-head">
          <p class="account-dashboard-sidebar-kicker">Mi cuenta</p>
          <p class="account-dashboard-sidebar-title">{{ account.username }}</p>
        </div>
        <div class="account-dashboard-sidebar-nav">
          <button
            v-for="item in sections"
            :key="item.id"
            type="button"
            class="account-dashboard-sidebar-btn"
            :class="{ 'is-active': section === item.id }"
            :aria-current="section === item.id ? 'page' : undefined"
            @click="section = item.id"
          >
            <component
              :is="item.Icon"
              class="account-dashboard-sidebar-icon"
              :size="16"
              :stroke-width="2"
              aria-hidden="true"
            />
            <span>{{ item.label }}</span>
          </button>
        </div>
        <div class="account-dashboard-sidebar-foot">
          <UiButton variant="ghost" @click="emit('close')">
            <BackIcon :size="16" :stroke-width="2" aria-hidden="true" />
            Volver a cuentas
          </UiButton>
        </div>
      </nav>

      <div class="account-dashboard-scroll">
        <div class="account-dashboard-page">
          <div v-if="loading" class="account-dashboard-feedback" role="status" aria-label="Cargando cuenta">
            <span class="account-dashboard-skel account-dashboard-skel-avatar" aria-hidden="true" />
            <span class="account-dashboard-skel account-dashboard-skel-line" aria-hidden="true" />
            <span class="account-dashboard-skel account-dashboard-skel-line is-short" aria-hidden="true" />
          </div>
          <div v-else-if="error !== ''" class="account-dashboard-feedback" role="alert">
            <p class="account-dashboard-text">{{ error }}</p>
            <UiButton variant="ghost" @click="load()">Reintentar</UiButton>
          </div>
          <template v-else>
            <!-- Cabecera de la cuenta -->
            <header class="account-dashboard-head">
              <span class="account-dashboard-avatar-wrap" aria-hidden="true">
                <img
                  v-if="avatarUrl !== ''"
                  class="account-dashboard-avatar"
                  :src="avatarUrl"
                  :alt="account.username"
                />
                <span v-else class="account-dashboard-avatar-fallback">{{ initial }}</span>
              </span>
              <div class="account-dashboard-head-text">
                <p class="account-dashboard-overline">Cuenta oficial</p>
                <template v-if="editingName">
                  <div class="account-dashboard-name-edit">
                    <UiTextInput
                      :model-value="newUsername"
                      label="Jugador"
                      :disabled="busy"
                      class="account-dashboard-name-input"
                      @update:model-value="newUsername = $event"
                      @keydown.enter="submitRename"
                      @keydown.escape="cancelRename"
                    />
                    <UiButton
                      variant="icon"
                      aria-label="Guardar nombre"
                      :disabled="busy"
                      @click="submitRename()"
                    >
                      <CheckIcon :size="16" :stroke-width="2" aria-hidden="true" />
                    </UiButton>
                    <UiButton
                      variant="icon"
                      aria-label="Cancelar edición"
                      :disabled="busy"
                      @click="cancelRename()"
                    >
                      <XIcon :size="16" :stroke-width="2" aria-hidden="true" />
                    </UiButton>
                  </div>
                </template>
                <template v-else>
                  <h3 class="account-dashboard-name">
                    {{ settings?.username || account.username }}
                    <button
                      type="button"
                      class="account-dashboard-rename"
                      aria-label="Editar nombre de jugador"
                      :title="busy ? 'Ocupado' : 'Editar nombre de jugador'"
                      :disabled="busy"
                      @click="beginRename()"
                    >
                      <PencilIcon :size="14" :stroke-width="2" aria-hidden="true" />
                    </button>
                  </h3>
                </template>
                <p v-if="usernameError !== ''" class="account-dashboard-error" role="alert">{{ usernameError }}</p>
                <p class="account-dashboard-sub">{{ accountServerLabel(account) }}</p>
              </div>
              <span class="account-dashboard-status" :class="settings?.online ? 'is-online' : 'is-offline'">
                <span class="account-dashboard-status-dot" aria-hidden="true" />
                {{ statusLabel }}
              </span>
            </header>

            <!-- General -->
            <template v-if="section === 'general'">
              <section class="account-dashboard-card">
                <header class="account-dashboard-card-head">
                  <h4 class="account-dashboard-card-title">Perfil</h4>
                  <p class="account-dashboard-card-desc">Los datos con los que te ve el resto de jugadores.</p>
                </header>
                <div class="account-dashboard-rows">
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Jugador</span>
                    <strong class="account-dashboard-value">{{ settings?.username || account.username }}</strong>
                  </div>
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Estado</span>
                    <span
                      class="account-dashboard-status-inline"
                      :class="settings?.online ? 'is-online' : 'is-offline'"
                    >
                      <span class="account-dashboard-status-dot" aria-hidden="true" />
                      {{ statusLabel }}
                    </span>
                  </div>
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Perfil público</span>
                    <strong class="account-dashboard-value">{{ settings?.publicProfile ? 'Sí' : 'No' }}</strong>
                  </div>
                  <div v-if="lastActivity !== ''" class="account-dashboard-row">
                    <span class="account-dashboard-label">Última actividad</span>
                    <strong class="account-dashboard-value">{{ lastActivity }}</strong>
                  </div>
                  <div v-if="createdAt !== ''" class="account-dashboard-row">
                    <span class="account-dashboard-label">Cuenta creada</span>
                    <strong class="account-dashboard-value">{{ createdAt }}</strong>
                  </div>
                </div>
              </section>
            </template>

            <!-- Configuración -->
            <template v-if="section === 'config'">
              <section class="account-dashboard-card">
                <header class="account-dashboard-card-head">
                  <h4 class="account-dashboard-card-title">Perfil público</h4>
                  <p class="account-dashboard-card-desc">
                    Si es público, otros jugadores te verán en línea en la lista de amigos.
                  </p>
                </header>
                <div class="account-dashboard-row account-dashboard-switch-row">
                  <span class="account-dashboard-label">Aparecer en línea</span>
                  <UiSwitch
                    :model-value="settings?.publicProfile ?? false"
                    :disabled="busy"
                    @update:model-value="setPublicProfile"
                  />
                </div>
              </section>

              <section class="account-dashboard-card">
                <header class="account-dashboard-card-head">
                  <h4 class="account-dashboard-card-title">Sesión</h4>
                  <p class="account-dashboard-card-desc">
                    Renueva el acceso si el servicio deja de reconocer la cuenta.
                  </p>
                </header>
                <div class="account-dashboard-actions">
                  <UiButton variant="ghost" :disabled="busy" @click="renew()">
                    {{ busy ? 'Renovando…' : 'Renovar sesión' }}
                  </UiButton>
                </div>
              </section>

              <section class="account-dashboard-card is-danger">
                <header class="account-dashboard-card-head">
                  <h4 class="account-dashboard-card-title">Zona de peligro</h4>
                  <p class="account-dashboard-card-desc">
                    Borra la cuenta del servicio y del launcher. No se puede deshacer.
                  </p>
                </header>
                <div class="account-dashboard-actions">
                  <UiButton variant="ghost" :disabled="busy" @click="remove()">
                    {{ armedDelete ? 'Pulsa de nuevo para confirmar' : 'Borrar cuenta' }}
                  </UiButton>
                </div>
              </section>
            </template>

            <!-- Cosméticos -->
            <template v-if="section === 'cosmetics'">
              <header class="account-dashboard-cosmetics-head">
                <h3>Personalización</h3>
                <p>Configura tu skin, capa y modelo de brazos. Todo se guarda en tu cuenta oficial.</p>
              </header>

              <section class="account-dashboard-card account-dashboard-card-status">
                <header class="account-dashboard-card-head">
                  <h4 class="account-dashboard-card-title">Estado del cosmético</h4>
                  <p class="account-dashboard-card-desc">Resumen de tu personalización actual.</p>
                </header>
                <div class="account-dashboard-rows">
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Skin</span>
                    <strong class="account-dashboard-value">{{ skinUrl !== '' ? 'Equipado' : 'No equipado' }}</strong>
                  </div>
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Capa</span>
                    <strong class="account-dashboard-value">{{ capeUrl !== '' ? 'Equipado' : 'No equipado' }}</strong>
                  </div>
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Modelo de brazos</span>
                    <strong class="account-dashboard-value">{{ skinModel === 'slim' ? 'Slim (Alex)' : 'Clásico (Steve)' }}</strong>
                  </div>
                  <div class="account-dashboard-row">
                    <span class="account-dashboard-label">Estado</span>
                    <span class="account-dashboard-status-inline" :class="skinUrl !== '' ? 'is-online' : 'is-offline'">
                      <span class="account-dashboard-status-dot" aria-hidden="true" />
                      {{ skinUrl !== '' ? 'Personalizado' : 'Por defecto' }}
                    </span>
                  </div>
                </div>
              </section>
              <div class="account-dashboard-cosmetics">
                <section class="account-dashboard-card">
                  <header class="account-dashboard-card-head">
                    <h4 class="account-dashboard-card-title">Skin</h4>
                    <p class="account-dashboard-card-desc">Tu aspecto en el juego. Sube una imagen PNG de 64×64 o 128×128.</p>
                  </header>
                  <div class="account-dashboard-skin-preview-large">
                    <div class="account-dashboard-skin-frame">
                      <canvas
                        v-show="skinUrl !== ''"
                        :ref="setSkinCanvas"
                        class="account-dashboard-skin-canvas"
                        width="260"
                        height="380"
                      />
                      <div v-if="skinUrl === ''" class="account-dashboard-skin-empty">
                        <span class="account-dashboard-skin-empty-icon">🎨</span>
                        <p>{{ cosmeticsLoading ? 'Cargando…' : 'No hay skin equipada.' }}</p>
                      </div>
                    </div>
                  </div>
                  <div class="account-dashboard-model">
                    <span class="account-dashboard-label">Modelo de brazos</span>
                    <div class="account-dashboard-model-row">
                      <div class="account-dashboard-model-tabs" role="tablist" aria-label="Modelo de skin">
                        <button
                          type="button"
                          role="tab"
                          :aria-selected="skinModel === 'classic'"
                          class="account-dashboard-model-tab"
                          :class="{ 'is-active': skinModel === 'classic' }"
                          @click="skinModel = 'classic'"
                        >
                          Steve
                        </button>
                        <button
                          type="button"
                          role="tab"
                          :aria-selected="skinModel === 'slim'"
                          class="account-dashboard-model-tab"
                          :class="{ 'is-active': skinModel === 'slim' }"
                          @click="skinModel = 'slim'"
                        >
                          Alex
                        </button>
                      </div>
                      <div class="account-dashboard-actions">
                        <UiButton variant="primary" @click="syncSkinViewer()">Aplicar modelo</UiButton>
                      </div>
                    </div>
                    <p class="account-dashboard-hint">
                      Modelo sincronizado con la nube: <strong>{{ skinModel === 'slim' ? 'Slim (Alex)' : 'Clásico (Steve)' }}</strong>.
                      <span v-if="skinUrl !== ''"> Detectado en tu skin actual.</span>
                      <span v-else> Por defecto: Clásico.</span>
                      Se aplica al subir una nueva skin.
                    </p>
                  </div>
                  <input
                    :ref="setSkinFile"
                    type="file"
                    accept="image/png"
                    class="account-dashboard-file"
                    @change="onSkinChange"
                  />
                  <div class="account-dashboard-actions">
                    <UiButton variant="primary" @click="pickSkin()">
                      {{ skinUrl !== '' ? 'Cambiar skin' : 'Subir skin' }}
                    </UiButton>
                  </div>
                </section>

                <section class="account-dashboard-card">
                  <header class="account-dashboard-card-head">
                    <h4 class="account-dashboard-card-title">Capa</h4>
                    <p class="account-dashboard-card-desc">Se muestra en la espalda del jugador en servidores que la soportan.</p>
                  </header>
                  <div class="account-dashboard-cape-preview-area">
                    <div class="account-dashboard-cape-visual">
                      <div class="account-dashboard-cape-thumb" aria-hidden="true">
                        <span v-if="capeUrl !== ''" class="account-dashboard-cape-equipped">✓ Capa activa</span>
                        <span v-else class="account-dashboard-cape-empty">Sin capa</span>
                      </div>
                    </div>
                    <div class="account-dashboard-cape-info">
                      <p class="account-dashboard-card-desc">
                        <strong v-if="capeUrl !== ''">Capa equipada.</strong>
                        <span v-else>Sube una capa PNG para personalizar tu aspecto.</span>
                      </p>
                      <input
                        :ref="setCapeFile"
                        type="file"
                        accept="image/png"
                        class="account-dashboard-file"
                        @change="onCapeChange"
                      />
                      <div class="account-dashboard-actions">
                        <UiButton variant="primary" @click="pickCape()">
                          {{ capeUrl !== '' ? 'Cambiar capa' : 'Subir capa' }}
                        </UiButton>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
              <p v-if="cosmeticsError !== ''" class="account-dashboard-error" role="alert">{{ cosmeticsError }}</p>
              <p class="account-dashboard-text">
                La subida de nuevas skins o capas también se puede hacer desde la web.
              </p>
            </template>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BackIcon from '@animated-color-icons/lucide-vue/ChevronLeft.vue'
import PencilIcon from '@animated-color-icons/lucide-vue/Pencil.vue'
import CheckIcon from '@animated-color-icons/lucide-vue/Check.vue'
import XIcon from '@animated-color-icons/lucide-vue/X.vue'
import { UiButton, UiSwitch, UiTextInput } from '@/Common/Components/Ui/Index'
import { accountServerLabel } from '../../Types'
import type { PlayerAccount } from '../../Types'
import { useAccountDashboard, type AccountDashboardProps } from './AccountDashboard'

// Cableado mínimo: props de la cuenta abierta y cierre hacia el panel.
const props = defineProps<AccountDashboardProps & { account: PlayerAccount }>()

const emit = defineEmits<{
  (event: 'close'): void
}>()

const {
  account,
  settings,
  loading,
  error,
  busy,
  armedDelete,
  section,
  sections,
  avatarUrl,
  initial,
  statusLabel,
  lastActivity,
  createdAt,
  skinUrl,
  skinModel,
  capeUrl,
  cosmeticsLoading,
  cosmeticsError,
  newUsername,
  usernameError,
  editingName,
  beginRename,
  cancelRename,
  submitRename,
  setSkinCanvas,
  setSkinFile,
  setCapeFile,
  pickSkin,
  pickCape,
  onSkinChange,
  onCapeChange,
  load,
  syncSkinViewer,
  setPublicProfile,
  renew,
  remove,
} = useAccountDashboard(props, () => emit('close'))
</script>
<style src="./Styles/AccountDashboard.scss" scoped lang="scss"></style>