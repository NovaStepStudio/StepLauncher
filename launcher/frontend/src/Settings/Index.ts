// Barrel del dominio Settings.
// Reexporta el modal, sus tipos y el puente con el backend.
export { default as SettingsModal } from './SettingsModal.vue'
export type { SettingField, SettingSection, SettingSectionId } from './Types'
export { loadBackendSettings } from './SettingsBackend'
