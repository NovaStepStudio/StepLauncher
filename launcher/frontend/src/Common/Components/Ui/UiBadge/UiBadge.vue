<template>
  <span class="ui-badge" :data-kind="kind" :data-compact="compact ? 'yes' : undefined" :data-placement="placement" :title="description">
    <component :is="Icon" v-if="Icon !== null" class="ui-badge-icon" :size="11" :stroke-width="2" aria-hidden="true" />
    <span v-if="showText" class="ui-badge-text">{{ text }}</span>
    <span v-else class="ui-badge-alt">{{ description }}</span>
  </span>
</template>

<script setup lang="ts">
import { useUiBadge, type UiBadgeProps } from './UiBadge'

// Cableado mínimo: props para la plantilla.
const props = withDefaults(defineProps<UiBadgeProps>(), {
  label: '',
  compact: false,
  placement: 'corner',
})
const { text, showText, Icon, description } = useUiBadge(props)
</script>
<style src="./Styles/UiBadge.scss" scoped lang="scss"></style>