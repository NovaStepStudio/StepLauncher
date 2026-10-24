<template>
  <button type="button" class="user-card al-icon-wrapper" aria-label="Abrir cuentas" @click="$emit('open')">
    <span class="user-avatar" aria-hidden="true">
      <img
        v-if="avatarUrl !== ''"
        class="user-avatar-image"
        :src="avatarUrl"
        :alt="displayName"
      />
      <component v-else :is="UserIcon" class="user-icon" :size="18" :stroke-width="1.8" />
    </span>
    <span class="user-text">
      <strong>{{ displayName }}</strong>
      <small>{{ status }}</small>
    </span>
  </button>
</template>

<script setup lang="ts">
import { useUserCard } from './UserCard'

// Cableado mínimo: datos de la cuenta para la plantilla + aviso de apertura.
defineEmits<{
  (event: 'open'): void
}>()
const { displayName, status, avatarUrl, UserIcon } = useUserCard()
</script>
<style src="./Styles/UserCard.scss" scoped lang="scss"></style>
