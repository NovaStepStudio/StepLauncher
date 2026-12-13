// Barrel del dominio Accounts (panel completo de cuentas, no widget).
// Reexporta la vista, la lógica, la tienda y los tipos del dominio.
// OJO: el formulario de alta (AccountForm) NO sale por aquí a propósito. El
// menú lo carga bajo demanda (defineAsyncComponent) y reexportarlo desde el
// barrel lo metería en el chunk inicial y anularía ese reparto. Quien lo
// necesite lo importa directo desde su carpeta de componente.
export { default as AccountsPanel } from './AccountsPanel.vue'
export { useAccountsPanel } from './AccountsPanel'
export { useAccountStore } from './Store'
export { startOfflineAccountGuard } from './OfflineGuard'
export type { AccountKind, AccountsView, PlayerAccount } from './Types'
export {
  accountServerLabel,
  accountSessionLabel,
  accountTypeLabel,
  formatAccountDate,
  isPrivateContact,
  maskContact,
  privateContactOf,
  STEPLAUNCHER_YGGDRASIL_URL,
} from './Types'