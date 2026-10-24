// Barrel del dominio Crash (diálogo de cierres inesperados).
// Reexporta la vista, los tipos y la tienda compartida del dominio.
export { default as CrashDialog } from './CrashDialog.vue'
export {
  closeCrashDialog,
  crashHistory,
  crashVisible,
  currentCrash,
  historyLoading,
  loadCrashHistory,
  openCrashFromEvent,
  openCrashReport,
  openHistoryCrash,
  selectCrash,
} from './Store'
export { categoryLabel, formatCrashDate, reasonLabel } from './Types'
export type { CrashReport } from './Types'
