package game

import (
	"archive/zip"
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"

	"StepLauncher/internal/Game/Accounts/Auth"
	downloads "StepLauncher/internal/Game/Downloads"
	"StepLauncher/internal/Game/History"
	globalutils "StepLauncher/internal/System/Utils"

	deobfuscate "StepLauncher/internal/Game/Deobfuscate"
	gamelog "StepLauncher/internal/Game/Gamelog"
	launch "StepLauncher/internal/Game/Launch"
	utils "StepLauncher/internal/Game/Process"
)

type Launcher struct {
	cfg                  LaunchConfig
	ver                  *downloads.VersionJSON
	gameLog              *gamelog.GameLogManager
	gameLogBroadcast     func(gameID, version, instance, stream, line string)
	eventBroadcast       func([]byte)
	onGameExit           func(*GameInstance, int)
	gameInstance         *GameInstance
	resolvedAuthRoot     string
	prefetchedMeta       string
	resolvedInjectorPath string
	// resolvedCustomAgent es el flag -javaagent ya validado del agente
	// personalizado (vacío = no hay agente extra que añadir).
	resolvedCustomAgent string
}

func NewLauncher(cfg LaunchConfig) *Launcher {
	return &Launcher{cfg: cfg}
}

var crashPatterns = []struct {
	pattern  string
	category string
	reason   string
}{
	{"OutOfMemoryError", "oom", "out_of_memory"},
	{"# A fatal error has been detected by the Java Runtime Environment", "java_vm_crash", "jvm_fatal_error"},
	{"# Java VM: OpenJDK", "java_vm_crash", "jvm_fatal_error"},
	{"#  EXCEPTION_ACCESS_VIOLATION", "java_vm_crash", "access_violation"},
	{"#  EXCEPTION_STACK_OVERFLOW", "java_vm_crash", "stack_overflow"},
	{"# Internal Error", "java_vm_crash", "internal_error"},
	{"Exiting with error code", "game_error", "game_exit_error"},
	{"Process exited with code", "game_error", "process_exit_error"},
	{"Unhandled exception", "game_error", "unhandled_exception"},
	{"Could not create the Java Virtual Machine", "jvm_launch", "jvm_creation_failed"},
	{"Error: Could not find or load main class", "jvm_launch", "main_class_not_found"},
	{"Java heap space", "oom", "heap_oom"},
	{"Metaspace", "oom", "metaspace_oom"},
	{"GC overhead limit exceeded", "oom", "gc_overhead_limit"},
}

func (l *Launcher) adv() AdvancedConfig { return l.cfg.Adv() }

// GameLog devuelve el gestor del registro de esta partida (nil si el juego
// no llegó a arrancar). Lo usa el gestor de lanzamientos para leer el log en
// vivo de un juego en marcha.
func (l *Launcher) GameLog() *gamelog.GameLogManager {
	if l.gameLog == nil {
		return nil
	}
	return l.gameLog
}

func (l *Launcher) Launch() (*GameInstance, error) {
	adv := l.adv()

	instance := &GameInstance{
		ID:           l.cfg.GameID,
		Version:      l.cfg.Version,
		InstanceID:   l.cfg.InstanceID,
		InstanceName: l.cfg.InstanceName,
		PlayerName:   l.cfg.Username,
		StartTime:    time.Now(),
		Status:       GameStarting,
		done:         make(chan struct{}),
	}
	l.gameInstance = instance

	BroadcastStarting(l.eventBroadcast, instance)

	if err := l.initPaths(); err != nil {
		return nil, err
	}

	// JavaAgent personalizado: reemplaza al authlib-injector (no se suman:
	// dos agentes tocando las mismas clases se rompen entre sí y el juego
	// muere al arrancar). La cuenta sigue viajando en
	// --username/--uuid/--accessToken.
	useCustomAgent := adv.CustomAgentEnabled

	if adv.AuthLibConfig.Enabled && adv.AuthLibConfig.PreVerifyServer && !useCustomAgent {
		if err := l.preVerifyAuthServer(adv.AuthLibConfig); err != nil {
			if !l.hasInternet() {
				l.log("WARN: sin internet, omitiendo pre-verificación del auth server: %v", err)
			} else {
				return nil, fmt.Errorf("auth server pre-verify failed: %w", err)
			}
		} else {
			l.log("Auth server verified: %s", adv.AuthLibConfig.AuthServerURL)
		}
	}

	if adv.AuthLibConfig.Enabled && !useCustomAgent {
		if err := l.prepareAuthInjector(adv.AuthLibConfig); err != nil {
			if !l.hasInternet() {
				l.log("WARN: sin internet, continuando sin authlib-injector actualizado: %v", err)
				// Si hay un injector cacheado, se usa; si no, se continúa sin él
				// para permitir lanzamiento offline con cuentas ya autenticadas.
			} else {
				return nil, fmt.Errorf("authlib-injector: %w", err)
			}
		}
	}

	// JavaAgent personalizado (sección Avanzado): se valida antes de seguir
	// para fallar con un mensaje claro en vez de un error raro de la JVM.
	// Es el ÚNICO agente del arranque: reemplaza al authlib-injector.
	if useCustomAgent {
		flag, err := buildCustomAgentFlag(adv.CustomAgentPath, adv.CustomAgentArgs)
		if err != nil {
			return nil, fmt.Errorf("javaagent personalizado: %w", err)
		}
		l.resolvedCustomAgent = flag
		if strings.TrimSpace(adv.CustomAgentArgs) == "" {
			l.log("JavaAgent personalizado: %s (authlib-injector omitido: tu agente lo reemplaza; sin parámetros: si tu agente los pide, ponlos en Ajustes > Juego > Avanzado)", agentPathForLog(adv.CustomAgentPath))
		} else {
			l.log("JavaAgent personalizado: %s (authlib-injector omitido: tu agente lo reemplaza)", agentPathForLog(adv.CustomAgentPath))
		}
	}

	if err := l.readVersionJSON(); err != nil {
		return nil, fmt.Errorf("read version: %w", err)
	}
	adv = l.adv()

	// Los builds tardíos de Forge para 1.16.5 (36.2.34+) parchean
	// MainWindow.class con los callbacks *CallbackI que solo existen en
	// LWJGL 3.3+, pero vanilla declara LWJGL 3.2.2: el juego muere al arrancar
	// con NoClassDefFoundError. Si el client jar de Forge usa esos callbacks,
	// todas las librerías org.lwjgl 3.2.x se suben a 3.3.1 (igual que hacen
	// otros launchers); las nuevas se descargan al lanzar si faltan.
	if forgeClientNeedsNewLWJGL(l.ver.Libraries, adv.LibrariesDir) {
		if n := overrideLWJGLVersion(l.ver.Libraries, lwjglCompatOverrideVersion); n > 0 {
			l.log("LWJGL 3.2.x → %s: %d librerías org.lwjgl reescritas (compatibilidad con el client de Forge)", lwjglCompatOverrideVersion, n)
		}
	}

	// Las versiones antiguas (pre-1.17) no declaran javaVersion.component en su
	// version.json; el launcher oficial usa entonces jre-legacy (Java 8), el
	// único runtime compatible con los modloaders de esas versiones.
	component := l.ver.JavaVersion.Component
	useOfficial := adv.UseOfficialJava
	if component == "" {
		component = "jre-legacy"
		if !useOfficial && adv.JavaExec == "" {
			// Auto-conmutación: si el Java del sistema es >= 17, los modloaders
			// antiguos (Forge 1.12.2, etc.) no arrancan. Se usa el Java 8
			// oficial automáticamente, igual que hace el launcher oficial.
			if sys, err := launch.ResolveJava("", adv.RuntimeDir, false, ""); err == nil {
				if major := launch.DetectJavaMajorVersion(sys); major >= 17 {
					useOfficial = true
					l.log("Java del sistema (%s, mayor %d) incompatible con %s; usando Java 8 oficial (jre-legacy)", sys, major, l.cfg.Version)
				}
			}
		}
	}

	if useOfficial {
		if err := l.ensureOfficialJava(); err != nil {
			l.log("WARN: Java oficial no disponible (%v); usando el Java del sistema", err)
			useOfficial = false
		}
	}

	javaPath, err := launch.ResolveJava(
		component,
		adv.RuntimeDir,
		useOfficial,
		adv.JavaExec,
	)
	if err != nil {
		return nil, fmt.Errorf("resolve java: %w", err)
	}
	logName := l.cfg.LauncherName
	if l.cfg.InstanceName != "" {
		logName = l.cfg.InstanceName
	}
	gl, err := gamelog.NewGameLogManager(gamelog.GameLogConfig{
		LogDir:       l.cfg.LogDir,
		LauncherName: logName,
		Version:      l.cfg.Version,
		Limit:        adv.GameLogLines,
		KeepDays:     adv.LogKeepDays,
		MaxFiles:     adv.LogMaxFiles,
	})
	if err != nil {
		return nil, fmt.Errorf("create game log: %w", err)
	}
	l.gameLog = gl
	if l.gameLogBroadcast != nil {
		// El log en vivo se difunde con la identidad de la partida (su id,
		// la versión y la instancia): si hay dos juegos a la vez, el panel de
		// registros tiene que saber de quién es cada línea.
		broadcast := l.gameLogBroadcast
		gl.SetBroadcastFn(func(stream, line string) {
			broadcast(l.cfg.GameID, l.cfg.Version, l.cfg.InstanceName, stream, line)
		})
	}

	l.log("=== Launching Minecraft %s ===", l.cfg.Version)
	l.log("Launcher: %s v%s", l.cfg.LauncherName, l.cfg.LauncherVersion)
	l.log("Game dir: %s", adv.GameDir)
	l.log("Assets dir: %s", adv.AssetsDir)
	l.log("Libraries dir: %s", adv.LibrariesDir)
	l.log("Versions dir: %s", adv.VersionsDir)
	l.log("Java: %s (%s)", javaPath, launch.JavaVersionLabel(javaPath))

	if adv.ExecutionPlan != nil {
		l.log("Modloader: %s", adv.ExecutionPlan.MainClass)
	}

	baseVer := adv.BaseVersion
	if baseVer == "" {
		baseVer = l.cfg.Version
	}

	effectiveMain := l.ver.MainClass
	if adv.ExecutionPlan != nil && adv.ExecutionPlan.MainClass != "" {
		effectiveMain = adv.ExecutionPlan.MainClass
	}

	clientJarVer := baseVer
	if strings.Contains(effectiveMain, "bootstraplauncher") {
		clientJarVer = l.cfg.Version
		if err := ensureClientJarCopy(adv.VersionsDir, baseVer, l.cfg.Version); err != nil {
			l.log("WARN: no se pudo copiar el client jar para %s: %v", l.cfg.Version, err)
		}
	}

	nativesDir := adv.NativesDir
	if nativesDir == "" {
		nativesDir = launch.NativesDir(adv.NativesBaseDir, baseVer)
	}

	// Desofuscación del cliente (experimental): se genera una copia con
	// nombres legibles del jar de Mojang y el juego arranca con esa copia
	// en lugar del original. El original NO se borra ni se toca.
	clientJar := filepath.Join(adv.VersionsDir, clientJarVer, clientJarVer+".jar")
	if adv.DeobfuscateClient {
		remapped, err := l.ensureDeobfuscatedClient(clientJar, clientJarVer, javaPath)
		if err != nil {
			// No es fatal: se sigue con el jar original y se avisa en el log
			// (el juego arranca igual, solo que sin desofuscar).
			l.log("WARN: no se pudo desofuscar el cliente de %s: %v", clientJarVer, err)
		} else {
			clientJar = remapped
			l.log("Cliente desofuscado en uso: %s", remapped)
		}
	}

	classpath, cpEntries := launch.BuildClasspathWithClient(
		l.ver.Libraries,
		adv.LibrariesDir,
		adv.VersionsDir,
		clientJarVer,
		clientJar,
	)

	if adv.ExecutionPlan != nil && len(adv.ExecutionPlan.AdditionalClasspath) > 0 {
		sep := ";"
		if runtime.GOOS != "windows" {
			sep = ":"
		}
		for _, p := range adv.ExecutionPlan.AdditionalClasspath {
			exists := true
			if _, err := os.Stat(p); err != nil {
				exists = false
			}
			cpEntries = append(cpEntries, launch.ClasspathEntry{Path: p, Exists: exists})
			classpath += sep + p
		}
	}

	if adv.ProfileVersion != "" {
		profileLibs := l.loadProfileLibraries(adv.ProfileVersion)
		if profileLibs != nil {
			l.ver.Libraries = append(l.ver.Libraries, profileLibs...)
		}
	}

	if err := l.downloadMissingLibraries(&cpEntries, clientJarVer, clientJar); err != nil {
		l.gameLog.Close()
		return nil, fmt.Errorf("missing libraries: %w", err)
	}

	l.log("Classpath entries: %d", len(cpEntries))

	if !adv.SkipNativeExtract {
		var jvmArgs []interface{}
		if l.ver.Arguments != nil {
			jvmArgs = l.ver.Arguments.JVM
		}
		l.prepareEmit("natives", 0, 0, "", "Extrayendo archivos nativos…", false)
		extracted, err := launch.ExtractNatives(l.ver.Libraries, adv.LibrariesDir, nativesDir, jvmArgs, func(cur, total int, name string) {
			switch {
			case total == 0:
				l.prepareEmit("natives", 0, 0, "", "", true)
			case cur == 0:
				l.prepareEmit("natives", 0, total, "", "Extrayendo archivos nativos…", false)
			case cur < total:
				l.prepareEmit("natives", cur, total, name, "Extrayendo archivos nativos…", false)
			default:
				l.prepareEmit("natives", total, total, "", "", true)
			}
		})
		if err != nil {
			l.log("WARN: native extraction failed: %v", err)
		} else {
			l.log("Extracted %d native file(s) to %s", extracted, nativesDir)
		}
	}

	l.ensureGameDir()

	launcherProps := ""
	if adv.ExecutionPlan != nil {
		launcherProps = l.ensureLauncherProperties(adv.GameDir)
	}

	vars := launch.BuildVarsMap(
		launch.VarConfig{
			Username:           l.cfg.Username,
			UUID:               l.cfg.UUID,
			AccessToken:        l.cfg.AccessToken,
			XUID:               l.cfg.XUID,
			ClientID:           l.cfg.ClientID,
			GameDir:            adv.GameDir,
			AssetsDir:          adv.AssetsDir,
			LibrariesDir:       adv.LibrariesDir,
			LauncherName:       l.cfg.LauncherName,
			LauncherVersion:    l.cfg.LauncherVersion,
			DemoUser:           adv.DemoUser,
			CustomResolution:   adv.CustomResolution,
			ResWidth:           adv.ResWidth,
			ResHeight:          adv.ResHeight,
			UserType:           adv.UserType,
			LauncherProperties: launcherProps,
		},
		l.ver.ID, l.ver.Type, l.advAssetIndexID(),
		classpath, nativesDir,
	)

	jvmArgs := l.buildJVMArgs(javaPath, vars, adv)
	gameArgs := l.buildGameArgs(vars, adv)
	mainClass := effectiveMain
	if adv.ExecutionPlan != nil {
		extraJVM := make([]string, len(adv.ExecutionPlan.AdditionalJVMArgs))
		for i, a := range adv.ExecutionPlan.AdditionalJVMArgs {
			extraJVM[i] = launch.SubstituteVars(a, vars)
		}
		jvmArgs = append(extraJVM, jvmArgs...)
		for _, a := range adv.ExecutionPlan.AdditionalGameArgs {
			gameArgs = append(gameArgs, launch.SubstituteVars(a, vars))
		}
	}

	assetIndexVirtual := "unset"
	if adv.AssetIndexVirtual != nil {
		if *adv.AssetIndexVirtual {
			assetIndexVirtual = "true"
		} else {
			assetIndexVirtual = "false"
		}
	}

	preInfo := gamelog.PreLaunchInfo{
		Version:           l.cfg.Version,
		MainClass:         mainClass,
		JavaExec:          javaPath,
		MinRAM:            adv.MinRAM,
		MaxRAM:            adv.MaxRAM,
		GCPreset:          adv.GCPreset,
		GPUPreference:     adv.GPUPreference,
		HWAccelDisabled:   l.isHWAccelDisabled(),
		GameDir:           adv.GameDir,
		AssetsDir:         adv.AssetsDir,
		LibrariesDir:      adv.LibrariesDir,
		NativesDir:        nativesDir,
		AssetIndexID:      l.ver.AssetIndex.ID,
		AssetIndexVirtual: assetIndexVirtual,
		LauncherName:      l.cfg.LauncherName,
		LauncherVersion:   l.cfg.LauncherVersion,
		JVMArgs:           jvmArgs,
		GameArgs:          gameArgs,
	}
	for _, e := range cpEntries {
		preInfo.ClasspathEntries = append(preInfo.ClasspathEntries, gamelog.ClasspathEntry{
			Path: e.Path, Exists: e.Exists,
		})
	}
	renderNatives := launch.NativesSubDirs(nativesDir)
	for _, d := range renderNatives {
		preInfo.Natives = append(preInfo.Natives, gamelog.NativeEntry{Path: d})
	}
	preInfoCopy := preInfo
	instance.PreInfo = &preInfoCopy
	l.gameLog.WritePreLaunchInfo(preInfo)

	if adv.PreLaunchCommand != "" {
		l.log("Executing pre-launch command: %s", adv.PreLaunchCommand)
		if err := l.execHook(adv.PreLaunchCommand, adv.GameDir); err != nil {
			l.log("WARN: pre-launch command failed: %v", err)
		}
	}

	logPath := l.gameLog.GetLogPath()

	procEnv := make(map[string]string)
	for k, v := range launch.GPUEnvVars(adv.GPUPreference) {
		procEnv[k] = v
	}
	for k, v := range adv.EnvironmentVars {
		procEnv[k] = v
	}
	if len(procEnv) > 0 {
		l.log("Setting %d environment variable(s) for game process", len(procEnv))
	}

	cmd, mcLogFile, outWriter, err := utils.LaunchProcess(
		javaPath, mainClass, adv.GameDir, logPath,
		jvmArgs, gameArgs, procEnv,
	)
	if err != nil {
		l.log("ERROR: Launch failed: %v", err)
		l.gameLog.Close()
		return nil, err
	}

	instance.PID = cmd.Process.Pid
	instance.LogPath = logPath
	instance.cmd = cmd
	instance.Status = GameRunning

	l.log("Minecraft launched (PID: %d)", instance.PID)
	BroadcastStarted(l.eventBroadcast, instance)

	go l.waitForExit(instance, mcLogFile, outWriter)

	return instance, nil
}

func (l *Launcher) advAssetIndexID() string {
	adv := l.adv()
	if adv.AssetIndexID != "" {
		return adv.AssetIndexID
	}
	if l.ver != nil && l.ver.AssetIndex.ID != "" {
		return l.ver.AssetIndex.ID
	}
	return "index"
}

func (l *Launcher) buildJVMArgs(javaPath string, vars map[string]string, adv AdvancedConfig) []string {
	var args []string

	if l.ver.Arguments != nil {
		args = append(args, launch.BuildJVMArgs(l.ver.Arguments.JVM, vars)...)
	}

	hasLibPath := false
	for _, a := range args {
		if strings.HasPrefix(a, "-Djava.library.path") {
			hasLibPath = true
			break
		}
	}
	if !hasLibPath {
		args = append(args, "-Djava.library.path="+vars["natives_directory"])
	}

	maxMem := adv.MaxRAM
	minMem := launch.MinRAM
	if maxMem > 0 && minMem > maxMem {
		minMem = maxMem
	}

	var override []string
	if minMem > 0 {
		override = append(override, fmt.Sprintf("-Xms%dM", minMem))
	}
	if maxMem > 0 {
		override = append(override, fmt.Sprintf("-Xmx%dM", maxMem))
	}
	if adv.MaxMetaspaceSize > 0 {
		override = append(override, fmt.Sprintf("-XX:MaxMetaspaceSize=%dM", adv.MaxMetaspaceSize))
	}
	if adv.StackSize > 0 {
		override = append(override, fmt.Sprintf("-Xss%dK", adv.StackSize))
	}

	if adv.DirectMemorySize > 0 {
		override = append(override, fmt.Sprintf("-XX:MaxDirectMemorySize=%dM", adv.DirectMemorySize))
	}
	if adv.ReservedCodeCache > 0 {
		override = append(override, fmt.Sprintf("-XX:ReservedCodeCacheSize=%dM", adv.ReservedCodeCache))
	}
	if adv.MetaspaceSize > 0 {
		override = append(override, fmt.Sprintf("-XX:MetaspaceSize=%dM", adv.MetaspaceSize))
	}

	gcFlags := launch.GCFlags(adv.GCPreset)
	override = append(override, gcFlags...)

	// Proxy para Minecraft: soporta HTTP (http.proxyHost) y SOCKS (socksProxyHost).
	// Detecta SOCKS por prefijo socks:// en ProxyHost; si no hay prefijo, se asume HTTP.
	if strings.TrimSpace(adv.ProxyHost) != "" && adv.ProxyPort > 0 {
		host := strings.TrimSpace(adv.ProxyHost)
		port := adv.ProxyPort
		lower := strings.ToLower(host)
		isSocks := strings.HasPrefix(lower, "socks5://") || strings.HasPrefix(lower, "socks5h://") || strings.HasPrefix(lower, "socks://") || strings.HasPrefix(lower, "socks4://")
		cleanHost := host
		if strings.Contains(host, "://") {
			if u, err := url.Parse(host); err == nil && u.Host != "" {
				cleanHost = u.Host
				if h, p, err := net.SplitHostPort(cleanHost); err == nil {
					cleanHost = h
					if pp, err := strconv.Atoi(p); err == nil && pp != 0 {
						port = pp
					}
				}
				// Credenciales en URL tienen prioridad si no hay en adv
				if u.User != nil && adv.ProxyUser == "" {
					adv.ProxyUser = u.User.Username()
					if pw, ok := u.User.Password(); ok {
						adv.ProxyPass = pw
					}
				}
			} else if isSocks {
				for _, pref := range []string{"socks5h://", "socks5://", "socks4://", "socks://"} {
					if strings.HasPrefix(lower, pref) {
						cleanHost = host[len(pref):]
						break
					}
				}
			}
		}
		if h, p, err := net.SplitHostPort(cleanHost); err == nil {
			cleanHost = h
			if pp, err := strconv.Atoi(p); err == nil && pp != 0 {
				port = pp
			}
		}
		cleanHost = strings.TrimSpace(cleanHost)
		if cleanHost != "" {
			if isSocks {
				override = append(override, "-DsocksProxyHost="+cleanHost)
				override = append(override, "-DsocksProxyPort="+strconv.Itoa(port))
				if adv.ProxyUser != "" {
					override = append(override, "-Djava.net.socks.username="+adv.ProxyUser)
					if adv.ProxyPass != "" {
						override = append(override, "-Djava.net.socks.password="+adv.ProxyPass)
					}
				}
			} else {
				override = append(override, "-Dhttp.proxyHost="+cleanHost)
				override = append(override, "-Dhttp.proxyPort="+strconv.Itoa(port))
				override = append(override, "-Dhttps.proxyHost="+cleanHost)
				override = append(override, "-Dhttps.proxyPort="+strconv.Itoa(port))
				if adv.ProxyUser != "" {
					override = append(override, "-Dhttp.proxyUser="+adv.ProxyUser)
					override = append(override, "-Dhttp.proxyPassword="+adv.ProxyPass)
					override = append(override, "-Dhttps.proxyUser="+adv.ProxyUser)
					override = append(override, "-Dhttps.proxyPassword="+adv.ProxyPass)
				}
			}
		}
	}

	if launch.DetectJavaMajorVersion(javaPath) >= 17 {
		override = append(override, "--enable-native-access=ALL-UNNAMED")
	}

	if adv.JavaModulePath != "" {
		override = append(override, "--module-path", adv.JavaModulePath)
	}
	for _, mod := range adv.JavaAddModules {
		override = append(override, "--add-modules", mod)
	}
	for _, exp := range adv.JavaAddExports {
		override = append(override, "--add-exports", exp)
	}
	for _, opn := range adv.JavaAddOpens {
		override = append(override, "--add-opens", opn)
	}

	override = append(override, "-Dminecraft.launcher.brand="+l.cfg.LauncherName)
	override = append(override, "-Dminecraft.launcher.version="+l.cfg.LauncherVersion)

	if adv.WindowTitle != "" {
		override = append(override, "-Dminecraft.window.title="+adv.WindowTitle)
	}

	if adv.AuthLibConfig.Enabled && l.resolvedInjectorPath != "" {
		apiRoot := adv.AuthLibConfig.AuthServerURL
		if l.resolvedAuthRoot != "" {
			apiRoot = l.resolvedAuthRoot
		}
		javaagent := fmt.Sprintf("-javaagent:%s=%s", l.resolvedInjectorPath, apiRoot)
		override = append(override, javaagent)
		// El injector (y el propio juego en versiones viejas) habla con el
		// Worker por HTTPS con el User-Agent por defecto de Java. Los WAF
		// (p. ej. Bot Fight Mode de Cloudflare) bloquean UAs de bot conocidos
		// (`Java/1.8*`, `Python-urllib/*`) con 403: el perfil devolvía 403 y el
		// juego quedaba en Steve solo en Java 8 (1.16 y abajo). El agente se
		// deriva del proveedor (`meta.serverName`), no va quemado: cada
		// servidor se presenta con su nombre. Ver Bug-3/2.5.1.
		override = append(override, "-Dhttp.agent="+userAgentForInjector(l.prefetchedMeta))
	}
	if l.prefetchedMeta != "" {
		override = append(override, "-Dauthlibinjector.yggdrasil.prefetched="+l.prefetchedMeta)
	}

	// JavaAgent personalizado: es el ÚNICO -javaagent del arranque (reemplaza
	// al authlib-injector, que se omite cuando hay agente propio). Ya viene
	// validado del Launch (existe, es .jar y trae Premain-Class).
	if l.resolvedCustomAgent != "" {
		override = append(override, l.resolvedCustomAgent)
	}

	for flag := range adv.JVMFlags {
		override = append(override, flag)
	}

	override = append(override, adv.JavaArgs...)

	cp := vars["classpath"]

	tplModulePath := false
	tplModulePathValue := ""
	var filtered []string
	for i := 0; i < len(args); i++ {
		a := args[i]
		if a == "--module-path" || a == "-p" {
			tplModulePath = true
			if i+1 < len(args) {
				nxt := args[i+1]
				if nxt != "${classpath}" && nxt != cp {
					tplModulePathValue = nxt
				}
				i++
			}
			continue
		}
		if a == "-cp" || a == "--class-path" || a == cp || a == "${classpath}" {
			continue
		}
		filtered = append(filtered, a)
	}

	useModulePath := adv.ExecutionPlan != nil && adv.ExecutionPlan.UseModulePath

	result := append(filtered, override...)
	switch {
	case tplModulePath && tplModulePathValue != "":
		result = append(result, "--module-path", tplModulePathValue)
		result = append(result, "-cp", cp)
	case tplModulePath:
		result = append(result, "--module-path", cp)
		result = append(result, "-cp", cp)
	case useModulePath:
		result = append(result, "--module-path", cp)
		result = append(result, "-cp", cp)
	default:
		result = append(result, "-cp", cp)
	}

	for i, a := range result {
		result[i] = launch.SubstituteVars(a, vars)
	}

	return result
}

func (l *Launcher) buildGameArgs(vars map[string]string, adv AdvancedConfig) []string {
	features := launch.BuildFeaturesMap(adv.DemoUser, adv.CustomResolution)

	var raw []interface{}
	var mcArgs string
	if l.ver.MinecraftArguments != "" {
		mcArgs = l.ver.MinecraftArguments
	} else if l.ver.Arguments != nil {
		raw = l.ver.Arguments.Game
	}

	result := launch.BuildGameArgs(raw, mcArgs, vars, features, adv.Fullscreen)

	if adv.ServerAddress != "" {
		result = append(result, "--server", adv.ServerAddress)
		port := adv.ServerPort
		if port <= 0 {
			port = 25565
		}
		result = append(result, "--port", fmt.Sprintf("%d", port))
	}

	if adv.QuickPlayPath != "" {
		result = append(result, "--quickPlayPath", adv.QuickPlayPath)
	}

	// Logs detallados de la instancia: si no hay un nivel de log explícito, se
	// fuerza el nivel debug del juego para que el registro sea más verboso.
	if adv.DetailedLogs && adv.LogLevel == "" {
		result = append(result, "--log-level", "debug")
	}

	if adv.LogLevel != "" {
		result = append(result, "--log-level", adv.LogLevel)
	}

	if adv.MinecraftLogConfig != "" {
		result = append(result, "--log-config", adv.MinecraftLogConfig)
	}

	if adv.AllowServerList != nil {
		result = append(result, "--server-list-allowed", fmt.Sprintf("%t", *adv.AllowServerList))
	}
	if adv.AllowMultiplayer != nil {
		result = append(result, "--multiplayer-allowed", fmt.Sprintf("%t", *adv.AllowMultiplayer))
	}
	if adv.AllowChat != nil {
		result = append(result, "--chat-allowed", fmt.Sprintf("%t", *adv.AllowChat))
	}
	if adv.AllowRealms != nil {
		result = append(result, "--realm-allowed", fmt.Sprintf("%t", *adv.AllowRealms))
	}
	if adv.FramerateLimit > 0 {
		result = append(result, "--framerateLimit", fmt.Sprintf("%d", adv.FramerateLimit))
	}
	if adv.Renderer != "" {
		result = append(result, "--renderer", adv.Renderer)
	}

	result = append(result, adv.GameArgs...)

	for i, a := range result {
		result[i] = launch.SubstituteVars(a, vars)
	}

	return result
}

func (l *Launcher) isHWAccelDisabled() bool {
	adv := l.adv()
	if adv.HardwareAcceleration != nil {
		return !*adv.HardwareAcceleration
	}
	return true
}

func (l *Launcher) initPaths() error {
	adv := l.adv()
	os.MkdirAll(adv.GameDir, 0755)
	os.MkdirAll(adv.AssetsDir, 0755)
	os.MkdirAll(adv.LibrariesDir, 0755)
	os.MkdirAll(adv.VersionsDir, 0755)
	return nil
}

func (l *Launcher) ensureOfficialJava() error {
	adv := l.adv()
	component := l.ver.JavaVersion.Component
	// Las versiones antiguas (pre-1.17) no declaran componente: se usa
	// jre-legacy (Java 8), el runtime oficial para esas versiones.
	if component == "" {
		component = "jre-legacy"
	}
	if _, err := launch.ResolveJava(component, adv.RuntimeDir, true, ""); err == nil {
		return nil
	}
	if adv.RuntimeDir == "" {
		return fmt.Errorf("official java not found and no runtime dir configured")
	}

	l.log("Official Java component %q not found, downloading...", component)

	workDir := filepath.Dir(adv.RuntimeDir)
	cfg := downloads.Config{
		WorkDir:        workDir,
		CacheDir:       adv.CacheDir,
		JavaRuntimeDir: adv.RuntimeDir,
		HTTPClient:     downloads.DefaultHTTPClient(),
		LogFn:          l.log,
	}

	tasks, err := downloads.BuildJavaRuntimeTasks(l.ver, cfg)
	if err != nil {
		return fmt.Errorf("build java runtime tasks: %w", err)
	}

	ctx := context.Background()
	total := len(tasks)
	failed := 0
	for i, task := range tasks {
		l.log("Downloading [%d/%d] %s", i+1, total, filepath.Base(task.Dest))
		os.MkdirAll(filepath.Dir(task.Dest), 0755)
		if err := downloads.DownloadFile(ctx, task, cfg.HTTPClient, 3, nil, 60000, 3); err != nil {
			l.log("WARN [%d/%d] failed: %s: %v", i+1, total, filepath.Base(task.Dest), err)
			failed++
		}
	}
	if failed > 0 {
		return fmt.Errorf("failed to download %d/%d java runtime files", failed, total)
	}

	if _, err := launch.ResolveJava(component, adv.RuntimeDir, true, ""); err != nil {
		return fmt.Errorf("official java still missing after download: %w", err)
	}
	l.log("Official Java component %q ready", component)
	return nil
}

func (l *Launcher) prepareEmit(phase string, current, total int, label, message string, finished bool) {
	if l.eventBroadcast == nil {
		return
	}
	BroadcastPrepare(l.eventBroadcast, &GamePrepareData{
		Version:  l.cfg.Version,
		Phase:    phase,
		Current:  current,
		Total:    total,
		Label:    label,
		Message:  message,
		Finished: finished,
	})
}

func (l *Launcher) hasInternet() bool {
	ctx, cancel := context.WithTimeout(context.Background(), 2500*time.Millisecond)
	defer cancel()
	// Directo del launcher (sin proxy del sistema ni HTTP/2), igual que el resto.
	client := downloads.DefaultHTTPClient()
	client.Timeout = 2500 * time.Millisecond
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json", nil)
	if err != nil {
		return false
	}
	resp, err := client.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode >= 200 && resp.StatusCode < 400
}

func (l *Launcher) downloadMissingLibraries(cpEntries *[]launch.ClasspathEntry, clientJarVer, classpathClientJar string) error {
	adv := l.adv()
	if adv.DisableLibraries {
		l.log("Library download disabled by config, skipping")
		return nil
	}
	// Verificación antes de lanzar: si el usuario la desactiva y hay internet,
	// se omite la comprobación de librerías faltantes.
	if !adv.VerifyBeforeLaunch {
		if l.hasInternet() {
			l.log("Verificación antes de lanzar desactivada, omitiendo comprobación de librerías")
			return nil
		}
		l.log("Sin internet: verificación forzada antes de lanzar (ignorando preferencia del usuario)")
	}

	type missingEntry struct {
		path string
		lib  downloads.Library
	}
	var missing []missingEntry
	// La comprobación recorre cientos de archivos en disco: se avisa para
	// que el Jugar enseñe «Verificando archivos…» en vez de parecer colgado.
	l.prepareEmit("verify", 0, 0, "", "Verificando archivos…", false)
	for _, e := range *cpEntries {
		if !e.Exists {
			missing = append(missing, missingEntry{path: e.Path})
		}
	}
	l.prepareEmit("verify", 0, 0, "", "", true)
	// Los jars nativos también se comprueban: el override de LWJGL por
	// compatibilidad (3.2.x → 3.3.1) introduce jars que el instalador de la
	// versión no bajó (descargó los 3.2.2); sin ellos la extracción de
	// natives no encuentra nada y el juego muere con UnsatisfiedLinkError.
	for _, lib := range l.ver.Libraries {
		if !downloads.MatchRules(lib.Rules) || !downloads.IsNativeLibrary(lib) {
			continue
		}
		dest, _, _, _ := launch.ResolveNativeJarDownload(lib, adv.LibrariesDir, globalutils.OsName())
		if dest == "" {
			continue
		}
		if _, err := os.Stat(dest); err == nil {
			continue
		}
		missing = append(missing, missingEntry{path: dest})
	}
	if len(missing) == 0 {
		return nil
	}

	libByPath := make(map[string]downloads.Library)
	for _, lib := range l.ver.Libraries {
		if !downloads.MatchRules(lib.Rules) || downloads.IsNativeLibrary(lib) {
			continue
		}
		dest, _, _, _ := launch.ResolveLibraryDownload(lib, adv.LibrariesDir)
		if dest != "" {
			libByPath[dest] = lib
		}
	}
	// Nativos: mismo mapa para poder resolver la URL en el bucle de descarga.
	for _, lib := range l.ver.Libraries {
		if !downloads.MatchRules(lib.Rules) || !downloads.IsNativeLibrary(lib) {
			continue
		}
		dest, _, _, _ := launch.ResolveNativeJarDownload(lib, adv.LibrariesDir, globalutils.OsName())
		if dest != "" {
			libByPath[dest] = lib
		}
	}
	// El client jar debe llevar el id de la versión lanzada (clientJarVer)
	// para que el ignoreList del bootstraplauncher lo excluya del procesado
	// de módulos; si la copia temprana falló porque faltaba el jar base, se
	// descarga directamente al destino correcto.
	clientJar := filepath.Join(adv.VersionsDir, clientJarVer, clientJarVer+".jar")

	for i := range missing {
		p := &missing[i]
		if lib, ok := libByPath[p.path]; ok {
			p.lib = lib
		}
	}

	l.log("Found %d missing libraries, downloading...", len(missing))
	l.prepareEmit("libraries", 0, len(missing), "", "", false)

	ctx := context.Background()
	total := len(missing)
	failed := 0

	for i, m := range missing {
		l.prepareEmit("libraries", i+1, total, filepath.Base(m.path), "", false)
		// La copia desofuscada del cliente es un artefacto local: no se
		// descarga de Mojang (eso pondría el jar ofuscado en su lugar). Se
		// salta y se regenera en el próximo arranque.
		if m.path == classpathClientJar && classpathClientJar != clientJar {
			l.log("WARN [%d/%d] falta la copia desofuscada del cliente (%s): se regenerará en el próximo arranque", i+1, total, filepath.Base(m.path))
			continue
		}
		if m.path == clientJar && l.ver.Downloads.Client.URL != "" {
			label := "client jar: " + filepath.Base(m.path)
			l.log("Downloading [%d/%d] %s", i+1, total, label)
			os.MkdirAll(filepath.Dir(m.path), 0755)
			task := downloads.DownloadTask{
				URL:  l.ver.Downloads.Client.URL,
				Dest: m.path,
				SHA1: l.ver.Downloads.Client.SHA1,
				Size: l.ver.Downloads.Client.Size,
			}
			if err := downloads.DownloadFile(ctx, task, downloads.DefaultHTTPClient(), 3, nil, 60000, 3); err != nil {
				l.log("WARN [%d/%d] failed: %s: %v", i+1, total, label, err)
				failed++
			} else {
				l.log("  âœ“ [%d/%d] %s", i+1, total, label)
			}
			continue
		}

		if m.lib.Name == "" {
			l.log("WARN [%d/%d] cannot resolve download for %s", i+1, total, m.path)
			continue
		}

		_, url, sha1, size := launch.ResolveLibraryDownload(m.lib, adv.LibrariesDir)
		if url == "" && downloads.IsNativeLibrary(m.lib) {
			_, url, sha1, size = launch.ResolveNativeJarDownload(m.lib, adv.LibrariesDir, globalutils.OsName())
		}
		if url == "" {
			l.log("WARN [%d/%d] no URL for %s", i+1, total, m.lib.Name)
			failed++
			continue
		}

		sizeStr := ""
		if size > 0 {
			sizeStr = fmt.Sprintf(" (%.1f MB)", float64(size)/1024/1024)
		}
		l.log("Downloading [%d/%d] %s%s", i+1, total, m.lib.Name, sizeStr)
		os.MkdirAll(filepath.Dir(m.path), 0755)
		task := downloads.DownloadTask{URL: url, Dest: m.path, SHA1: sha1, Size: size}
		if err := downloads.DownloadFile(ctx, task, downloads.DefaultHTTPClient(), 3, nil, 60000, 3); err != nil {
			// Los version.json antiguos de Forge apuntan al jar "plain"
			// (forge-X.jar) que ya no existe en maven; el jar real se llama
			// forge-X-universal.jar. Se reintenta con ese sufijo.
			if fbURL := universalForgeURL(m.lib, url); fbURL != "" {
				l.log("Retrying [%d/%d] %s with -universal.jar", i+1, total, m.lib.Name)
				fbTask := downloads.DownloadTask{URL: fbURL, Dest: m.path}
				if err2 := downloads.DownloadFile(ctx, fbTask, downloads.DefaultHTTPClient(), 3, nil, 60000, 3); err2 == nil {
					l.log("  âœ“ [%d/%d] %s", i+1, total, m.lib.Name)
					continue
				}
			}
			l.log("WARN [%d/%d] failed: %s: %v", i+1, total, m.lib.Name, err)
			failed++
		} else {
			l.log("  âœ“ [%d/%d] %s", i+1, total, m.lib.Name)
		}
	}

	*cpEntries = launch.RecheckClasspathEntries(*cpEntries)

	if failed > 0 {
		l.log("WARN: %d/%d libraries could not be downloaded, continuing anyway", failed, total)
	}
	l.prepareEmit("libraries", total, total, "", "", true)
	if failed == total {
		return fmt.Errorf("all %d libraries failed to download", failed)
	}
	return nil
}

// universalForgeURL devuelve la URL del jar -universal de Forge cuando la URL
// original apunta al jar "plain" (forge-X.jar), que ya no existe en maven pero
// que los version.json antiguos de Forge referencian (p. ej. Forge 1.12.2).
func universalForgeURL(lib downloads.Library, url string) string {
	if !strings.Contains(lib.Name, ":forge:") {
		return ""
	}
	if filepath.Ext(url) != ".jar" {
		return ""
	}
	base := strings.TrimSuffix(url, ".jar")
	if strings.HasSuffix(base, "-universal") {
		return ""
	}
	return base + "-universal.jar"
}

func (l *Launcher) readVersionJSON() error {
	ver, err := l.loadVersion(l.cfg.Version)
	if err != nil {
		return err
	}
	l.ver = ver
	adv := l.adv()
	if adv.BaseVersion == "" {
		verPath := filepath.Join(adv.VersionsDir, l.cfg.Version, l.cfg.Version+".json")
		if raw, err := os.ReadFile(verPath); err == nil {
			var partial struct {
				InheritsFrom string `json:"inheritsFrom"`
				Jar          string `json:"jar"`
			}
			switch {
			case json.Unmarshal(raw, &partial) == nil && partial.InheritsFrom != "":
				adv.BaseVersion = partial.InheritsFrom
				l.cfg.Advanced = &adv
			case partial.Jar != "":
				adv.BaseVersion = partial.Jar
				l.cfg.Advanced = &adv
			}
		}
		if adv.BaseVersion == "" {
			adv.BaseVersion = l.cfg.Version
			l.cfg.Advanced = &adv
		}
	}

	return nil
}

func (l *Launcher) loadProfileLibraries(profileVersion string) []downloads.Library {
	merged, err := l.loadVersion(profileVersion)
	if err != nil {
		return nil
	}
	existing := make(map[string]bool)
	for _, lib := range l.ver.Libraries {
		if lib.Name != "" {
			existing[lib.Name] = true
		}
	}
	var newLibs []downloads.Library
	for _, lib := range merged.Libraries {
		if !existing[lib.Name] {
			newLibs = append(newLibs, lib)
		}
	}
	l.log("Merged %d new libraries from profile %s", len(newLibs), profileVersion)
	return newLibs
}

func (l *Launcher) loadVersion(version string) (*downloads.VersionJSON, error) {
	adv := l.adv()
	verPath := filepath.Join(adv.VersionsDir, version, version+".json")
	data, err := os.ReadFile(verPath)
	if err != nil {
		return nil, fmt.Errorf("version JSON not found at %s", verPath)
	}
	var ver downloads.VersionJSON
	if err := json.Unmarshal(data, &ver); err != nil {
		return nil, fmt.Errorf("parse version JSON for %s: %w", version, err)
	}

	if ver.InheritsFrom != "" {
		parent, err := l.loadVersion(ver.InheritsFrom)
		if err != nil {
			return nil, fmt.Errorf("resolve parent version %s: %w", ver.InheritsFrom, err)
		}
		merged := mergeVersions(parent, &ver)
		downloads.NormalizeVersion(merged)
		return merged, nil
	}

	downloads.NormalizeVersion(&ver)
	return &ver, nil
}

func mergeVersions(parent, child *downloads.VersionJSON) *downloads.VersionJSON {
	merged := *parent

	merged.ID = child.ID
	merged.InheritsFrom = ""

	merged.Libraries = mergeLibraries(parent.Libraries, child.Libraries)

	if child.MainClass != "" {
		merged.MainClass = child.MainClass
	}

	if child.Type != "" {
		merged.Type = child.Type
	}

	if child.Downloads.Client.URL != "" {
		merged.Downloads.Client = child.Downloads.Client
	}
	// Los mappings oficiales del cliente (1.14.4+) pueden venir en la
	// versión hija o en la padre: se conservan los de la hija si los trae.
	if child.Downloads.ClientMappings.URL != "" {
		merged.Downloads.ClientMappings = child.Downloads.ClientMappings
	}

	if child.AssetIndex.ID != "" {
		merged.AssetIndex = child.AssetIndex
	} else if parent.AssetIndex.ID != "" {
		merged.AssetIndex = parent.AssetIndex
	}

	if child.JavaVersion.Component != "" {
		merged.JavaVersion = child.JavaVersion
	} else if parent.JavaVersion.Component != "" {
		merged.JavaVersion = parent.JavaVersion
	}

	if child.Logging != nil {
		merged.Logging = child.Logging
	} else if parent.Logging != nil {
		merged.Logging = parent.Logging
	}

	if child.Arguments != nil || parent.Arguments != nil {
		var mergedArgs downloads.Arguments
		if parent.Arguments != nil {
			mergedArgs.JVM = append([]interface{}{}, parent.Arguments.JVM...)
			mergedArgs.Game = append([]interface{}{}, parent.Arguments.Game...)
		}
		if child.Arguments != nil {
			mergedArgs.JVM = append(mergedArgs.JVM, child.Arguments.JVM...)
			mergedArgs.Game = append(mergedArgs.Game, child.Arguments.Game...)
		}
		merged.Arguments = &mergedArgs
	}

	if child.MinecraftArguments != "" {
		merged.MinecraftArguments = child.MinecraftArguments
	} else if parent.MinecraftArguments != "" {
		merged.MinecraftArguments = parent.MinecraftArguments
	}

	return &merged
}

func mergeLibraries(parent, child []downloads.Library) []downloads.Library {
	type entry struct {
		lib  downloads.Library
		from string
	}
	keyOf := func(lib downloads.Library) string {
		parts := strings.Split(lib.Name, ":")
		if len(parts) >= 4 {
			return parts[0] + ":" + parts[1] + ":" + parts[3]
		}
		if len(parts) >= 2 {
			return parts[0] + ":" + parts[1]
		}
		return lib.Name
	}
	idx := make(map[string]int, len(parent)+len(child))
	out := make([]entry, 0, len(parent)+len(child))
	add := func(lib downloads.Library, from string) {
		k := keyOf(lib)
		if i, ok := idx[k]; ok {
			if from == "child" && out[i].from == "parent" {
				out[i] = entry{lib: lib, from: from}
			}
			return
		}
		idx[k] = len(out)
		out = append(out, entry{lib: lib, from: from})
	}
	for _, lib := range parent {
		add(lib, "parent")
	}
	for _, lib := range child {
		add(lib, "child")
	}
	merged := make([]downloads.Library, 0, len(out))
	for _, e := range out {
		merged = append(merged, e.lib)
	}
	return merged
}

func (l *Launcher) ensureGameDir() {
	adv := l.adv()
	os.MkdirAll(adv.GameDir, 0755)
}

func (l *Launcher) ensureLauncherProperties(gameDir string) string {
	if gameDir == "" {
		return ""
	}
	if err := os.MkdirAll(gameDir, 0755); err != nil {
		return ""
	}
	path := filepath.Join(gameDir, "game.properties")
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return ""
	}
	content := fmt.Sprintf("fml.client.secret=%s\n", hex.EncodeToString(buf))
	written, err := globalutils.SafeWriteFile(path, []byte(content), 0644)
	if err != nil {
		l.log("WARN: no se pudo crear %s: %v", path, err)
		return ""
	}
	if !written {
		l.log("game.properties ya existe, no se sobrescribe: %s", path)
	}
	return path
}

func (l *Launcher) scanLogForCrashPatterns(logPath string) (category, reason string) {
	data, err := os.ReadFile(logPath)
	if err != nil {
		return "", ""
	}
	content := string(data)
	for _, cp := range crashPatterns {
		if strings.Contains(content, cp.pattern) {
			return cp.category, cp.reason
		}
	}
	return "", ""
}

func (l *Launcher) waitForExit(instance *GameInstance, mcLogFile *os.File, outWriter *utils.Log4j2XMLWriter) {
	adv := l.adv()

	defer func() {
		if outWriter != nil {
			// Vacía la última línea y cualquier evento XML que quedara abierto
			// antes de cerrar el archivo del log del juego.
			outWriter.Flush()
		}
		if mcLogFile != nil {
			mcLogFile.Close()
		}
		l.gameLog.Close()
	}()

	err := instance.cmd.Wait()
	instance.mu.Lock()

	stoppedByUser := instance.Status == GameStopped

	cleanMarker := gamelog.HasCleanShutdownMarker(instance.LogPath)
	exitCode := 0

	if err != nil {
		if exitErr, ok := err.(interface{ ExitCode() int }); ok {
			exitCode = exitErr.ExitCode()
		}
	}

	if exitCode == 0 || cleanMarker || stoppedByUser {
		if exitCode != 0 && cleanMarker {
			l.log("Game exited with code %d but clean shutdown detected via log marker", exitCode)
		}
		instance.ExitCode = exitCode
		instance.Status = GameExited
		if stoppedByUser {
			instance.Status = GameStopped
			l.log("Game stopped by user (exit code %d)", exitCode)
		}
		instance.CrashReason = launch.CrashReasonLabel(0)
		instance.CrashCategory = launch.CrashCategory(0, "")
		l.log("Game exited cleanly")
		writeExit := exitCode
		if stoppedByUser {
			writeExit = 0
		}
		l.gameLog.WriteGameExit(writeExit)
		instance.mu.Unlock()
		if stoppedByUser {
			BroadcastStopped(l.eventBroadcast, instance)
		} else {
			BroadcastExited(l.eventBroadcast, instance)
		}
	} else {
		instance.ExitCode = exitCode
		instance.Status = GameCrashed
		l.log("Game crashed with exit code %d", exitCode)

		crashCategory, crashReason := l.scanLogForCrashPatterns(instance.LogPath)
		if crashCategory == "" {
			crashReason = launch.CrashReasonLabel(exitCode)
			crashCategory = launch.CrashCategory(exitCode, crashReason)
		}
		instance.CrashReason = crashReason
		instance.CrashCategory = crashCategory

		l.recordCrash(instance)
		l.gameLog.WriteGameExit(exitCode)
		instance.mu.Unlock()
		BroadcastCrashed(l.eventBroadcast, instance)
	}

	close(instance.done)

	if l.onGameExit != nil {
		playTime := int(time.Since(instance.StartTime).Seconds())
		l.onGameExit(instance, playTime)
	}

	if instance.ExitCode == 0 {
		l.scheduleCleanup()
	}

	if adv.PostLaunchCommand != "" {
		l.log("Executing post-launch command: %s", adv.PostLaunchCommand)
		if err := l.execHook(adv.PostLaunchCommand, adv.GameDir); err != nil {
			l.log("WARN: post-launch command failed: %v", err)
		}
	}
}

func (l *Launcher) recordCrash(instance *GameInstance) {
	gameDir := l.adv().GameDir
	buffer := l.gameLog.GetMemoryBuffer()
	contextLines := buffer
	if len(contextLines) > 25 {
		contextLines = contextLines[len(contextLines)-25:]
	}

	crashFile := utils.FindLatestCrashReport(gameDir)
	if crashFile == "" {
		crashFile = utils.FindJVMCrashLog(gameDir)
	}
	if crashFile != "" {
		instance.CrashLog = crashFile
		l.log("Crash report: %s", crashFile)
	}

	instance.CrashLogContent = readCrashLogText(crashFile, contextLines)
	instance.GameOutput = gamelog.ReadGameOutput(instance.LogPath)

	if instance.CrashReason == "" {
		instance.CrashReason = launch.CrashReasonLabel(instance.ExitCode)
	}
	if instance.CrashCategory == "" {
		instance.CrashCategory = launch.CrashCategory(instance.ExitCode, instance.CrashReason)
	}

	// Explicación real del cierre: se lee el reporte de crash (no el código
	// de salida) para saber si fue un mod, la memoria, el Java… Sin esto el
	// panel solo puede decir "error genérico".
	analysis := history.AnalyzeCrash(instance.CrashLogContent, instance.GameOutput, instance.ExitCode)
	instance.CrashAnalysis = &analysis
	l.log("Crash analysis: %s | %s | confianza=%s", analysis.Title, analysis.Summary, analysis.Confidence)

	l.log("Crash category: %s, reason: %s", instance.CrashCategory, instance.CrashReason)
	l.log("Crash context (%d lines from log buffer)", len(contextLines))
	for _, line := range contextLines {
		l.log("  %s", line)
	}

	if l.cfg.LogFn != nil {
		l.cfg.LogFn("[Crash] Game %s crashed: %s/%s (exit %d)", instance.ID, instance.CrashCategory, instance.CrashReason, instance.ExitCode)
	}
}

func readCrashLogText(crashFile string, contextLines []string) string {
	const maxBytes = 32 * 1024
	const maxLines = 400

	if crashFile != "" {
		data, err := os.ReadFile(crashFile)
		if err == nil && len(data) > 0 {
			if len(data) > maxBytes {
				data = data[len(data)-maxBytes:]
			}
			text := string(data)
			lines := strings.Split(text, "\n")
			if len(lines) > maxLines {
				lines = lines[len(lines)-maxLines:]
			}
			if joined := strings.Join(lines, "\n"); strings.TrimSpace(joined) != "" {
				return joined
			}
		}
	}

	if len(contextLines) == 0 {
		return ""
	}
	lines := contextLines
	if len(lines) > maxLines {
		lines = lines[len(lines)-maxLines:]
	}
	return strings.Join(lines, "\n")
}

func (l *Launcher) scheduleCleanup() {
	adv := l.adv()
	delay := adv.CleanupDelay
	if delay <= 0 {
		delay = 5 * time.Minute
	}

	nativesDir := adv.NativesDir
	if nativesDir == "" {
		baseVer := adv.BaseVersion
		if baseVer == "" {
			baseVer = l.cfg.Version
		}
		nativesDir = launch.NativesDir(adv.NativesBaseDir, baseVer)
	}

	logFn := func(f string, a ...interface{}) {
		if l.gameLog != nil {
			l.gameLog.Log("launcher", fmt.Sprintf(f, a...))
		}
		if l.cfg.LogFn != nil {
			l.cfg.LogFn("[GameLauncher] "+f, a...)
		}
	}

	time.AfterFunc(delay, func() {
		if err := os.RemoveAll(nativesDir); err != nil {
			logFn("Cleanup: failed to remove %s: %v", nativesDir, err)
		} else {
			logFn("Cleanup: removed natives %s", nativesDir)
		}
		logFn("Engine idle - waiting for launch requests")
	})
}

func (l *Launcher) execHook(command, gameDir string) error {
	cmd := exec.Command("cmd", "/C", command)
	if runtime.GOOS != "windows" {
		cmd = exec.Command("sh", "-c", command)
	}
	cmd.Dir = gameDir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	return cmd.Run()
}

func (l *Launcher) log(format string, args ...interface{}) {
	if l.gameLog != nil {
		l.gameLog.Log("launcher", fmt.Sprintf(format, args...))
	}
	if l.cfg.LogFn != nil {
		l.cfg.LogFn("[GameLauncher] "+format, args...)
	}
}

func (l *Launcher) prepareAuthInjector(cfg AuthLibConfig) error {
	if cfg.InjectorPath != "" {
		if st, err := os.Stat(cfg.InjectorPath); err != nil || st.Size() == 0 {
			return fmt.Errorf("el jar de authlib-injector configurado no existe: %s", cfg.InjectorPath)
		}
		l.resolvedInjectorPath = cfg.InjectorPath
	} else {
		adv := l.adv()
		dir := adv.CacheDir
		if dir == "" {
			dir = filepath.Join(filepath.Dir(adv.VersionsDir), "cache")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
		defer cancel()
		// La descarga del injector tarda: se avisa para que el Jugar lo enseñe.
		l.prepareEmit("auth", 0, 0, "", "Preparando autenticación…", false)
		// El jar vive en la caché (se puede volver a descargar): en su
		// propia carpeta para no mezclarse con el resto de la caché.
		jarPath, err := auth.EnsureInjector(ctx, filepath.Join(dir, "authlib", auth.InjectorFileName), false)
		l.prepareEmit("auth", 0, 0, "", "", true)
		if err != nil {
			return err
		}
		l.resolvedInjectorPath = jarPath
		l.log("Authlib-injector listo: %s", jarPath)
	}

	if err := l.prefetchAuthMeta(cfg); err != nil {
		l.log("WARN: no se pudo precargar la metadata del auth server: %v", err)
	}
	return nil
}

// buildCustomAgentFlag arma el flag -javaagent del agente personalizado
// (sección Avanzado): "-javaagent:ruta" o "-javaagent:ruta=params". La ruta
// se limpia (comillas fuera, variables de entorno expandidas) y debe existir
// como .jar; los parámetros se añaden tal cual los escribió el usuario a
// mano. Si en la ruta se pega el flag completo ("-javaagent:ruta=params"),
// se desarma y sus parámetros se combinan con los del campo.
func buildCustomAgentFlag(rawPath, rawArgs string) (string, error) {
	path, inlineArgs := splitAgentFlagPrefix(cleanAgentPath(rawPath))
	path = strings.TrimSpace(path)
	if path == "" {
		return "", fmt.Errorf("la ruta está vacía")
	}
	args := strings.TrimSpace(rawArgs)
	args = strings.TrimPrefix(args, "=")
	args = strings.TrimSpace(args)
	if inlineArgs != "" {
		if args != "" {
			args = inlineArgs + " " + args
		} else {
			args = inlineArgs
		}
	}
	st, err := os.Stat(path)
	if err != nil {
		return "", fmt.Errorf("el archivo no existe: %s", path)
	}
	if st.IsDir() {
		return "", fmt.Errorf("la ruta es una carpeta, debe ser un archivo .jar: %s", path)
	}
	if st.Size() == 0 {
		return "", fmt.Errorf("el archivo está vacío: %s", path)
	}
	if strings.ToLower(filepath.Ext(path)) != ".jar" {
		return "", fmt.Errorf("debe ser un archivo .jar: %s", path)
	}
	// El jar debe ser un agente de verdad: sin Premain-Class en el manifiesto
	// la JVM muere al arrancar («processing of -javaagent failed»). Se falla
	// aquí con mensaje claro en vez de dejar un crash mudo en el juego.
	valid, err := agentJarHasPremain(path)
	if err != nil {
		return "", fmt.Errorf("no se pudo leer el manifiesto del jar: %v", err)
	}
	if !valid {
		return "", fmt.Errorf("el jar no es un JavaAgent válido (sin Premain-Class en META-INF/MANIFEST.MF): %s", path)
	}
	flag := "-javaagent:" + path
	if args != "" {
		flag += "=" + args
	}
	return flag, nil
}

// cleanAgentPath deja una ruta de agente utilizable: sin espacios ni comillas
// de sobra y con las variables de entorno expandidas (%USERPROFILE%, $HOME…).
func cleanAgentPath(raw string) string {
	path := strings.TrimSpace(raw)
	path = os.ExpandEnv(path)
	return strings.TrimSpace(trimAgentQuotes(path))
}

// trimAgentQuotes quita las comillas que envuelven una ruta pegada con
// comillas (típico al copiar desde el explorador de Windows).
func trimAgentQuotes(s string) string {
	for len(s) >= 2 {
		first, last := s[0], s[len(s)-1]
		if (first == '"' && last == '"') || (first == '\'' && last == '\'') {
			s = strings.TrimSpace(s[1 : len(s)-1])
			continue
		}
		break
	}
	return s
}

// splitAgentFlagPrefix desarma un flag completo pegado en el campo de ruta
// ("-javaagent:ruta" o "-javaagent:ruta=params"): devuelve la ruta y los
// parámetros que traía dentro (vacío si no traía prefijo).
func splitAgentFlagPrefix(path string) (string, string) {
	const prefix = "-javaagent:"
	if len(path) <= len(prefix) || !strings.EqualFold(path[:len(prefix)], prefix) {
		return path, ""
	}
	rest := path[len(prefix):]
	if idx := strings.IndexByte(rest, '='); idx >= 0 {
		return strings.TrimSpace(rest[:idx]), strings.TrimSpace(rest[idx+1:])
	}
	return strings.TrimSpace(rest), ""
}

// agentJarHasPremain indica si el jar trae Premain-Class en su manifiesto
// (requisito de la JVM para -javaagent). Sin manifiesto o sin el atributo
// no es un agente válido.
func agentJarHasPremain(path string) (bool, error) {
	zr, err := zip.OpenReader(path)
	if err != nil {
		return false, err
	}
	defer zr.Close()
	for _, f := range zr.File {
		if !strings.EqualFold(f.Name, "META-INF/MANIFEST.MF") {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			return false, err
		}
		data, err := io.ReadAll(rc)
		rc.Close()
		if err != nil {
			return false, err
		}
		return manifestHasPremain(data), nil
	}
	return false, nil
}

// manifestHasPremain busca el atributo Premain-Class con valor en un
// MANIFEST.MF, desplegando las líneas continuadas (las que empiezan con un
// espacio pertenecen a la anterior, según la especificación del jar).
func manifestHasPremain(data []byte) bool {
	text := strings.ReplaceAll(string(data), "\r\n", "\n")
	var current strings.Builder
	check := func(logical string) bool {
		name, value, found := strings.Cut(logical, ":")
		return found && strings.EqualFold(strings.TrimSpace(name), "Premain-Class") && strings.TrimSpace(value) != ""
	}
	for _, line := range strings.Split(text, "\n") {
		if strings.HasPrefix(line, " ") {
			current.WriteString(line[1:])
			continue
		}
		if current.Len() > 0 && check(current.String()) {
			return true
		}
		current.Reset()
		current.WriteString(line)
	}
	return current.Len() > 0 && check(current.String())
}

// agentPathForLog devuelve solo la ruta del agente para los logs: los
// parámetros nunca se registran porque pueden traer secretos.
func agentPathForLog(raw string) string {
	path, _ := splitAgentFlagPrefix(cleanAgentPath(raw))
	return path
}

// userAgentForInjector deriva el User-Agent del proveedor Yggdrasil a partir
// de la metadata prefetcheada (base64 del `GET /`): usa `meta.serverName` para
// que cada servidor se presente con su nombre ante el WAF. Si no hay nombre
// útil (sin prefetch, JSON roto o solo caracteres inseguros), "StepLauncher".
func userAgentForInjector(prefetchedB64 string) string {
	if raw, err := base64.StdEncoding.DecodeString(prefetchedB64); err == nil {
		var meta struct {
			Meta struct {
				ServerName string `json:"serverName"`
			} `json:"meta"`
		}
		if json.Unmarshal(raw, &meta) == nil {
			if agent := sanitizeUserAgent(meta.Meta.ServerName); agent != "" {
				return agent
			}
		}
	}
	return "StepLauncher"
}

// sanitizeUserAgent deja un token apto para cabecera HTTP y arg JVM: ASCII
// visible sin controles ni saltos (anti header-injection), espacios
// colapsados y máx. 64 caracteres. Lo no ASCII (tildes, CJK) se omite.
func sanitizeUserAgent(name string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return ""
	}
	var b strings.Builder
	prevSpace := false
	for _, r := range name {
		switch {
		case r == ' ' || r == '\t':
			if !prevSpace && b.Len() > 0 {
				b.WriteByte(' ')
			}
			prevSpace = true
		case r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' ||
			r == '.' || r == '_' || r == '-' || r == '/':
			b.WriteRune(r)
			prevSpace = false
		default:
			prevSpace = false
		}
	}
	out := strings.TrimSpace(b.String())
	if len(out) > 64 {
		out = strings.TrimSpace(out[:64])
	}
	return out
}

func (l *Launcher) prefetchAuthMeta(cfg AuthLibConfig) error {
	if cfg.AuthServerURL == "" {
		return fmt.Errorf("auth server URL is empty")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	root, err := auth.ResolveServerURL(ctx, cfg.AuthServerURL)
	if err != nil {
		return err
	}
	meta, err := auth.FetchMetadata(ctx, root)
	if err != nil {
		return err
	}
	l.resolvedAuthRoot = root
	l.prefetchedMeta = base64.StdEncoding.EncodeToString(meta)
	l.log("Auth server metadata precargada: %s (%d bytes)", root, len(meta))
	return nil
}

func (l *Launcher) preVerifyAuthServer(cfg AuthLibConfig) error {
	if cfg.AuthServerURL == "" {
		return fmt.Errorf("auth server URL is empty")
	}
	timeout := cfg.PreVerifyTimeout
	if timeout <= 0 {
		timeout = 10
	}
	// Directo del launcher (sin proxy del sistema ni HTTP/2).
	client := downloads.DefaultHTTPClient()
	client.Timeout = time.Duration(timeout) * time.Second
	resp, err := client.Get(cfg.AuthServerURL)
	if err != nil {
		return fmt.Errorf("auth server unreachable: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("auth server returned status %d", resp.StatusCode)
	}
	return nil
}

func ensureClientJarCopy(versionsDir, baseVer, launchVer string) error {
	if launchVer == "" || launchVer == baseVer {
		return nil
	}
	src := filepath.Join(versionsDir, baseVer, baseVer+".jar")
	dst := filepath.Join(versionsDir, launchVer, launchVer+".jar")
	srcInfo, err := os.Stat(src)
	if err != nil {
		return fmt.Errorf("client jar base no encontrado: %w", err)
	}
	if dstInfo, err := os.Stat(dst); err == nil && dstInfo.Size() == srcInfo.Size() {
		return nil
	}
	if err := os.MkdirAll(filepath.Dir(dst), 0755); err != nil {
		return err
	}
	data, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0644)
}

// ensureDeobfuscatedClient deja lista la copia desofuscada del jar del
// cliente y devuelve su ruta. Si ya existe (de un arranque anterior) se
// reutiliza tal cual: la desofuscación solo se hace una vez por versión.
// El jar original de Mojang se conserva siempre en disco: lo único que
// cambia es el jar que entra en el classpath.
func (l *Launcher) ensureDeobfuscatedClient(clientJar, versionID, javaPath string) (string, error) {
	adv := l.adv()
	outJar := filepath.Join(filepath.Dir(clientJar), deobfuscate.RemappedJarName(versionID))
	toolsDir := adv.ToolsDir
	if toolsDir == "" {
		toolsDir = filepath.Join(filepath.Dir(adv.VersionsDir), "cache", "tools")
	}

	// Sin el cliente original no hay nada que desofuscar (y el juego no
	// podría arrancar tampoco): se baja antes de intentarlo.
	if _, err := os.Stat(clientJar); err != nil {
		if err := l.downloadClientJar(clientJar); err != nil {
			return "", err
		}
	}

	// Los modloaders (Forge, Fabric...) buscan el código ofuscado dentro
	// del jar del cliente: con la copia desofuscada el juego no arranca.
	if adv.ExecutionPlan != nil {
		l.log("WARN: hay un modloader instalado y la desofuscación del cliente está activa: el juego probablemente fallará (el modloader busca el código ofuscado)")
	}

	l.prepareEmit("deobfuscate", 0, 0, "", "Desofuscando el cliente…", false)
	res, err := deobfuscate.Ensure(context.Background(), deobfuscate.Options{
		VersionID:    versionID,
		ClientJar:    clientJar,
		OutJar:       outJar,
		ToolsDir:     toolsDir,
		JavaPath:     javaPath,
		MappingsURL:  l.ver.Downloads.ClientMappings.URL,
		MappingsSHA1: l.ver.Downloads.ClientMappings.SHA1,
		MappingsSize: l.ver.Downloads.ClientMappings.Size,
		Log:          l.log,
		Progress: func(msg string) {
			l.prepareEmit("deobfuscate", 0, 0, "", msg, false)
		},
	})
	l.prepareEmit("deobfuscate", 0, 0, "", "", true)
	if err != nil {
		return "", err
	}
	if res.Created {
		l.log("Cliente desofuscado creado: %s (%d clases legibles, motor %s)", res.Path, res.Classes, res.Engine)
	} else {
		l.log("Cliente desofuscado reutilizado: %s", res.Path)
	}
	return res.Path, nil
}

// downloadClientJar baja el jar del cliente de Mojang (solo si falta).
func (l *Launcher) downloadClientJar(dest string) error {
	if l.ver == nil || l.ver.Downloads.Client.URL == "" {
		return fmt.Errorf("no hay URL del jar del cliente")
	}
	task := downloads.DownloadTask{
		URL:  l.ver.Downloads.Client.URL,
		Dest: dest,
		SHA1: l.ver.Downloads.Client.SHA1,
		Size: l.ver.Downloads.Client.Size,
	}
	if err := downloads.DownloadFile(context.Background(), task, downloads.DefaultHTTPClient(), 3, nil, 60000, 3); err != nil {
		return fmt.Errorf("no se pudo descargar el jar del cliente: %w", err)
	}
	return nil
}
