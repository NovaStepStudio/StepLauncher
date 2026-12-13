// Barrel de la librería Ui.
// Reexporta los componentes y sus tipos para importaciones cortas.
export { default as UiButton } from './UiButton/UiButton.vue'
export type { UiButtonProps, UiButtonVariant } from './UiButton/UiButton'
export { default as UiTextInput } from './UiTextInput/UiTextInput.vue'
export type { UiTextInputProps } from './UiTextInput/UiTextInput'
export { default as UiSlider } from './UiSlider/UiSlider.vue'
export type { UiSliderProps } from './UiSlider/UiSlider'
export { default as UiSelect } from './UiSelect/UiSelect.vue'
export type { UiSelectProps, UiSelectOption } from './UiSelect/UiSelect'
export { default as UiSwitch } from './UiSwitch/UiSwitch.vue'
export type { UiSwitchProps } from './UiSwitch/UiSwitch'
export { default as UiBadge } from './UiBadge/UiBadge.vue'
export type { UiBadgeKind, UiBadgeProps } from './UiBadge/UiBadge'
export { badgeDescription } from './UiBadge/UiBadge'
export { default as UiColorInput } from './UiColorInput/UiColorInput.vue'
export type { UiColorInputProps } from './UiColorInput/UiColorInput'
export { default as UiMenuOrder } from './UiMenuOrder/UiMenuOrder.vue'
export type { MenuRow } from './UiMenuOrder/UiMenuOrder'
export { default as UiMotion } from './UiMotion/UiMotion.vue'
export type { UiMotionProps } from './UiMotion/UiMotion'
export { default as UiNotifications } from './UiNotifications/UiNotifications.vue'
export type {
  NotifyOptions,
  UiNotification,
  UiNotificationType,
} from './UiNotifications/UiNotifications'
export { clearNotifications, dismissNotification, notify } from './UiNotifications/UiNotifications'
export { default as UiConfirm } from './UiConfirm/UiConfirm.vue'
export type { ConfirmOptions } from './UiConfirm/UiConfirm'
export { confirmAction } from './UiConfirm/UiConfirm'
