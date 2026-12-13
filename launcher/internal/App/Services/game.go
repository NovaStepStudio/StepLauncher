package services

import (
	"errors"

	engine "StepLauncher/internal/App/Engine"
	"StepLauncher/internal/Game"
	process "StepLauncher/internal/Game/Process"
)

// GameService gestiona ejecucion de juegos e historial.
type GameService struct {
	engine *engine.Engine
}

func NewGameService(eng *engine.Engine) *GameService {
	return &GameService{engine: eng}
}

type HistoryStatsResult struct {
	Stats []engine.VersionStats `json:"stats"`
	Total int                   `json:"total"`
}

func (s *GameService) ClearHistory() int {
	if s.engine == nil {
		return 0
	}
	return s.engine.ClearHistory()
}

func (s *GameService) DeleteHistoryEntry(id string) (bool, error) {
	if s.engine == nil {
		return false, errors.New("engine no disponible")
	}
	return s.engine.DeleteHistoryEntry(id)
}

func (s *GameService) GetCrashHistory() []engine.CrashEntry {
	if s.engine == nil {
		return []engine.CrashEntry{}
	}
	return s.engine.GetCrashHistory()
}

func (s *GameService) DeleteCrashEntry(id string) (bool, error) {
	if s.engine == nil {
		return false, errors.New("engine no disponible")
	}
	return s.engine.DeleteCrashEntry(id)
}

func (s *GameService) ClearCrashHistory() int {
	if s.engine == nil {
		return 0
	}
	return s.engine.ClearCrashHistory()
}

func (s *GameService) GetCrashLog(id string) engine.CrashLogResult {
	if s.engine == nil {
		return engine.CrashLogResult{}
	}
	return s.engine.GetCrashLog(id)
}

func (s *GameService) GetGame(id string) *engine.GameResp {
	if s.engine == nil {
		return nil
	}
	return s.engine.GetGame(id)
}

func (s *GameService) GetGameLaunchInfo(id string) string {
	if s.engine == nil {
		return ""
	}
	return s.engine.GetGameLaunchInfo(id)
}

func (s *GameService) GetHistory() []engine.HistoryEntry {
	if s.engine == nil {
		return []engine.HistoryEntry{}
	}
	return s.engine.GetHistory()
}

func (s *GameService) GetHistoryByVersion(version string) []engine.HistoryEntry {
	if s.engine == nil {
		return []engine.HistoryEntry{}
	}
	return s.engine.GetHistoryByVersion(version)
}

func (s *GameService) GetHistoryStats() HistoryStatsResult {
	if s.engine == nil {
		return HistoryStatsResult{}
	}
	stats, total := s.engine.GetHistoryStats()
	return HistoryStatsResult{Stats: stats, Total: total}
}

func (s *GameService) GetInstanceStats(name string) engine.InstanceStats {
	if s.engine == nil {
		return engine.InstanceStats{}
	}
	return s.engine.GetInstanceStats(name)
}

func (s *GameService) GetMostPlayed(limit int) []engine.HistoryEntry {
	if s.engine == nil {
		return []engine.HistoryEntry{}
	}
	return s.engine.GetMostPlayed(limit)
}

func (s *GameService) GetRecentHistory(limit int) []engine.HistoryEntry {
	if s.engine == nil {
		return []engine.HistoryEntry{}
	}
	return s.engine.GetRecentHistory(limit)
}

func (s *GameService) LaunchInstance(name string, username, uuid, accessToken, xuid, clientID string) (*engine.InstanceLaunchResult, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.LaunchInstance(name, username, uuid, accessToken, xuid, clientID)
}

func (s *GameService) LaunchMinecraft(cfg engine.LaunchConfig) (*engine.GameResp, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.LaunchMinecraft(cfg)
}

// RuntimeNeedsRestart indica que la JVM ya se creó en este proceso. Android
// solo permite una JVM por proceso (HotSpot), así que una nueva partida exige
// reiniciar la app: el frontend anota la partida pendiente y pide el reinicio.
func (s *GameService) RuntimeNeedsRestart() bool {
	return process.StepRuntimeJVMCreated()
}

// SavePendingGameLaunch anota la partida que debe arrancar sola tras reiniciar.
func (s *GameService) SavePendingGameLaunch(kind, value string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.SavePendingGameLaunch(kind, value)
}

// TakePendingGameLaunch devuelve y consume la partida pendiente (nil si no hay).
func (s *GameService) TakePendingGameLaunch() *engine.PendingGameLaunch {
	if s.engine == nil {
		return nil
	}
	return s.engine.TakePendingGameLaunch()
}

func (s *GameService) ListGames() []engine.GameResp {
	if s.engine == nil {
		return []engine.GameResp{}
	}
	return s.engine.ListGames()
}

// ListGameLogs devuelve los registros de juego guardados en disco.
func (s *GameService) ListGameLogs() []game.LogFile {
	if s.engine == nil {
		return []game.LogFile{}
	}
	return s.engine.ListGameLogs()
}

// ReadGameLog lee un registro de juego guardado.
func (s *GameService) ReadGameLog(name, instance string) string {
	if s.engine == nil {
		return ""
	}
	return s.engine.ReadGameLog(name, instance)
}

// GetLiveGameLog devuelve el log en vivo de una partida en marcha.
func (s *GameService) GetLiveGameLog(id string) []string {
	if s.engine == nil {
		return []string{}
	}
	return s.engine.GetLiveGameLog(id)
}

// ReadLiveGameLogChunk devuelve lo que el proceso del juego ha escrito en su
// registro desde la posición "offset" (la salida del juego).
func (s *GameService) ReadLiveGameLogChunk(id string, offset int64) game.LiveLogChunk {
	if s.engine == nil {
		return game.LiveLogChunk{}
	}
	return s.engine.ReadLiveGameLogChunk(id, offset)
}

// ListLauncherLogs devuelve los registros del launcher (uno por día).
func (s *GameService) ListLauncherLogs() []game.LogFile {
	if s.engine == nil {
		return []game.LogFile{}
	}
	return s.engine.ListLauncherLogs()
}

// ListStepRuntimeLogs devuelve los registros diarios del motor StepRuntime.
func (s *GameService) ListStepRuntimeLogs() []game.LogFile {
	if s.engine == nil {
		return []game.LogFile{}
	}
	return s.engine.ListStepRuntimeLogs()
}

// ReadStepRuntimeLog lee un registro diario del motor StepRuntime.
func (s *GameService) ReadStepRuntimeLog(name string) string {
	if s.engine == nil {
		return ""
	}
	return s.engine.ReadStepRuntimeLog(name)
}

// ReadLauncherLog lee un registro del launcher.
func (s *GameService) ReadLauncherLog(name string) string {
	if s.engine == nil {
		return ""
	}
	return s.engine.ReadLauncherLog(name)
}

// CurrentLauncherLog devuelve el nombre del registro que se está escribiendo.
func (s *GameService) CurrentLauncherLog() string {
	if s.engine == nil {
		return ""
	}
	return s.engine.CurrentLauncherLog()
}

// OpenLogFile abre un registro con la aplicación por defecto del sistema.
// "kind" es "launcher" (el del launcher), "game" (el de una partida
// guardada) o "live" (el de una partida en marcha).
func (s *GameService) OpenLogFile(kind, name, instance string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.OpenLogFile(kind, name, instance)
}

// OpenLogFolder abre la carpeta que contiene el registro que se está viendo
// (el del launcher, el de una partida guardada o el de una en marcha) en el
// explorador de archivos del sistema.
func (s *GameService) OpenLogFolder(kind, name, instance string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.OpenLogFolder(kind, name, instance)
}

// DeleteAllLogs borra todos los registros del launcher y de las partidas,
// menos los que están en uso (el del launcher en vivo y los de las
// partidas en marcha).
func (s *GameService) DeleteAllLogs() engine.LogCleanupResult {
	if s.engine == nil {
		return engine.LogCleanupResult{}
	}
	return s.engine.DeleteAllLogs()
}

func (s *GameService) StopAllGames() {
	if s.engine != nil {
		s.engine.StopAllGames()
	}
}

func (s *GameService) StopGame(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.StopGame(id)
}
