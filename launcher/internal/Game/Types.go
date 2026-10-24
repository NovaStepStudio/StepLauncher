package game

import (
	"os/exec"
	"sync"
	"time"

	gamelog "StepLauncher/internal/Game/Gamelog"
	"StepLauncher/internal/Game/History"
)

type GameStatus string

const (
	GameStarting GameStatus = "starting"
	GameRunning  GameStatus = "running"
	GameExited   GameStatus = "exited"
	GameCrashed  GameStatus = "crashed"
	GameStopped  GameStatus = "stopped"
)

type GameInstance struct {
	mu              sync.RWMutex
	ID              string
	PID             int
	Version         string
	InstanceID      string
	InstanceName    string
	PlayerName      string
	StartTime       time.Time
	Status          GameStatus
	ExitCode        int
	LogPath         string
	CrashLog        string
	CrashLogContent string
	GameOutput      string
	CrashReason     string
	CrashCategory   string
	// CrashAnalysis es la explicación de qué pasó de verdad (la calcula
	// el motor leyendo el reporte de crash). Sin ella el panel solo puede
	// decir "error genérico".
	CrashAnalysis   *history.CrashAnalysis
	PreInfo         *gamelog.PreLaunchInfo
	LauncherLogPath string
	cmd             *exec.Cmd
	done            chan struct{}
	eventBuf        []GameEvent
	eventBufMu      sync.RWMutex
}

type GameSnapshot struct {
	ID              string
	PID             int
	Version         string
	InstanceID      string
	InstanceName    string
	PlayerName      string
	StartTime       time.Time
	Status          GameStatus
	ExitCode        int
	LogPath         string
	CrashLog        string
	CrashLogContent string
	GameOutput      string
	CrashReason     string
	CrashCategory   string
	CrashAnalysis   *history.CrashAnalysis
	PreInfo         *gamelog.PreLaunchInfo
	LauncherLogPath string
}

func (g *GameInstance) Snapshot() GameSnapshot {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return GameSnapshot{
		ID:              g.ID,
		PID:             g.PID,
		Version:         g.Version,
		InstanceID:      g.InstanceID,
		InstanceName:    g.InstanceName,
		PlayerName:      g.PlayerName,
		StartTime:       g.StartTime,
		Status:          g.Status,
		ExitCode:        g.ExitCode,
		LogPath:         g.LogPath,
		CrashLog:        g.CrashLog,
		CrashLogContent: g.CrashLogContent,
		GameOutput:      g.GameOutput,
		CrashReason:     g.CrashReason,
		CrashCategory:   g.CrashCategory,
		CrashAnalysis:   g.CrashAnalysis,
		PreInfo:         g.PreInfo,
		LauncherLogPath: g.LauncherLogPath,
	}
}

func (g *GameInstance) IsRunning() bool {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return g.Status == GameRunning || g.Status == GameStarting
}

func (g *GameInstance) GetStatus() GameStatus {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return g.Status
}

func (g *GameInstance) setStatus(s GameStatus) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.Status = s
}

func (g *GameInstance) Done() <-chan struct{} {
	return g.done
}

func (g *GameInstance) SetExitCode(code int) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.ExitCode = code
}

func (g *GameInstance) SetStatus(s GameStatus) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.Status = s
}

func (g *GameInstance) GetExitCode() int {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return g.ExitCode
}

func (g *GameInstance) AppendEvent(evt GameEvent) {
	g.eventBufMu.Lock()
	defer g.eventBufMu.Unlock()
	const maxEvents = 50
	if len(g.eventBuf) >= maxEvents {
		g.eventBuf = g.eventBuf[1:]
	}
	g.eventBuf = append(g.eventBuf, evt)
}

func (g *GameInstance) GetEventBuf() []GameEvent {
	g.eventBufMu.RLock()
	defer g.eventBufMu.RUnlock()
	buf := make([]GameEvent, len(g.eventBuf))
	copy(buf, g.eventBuf)
	return buf
}
