<template>
  <div class="account-form">
    <p class="account-form-title">Datos de la cuenta</p>
    <!-- Offline: solo pide el nombre -->
    <template v-if="kind === 'offline'">
      <p class="account-form-text">Juega sin cuenta, con un nombre de invitado.</p>
      <UiTextInput
        :model-value="offlineName"
        label="Nombre de jugador"
        placeholder="p. ej. Steve_01"
        :disabled="busy"
        @update:model-value="offlineName = $event"
      />
      <p v-if="formError !== ''" class="account-form-error" role="alert">{{ formError }}</p>
      <div class="account-form-actions">
        <UiButton variant="ghost" :disabled="busy" @click="$emit('cancel')">Volver</UiButton>
        <UiButton variant="primary" :disabled="busy" @click="submitOffline">
          {{ busy ? 'Creando…' : 'Crear cuenta' }}
        </UiButton>
      </div>
    </template>

    <!-- Yggdrasil (StepLauncher o externo): entrar con la cuenta del servidor -->
    <template v-else>
      <p class="account-form-text">
        <template v-if="kind === 'steplauncher'">
          Entra con tu cuenta de StepLauncher (el mismo email o usuario de la web).
        </template>
        <template v-else>
          Entra con tu cuenta de ese servidor (su usuario y su contraseña).
        </template>
      </p>

      <div v-if="kind === 'custom'" class="account-form-field">
        <UiTextInput
          :model-value="serverUrl"
          label="Dirección del servidor"
          placeholder="https://auth.ejemplo.com/"
          :disabled="busy"
          @update:model-value="serverUrl = $event"
        />
      </div>
      <div v-else class="account-form-server" role="status">
        <ServerIcon :size="15" :stroke-width="2" aria-hidden="true" />
        Servidor oficial de StepLauncher
      </div>

      <UiTextInput
        :model-value="identity"
        label="Email o usuario"
        placeholder="tu@correo.com"
        :disabled="busy"
        @update:model-value="identity = $event"
      />
      <UiTextInput
        :model-value="password"
        label="Contraseña"
        placeholder="••••••••"
        secret
        :disabled="busy"
        @update:model-value="password = $event"
      />

      <p v-if="formError !== ''" class="account-form-error" role="alert">{{ formError }}</p>
      <div v-if="waitingLogin" class="account-form-waiting" role="status">
        <span class="account-form-spinner" aria-hidden="true" />
        Conectando con el servidor…
      </div>
      <div class="account-form-actions">
        <UiButton v-if="waitingLogin" variant="ghost" @click="cancelLogin">Cancelar</UiButton>
        <UiButton v-else variant="ghost" :disabled="busy" @click="$emit('cancel')">Volver</UiButton>
        <UiButton variant="primary" :disabled="busy" @click="submitLogin()">
          {{ waitingLogin ? 'Conectando…' : 'Iniciar sesión' }}
        </UiButton>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import ServerIcon from '@animated-color-icons/lucide-vue/Server.vue'
import { UiButton, UiTextInput } from '@/Common/Components/Ui/Index'
import { useAccountForm, type AccountFormProps } from './AccountForm'
import type { AccountKind } from '../../Types'

// Cableado mínimo: alta elegida y avisos hacia el panel.
const props = withDefaults(defineProps<AccountFormProps & { kind: AccountKind }>(), {
  kind: 'offline',
})
const emit = defineEmits<{
  (event: 'done'): void
  (event: 'cancel'): void
}>()
const {
  offlineName,
  identity,
  password,
  serverUrl,
  formError,
  busy,
  waitingLogin,
  submitOffline,
  submitLogin,
  cancelLogin,
} = useAccountForm(props, () => emit('done'))
</script>
<style src="./Styles/AccountForm.scss" scoped lang="scss"></style>