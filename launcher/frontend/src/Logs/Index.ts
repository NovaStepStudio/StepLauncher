// Barrel del dominio Logs (panel maestro de registros: juego y launcher).
// Reexporta la lógica, la tienda, los formatos y los tipos.
//
// La vista NO se reexporta: el menú la carga con defineAsyncComponent (para
// que el panel salga en su propio chunk) y reexportarla aquí la metía en el
// chunk inicial (Vite avisa con INEFFECTIVE_DYNAMIC_IMPORT).
export { useLogsPanel } from './LogsPanel'
export { formatLogDate, formatLogSize } from './Format'
export {
  logsVisible,
  logsTarget,
  logsTab,
  logsAutoScroll,
  logsShowLauncherLines,
  openLogsPanel,
  closeLogsPanel,
} from './Store'
export type { GameLogLevel, LiveGame, LogLine, LogsState, LogsTab, SavedLog } from './Types'
