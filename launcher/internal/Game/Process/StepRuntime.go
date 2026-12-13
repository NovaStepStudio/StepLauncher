package process

import (
	"fmt"
	"io/fs"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"

	"StepLauncher/internal/System/Utils"
)

// StepRuntimeInstallDir es la carpeta privada y ejecutable donde se despliega
// el motor. La usa tanto el servicio que extrae los archivos como el lanzador.
func StepRuntimeInstallDir() string {
	if runtime.GOOS != "android" {
		return ""
	}
	root := utils.PrivateExecRoot()
	if root == "" {
		return ""
	}
	return filepath.Join(root, "StepLauncher", "stepruntime")
}

// StepRuntimePaths resuelve ejecutable, JAR y natives. En escritorio devuelve
// cadenas vacías: el motor nunca se activa fuera de Android.
func StepRuntimePaths(runtimeDir string) (binary, jarsDir, nativesDir string) {
	base := StepRuntimeInstallDir()
	if base == "" {
		return "", "", ""
	}
	// El paquete incluye un ejecutable por ABI; se elige el de la arquitectura
	// real del dispositivo para no intentar ejecutar un binario arm64 en un
	// emulador x86_64 (o al revés).
	bin := filepath.Join(base, "bin", runtime.GOARCH, "stepruntime")
	if !isRegularFile(bin) {
		return "", "", ""
	}
	return bin, filepath.Join(base, "lwjgl"), filepath.Join(base, "natives")
}

// StepRuntimeAvailable indica si el ejecutable y el manifiesto de JAR están
// desplegados. Es una comprobación de archivos, sin I/O de red ni bloqueos.
func StepRuntimeAvailable(runtimeDir string) bool {
	binary, jarsDir, _ := StepRuntimePaths(runtimeDir)
	if binary == "" || !isRegularFile(binary) {
		return false
	}
	// Si una versión anterior del APK dejó el binario sin +x, se corrige
	// aquí también: es la comprobación que decide si el motor está listo.
	if info, err := os.Stat(binary); err == nil && info.Mode().Perm()&0111 == 0 {
		_ = os.Chmod(binary, 0755)
	}
	return isRegularFile(filepath.Join(jarsDir, "SHA256SUMS"))
}

func isRegularFile(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

// writeSDLMarker deja constancia de que la partida abre ventana con SDL3.
// MainActivity lo lee al mostrar la Surface, antes de crear la JVM. El
// frontend ya escribe este marcador desde la versión elegida; aquí se
// reafirma por si el lanzamiento llega por otro camino (nunca se borra:
// el marcador lo gestiona UpdateMinecraftConfig).
func writeSDLMarker() {
	base := StepRuntimeInstallDir()
	if base == "" {
		return
	}
	marker := filepath.Join(base, "sdl.enabled")
	if err := os.WriteFile(marker, []byte("1\n"), 0644); err != nil {
		log.Printf("[StepRuntime] no se pudo escribir el marcador SDL: %v", err)
	}
}

// locateJli busca libjli.so en los layouts habituales de un JRE Android
// (lib/aarch64/jli, lib/jli y lib). Devuelve cadena vacía si no existe.
func locateJli(jreHome string) string {
	for _, candidate := range []string{
		filepath.Join(jreHome, "lib", "aarch64", "jli", "libjli.so"),
		filepath.Join(jreHome, "lib", "jli", "libjli.so"),
		filepath.Join(jreHome, "lib", "libjli.so"),
	} {
		if isRegularFile(candidate) {
			return candidate
		}
	}
	return ""
}

// LaunchProcessForRuntime es el único punto de entrada de lanzamiento.
// En Android, si StepRuntime está desplegado, delega en él; en cualquier otra
// plataforma (o si falta el ejecutable) mantiene el comportamiento anterior.
func LaunchProcessForRuntime(
	javaPath, mainClass, workDir, logPath string,
	jvmArgs, gameArgs []string,
	extraEnv map[string]string,
	runtimeDir, renderer, lwjglStack, mcVersion string,
) (*exec.Cmd, *os.File, *Log4j2XMLWriter, error) {
	if !StepRuntimeAvailable(runtimeDir) {
		return LaunchProcess(javaPath, mainClass, workDir, logPath, jvmArgs, gameArgs, extraEnv)
	}

	binary, jarsDir, nativesDir := StepRuntimePaths(runtimeDir)
	// Última línea de defensa: si el APK dejó el binario sin +x, se corrige
	// aquí mismo antes de fork/exec y se registra el modo real en el log.
	if info, err := os.Stat(binary); err == nil {
		mode := info.Mode().Perm()
		log.Printf("[StepRuntime] binario %s modo=%o", binary, mode)
		if mode&0111 == 0 {
			if err := os.Chmod(binary, 0755); err != nil {
				log.Printf("[StepRuntime] no se pudo fijar +x en %s: %v", binary, err)
			}
		}
	}

	// Los logs del motor van al WorkDir que eligió el usuario. En Android se
	// agrupan por versión (<WorkDir>/logs/<version>/), la misma carpeta que el
	// registro del juego; en escritorio siguen en <WorkDir>/logs/stepruntime/.
	stLogDir := StepRuntimeLogDir(logPath)
	_ = os.MkdirAll(stLogDir, 0755)
	if runtime.GOOS == "android" && classpathUsesSDL(stepRuntimeClasspath(jvmArgs)) {
		writeSDLMarker()
	}

	// En Android no se puede hacer execve de binarios en el directorio de datos
	// (SELinux devuelve EACCES aunque el modo sea 755). Se lanza la JVM con
	// fork + dlopen(libjli.so) + JLI_Launch, igual que hace Pojav.
	if runtime.GOOS == "android" {
		return launchViaJLI(javaPath, mainClass, workDir, logPath, stLogDir,
			jvmArgs, gameArgs, extraEnv, jarsDir, nativesDir, renderer, lwjglStack, runtimeDir, mcVersion)
	}

	stLogPath := filepath.Join(stLogDir, "stepruntime.log")

	args := []string{
		"launch",
		"--java", javaPath,
		"--jars-dir", jarsDir,
		"--classpath", stepRuntimeClasspath(jvmArgs),
		"--main-class", mainClass,
	}
	if nativesDir != "" {
		base := filepath.Dir(nativesDir)
		args = append(args, "--native-dir", nativesDir)
		args = append(args, "--cache-dir", filepath.Join(base, "cache"))
		args = append(args, "--log-file", stLogPath)
		classesJar := filepath.Join(base, "classes", "pojav-patched.jar")
		if isRegularFile(classesJar) {
			args = append(args, "--classes-jar", classesJar)
		}
	}
	// StepLauncher ya calculó el renderizador; StepRuntime lo traduce a su
	// perfil Android (gles2, gles3, zink, freedreno, panfrost, virgl).
	if renderer == "" {
		renderer = "auto"
	}
	args = append(args, "--renderer", renderer)
	for _, arg := range jvmArgs {
		args = append(args, "--jvm-arg", arg)
	}
	for _, arg := range gameArgs {
		args = append(args, "--game-arg", arg)
	}

	cmd := exec.Command(binary, args...)
	if len(extraEnv) > 0 {
		cmd.Env = append(os.Environ(), envMapToSlice(extraEnv)...)
	}

	logDir := filepath.Dir(logPath)
	os.MkdirAll(logDir, 0755)
	logFile, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("no se pudo escribir el registro del juego en %s: %w (revisa los permisos y el espacio libre del directorio de trabajo)", logPath, err)
	}

	// Mismo writer para stdout y stderr que el lanzamiento directo: el log del
	// juego se lee por offset desde el frontend y no debe cambiar de formato.
	out := NewLog4j2XMLWriter(logFile)
	cmd.Stdout = out
	cmd.Stderr = out
	cmd.Dir = workDir

	setDetachedAttr(cmd)
	if err := cmd.Start(); err != nil {
		logFile.Close()
		return nil, nil, nil, fmt.Errorf("cannot start StepRuntime process: %w", err)
	}

	// StepRuntime ejecuta execv(): el PID devuelto es el del JVM, así que
	// KillTree y waitForExit siguen funcionando sin cambios.
	return cmd, logFile, out, nil
}

// jreLibraryDirs devuelve todas las carpetas del JRE que contienen .so
// propios. Se recorre el árbol completo en vez de una lista fija de rutas:
// cada binpack (Pojav, OpenJDK de Zalith, futuras versiones) coloca libjvm en
// lib/server, lib/aarch64/server, lib/jli… y una lista cerrada se queda corta.
func jreLibraryDirs(jreHome string) []string {
	libRoot := filepath.Join(jreHome, "lib")
	if info, err := os.Stat(libRoot); err != nil || !info.IsDir() {
		libRoot = jreHome
	}
	seen := map[string]bool{}
	var dirs []string
	_ = filepath.WalkDir(libRoot, func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil || entry == nil || !entry.IsDir() {
			return nil
		}
		matches, _ := filepath.Glob(filepath.Join(path, "*.so"))
		if len(matches) == 0 || seen[path] {
			return nil
		}
		seen[path] = true
		dirs = append(dirs, path)
		return nil
	})
	return dirs
}

// jreMajor lee JAVA_VERSION del archivo release del JRE para decidir si hay
// que añadir --add-opens (Java 9+) o no (Java 8 no los entiende).
func jreMajor(jreHome string) int {
	data, err := os.ReadFile(filepath.Join(jreHome, "release"))
	if err != nil {
		return 8
	}
	for _, line := range strings.Split(string(data), "\n") {
		if !strings.HasPrefix(line, "JAVA_VERSION=") {
			continue
		}
		value := strings.Trim(strings.TrimPrefix(line, "JAVA_VERSION="), `"'`)
		parts := strings.Split(value, ".")
		if len(parts) > 0 && parts[0] == "1" && len(parts) > 1 {
			return atoiSafe(parts[1])
		}
		return atoiSafe(parts[0])
	}
	return 8
}

// isLegacyMinecraft indica si la versión usa shaders GLSL 120 con texture2D
// (hasta 1.16.5). GL4ES debe reescribirlos a #version 100 porque el driver
// ES 3.x rechaza texture2D; en 1.17+ los core shaders son GLSL 150 y ese
// backport los rompería.
func isLegacyMinecraft(version string) bool {
	parts := strings.Split(strings.TrimSpace(version), ".")
	if len(parts) < 2 || parts[0] != "1" {
		return false
	}
	minor, err := strconv.Atoi(parts[1])
	return err == nil && minor <= 16
}

// needsModernGraphics indica si la versión pide capacidades que GL4ES sobre
// GLES 2.0 no ofrece. 1.21.11 añadió uniform buffers y glBufferStorage y
// falla con «OpenGL error 1280» en createBuffer sobre el wrapper GL 2.1 de
// GL4ES 1.1.5; desde 26.1 además cambia la pila LWJGL. El perfil automático
// usa Zink (OSMesa sobre Vulkan) para esas versiones; el usuario puede
// forzar GL4ES desde Ajustes si el dispositivo no tiene Vulkan.
func needsModernGraphics(version string) bool {
	parts := strings.Split(strings.TrimSpace(version), ".")
	if len(parts) < 2 {
		return false
	}
	major, err := strconv.Atoi(parts[0])
	if err != nil {
		return false
	}
	if major > 1 {
		return true
	}
	minor, err := strconv.Atoi(parts[1])
	if err != nil {
		return false
	}
	if minor < 21 {
		return false
	}
	if minor > 21 {
		return true
	}
	if len(parts) < 3 {
		return false
	}
	return atoiSafe(parts[2]) >= 5
}

// atoiSafe lee el número inicial de la versión. Los builds de Java pueden
// traer sufijos como "25-ea" o "25+36"; si se pasara la cadena entera a
// Atoi, fallaría y se asumiría Java 8 (y con él el guardián que rompe JDK 24+).
func atoiSafe(value string) int {
	digits := 0
	for digits < len(value) && value[digits] >= '0' && value[digits] <= '9' {
		digits++
	}
	if digits == 0 {
		return 8
	}
	n, err := strconv.Atoi(value[:digits])
	if err != nil {
		return 8
	}
	return n
}

// launchViaJLI prepara el classpath y el entorno igual que el CLI, pero lanza
// la JVM con fork + JLI_Launch porque Android no permite execve desde datos.
func launchViaJLI(
	javaPath, mainClass, workDir, logPath, logDir string,
	jvmArgs, gameArgs []string,
	extraEnv map[string]string,
	jarsDir, nativesDir, renderer, lwjglStack, runtimeDir string,
	mcVersion string,
) (*exec.Cmd, *os.File, *Log4j2XMLWriter, error) {
	session := startStepRuntimeSession(logDir, runtime.GOOS == "android")
	started := false
	defer func() {
		if started {
			session.Close("la JVM arrancó sin fallo inmediato y siguió ejecutándose")
			return
		}
		session.Close("el arranque falló; el motivo está en las líneas ERROR de arriba")
	}()
	// Se registra después del cierre para que, al ejecutarse los diferidos en
	// orden inverso, la duración se escriba antes de cerrar el archivo.
	defer session.Stage("total")()
	// La salida del juego va al registro del juego (es el que ve el panel en
	// vivo y el que analiza los crashes); la salida nativa/arranque va al
	// .jvm.log. Este archivo solo cuenta la historia del motor.
	session.Event("session", "Salida del juego: %s", logPath)
	// Diagnóstico de permisos: Android solo deja ejecutar/cargar código desde
	// la carpeta privada de la app. Si el JRE acabó en el almacenamiento
	// compartido, aquí queda dicho antes de que falle el enlazador.
	privateRoot := utils.PrivateExecRoot()
	switch {
	case privateRoot == "":
		session.Error("Android no ofreció ninguna carpeta privada ejecutable; Java no podrá arrancar")
	case utils.InsidePrivateRoot(javaPath):
		session.Event("permisos", "Java en la carpeta privada de la app: %s", privateRoot)
	default:
		session.Warn("Java fuera de la carpeta privada (%s): Android no lo puede ejecutar desde almacenamiento compartido", filepath.Dir(filepath.Dir(javaPath)))
	}
	// Log4j resuelve logs/latest.log contra user.dir y RandomAccessFile no
	// crea directorios: la carpeta debe existir antes de abrir el archivo.
	_ = os.MkdirAll(filepath.Join(workDir, "logs"), 0755)

	// El Java lo elige y descarga el launcher (Ajustes > Juego > Java,
	// proveedor Pojav/OpenJDK para Android). El JRE integrado es solo un
	// respaldo si no hay ninguno configurado todavía.
	base := filepath.Dir(nativesDir)
	// La pila LWJGL se deduce del classpath del juego, no de una lista de
	// versiones: 1.17-1.21 usan 3.2.x/3.3.x (pila 3.3.3 del motor), 26.1/26.2
	// traen 3.4.1 y 26.3 añade lwjgl-sdl. El motor guarda una segunda pila
	// (lwjgl34/natives34) con GLFW 3.4.1 parcheado para no mezclar APIs.
	stack := resolveLwjglStack(stepRuntimeClasspath(jvmArgs), lwjglStack)
	// Ajuste manual de Ajustes > Juego > Gráficos: permite probar una versión
	// con la pila contraria cuando la detección por classpath no acierta.
	switch lwjglStack {
	case "lwjgl33":
		session.Event("lwjgl", "pila LWJGL 3.3.3 forzada desde Ajustes")
	case "lwjgl34":
		session.Event("lwjgl", "pila LWJGL 3.4.x forzada desde Ajustes")
	}
	// natives/ conserva GL4ES, ANGLE, OSMesa y libpojavex; la pila 3.4 solo
	// cambia los .so propios de LWJGL (natives34/), así que ambas carpetas
	// deben seguir en la ruta de búsqueda del enlazador.
	rendererNativesDir := nativesDir
	patchedJar := "pojav-patched.jar"
	if stack == stackLwjgl34 {
		altJars := filepath.Join(base, "lwjgl34")
		altNatives := filepath.Join(base, "natives34")
		if isRegularFile(filepath.Join(altJars, "lwjgl.jar")) &&
			isRegularFile(filepath.Join(altNatives, "liblwjgl.so")) {
			jarsDir = altJars
			nativesDir = altNatives
			patchedJar = "pojav-patched-341.jar"
			session.Event("lwjgl", "pila LWJGL 3.4.x (GLFW de 26.x) para esta versión")
		} else {
			session.Warn("la versión necesita LWJGL 3.4.x pero el motor no trae lwjgl34/natives34; se usa la pila 3.3.3")
		}
	}
	bundledJava := filepath.Join(base, "jre", "bin", "java")
	configuredHome := filepath.Dir(filepath.Dir(javaPath))
	configuredMajor := jreMajor(configuredHome)
	if isRegularFile(javaPath) && configuredMajor >= 9 {
		session.Event("jre", "OpenJDK %d · %s", configuredMajor, configuredHome)
	} else if isRegularFile(bundledJava) {
		// El JRE 8 de Zalith se cae en JNI_CreateJavaVM en Android: se sustituye
		// por el JRE 17 de Pojav hasta que se instale el proveedor.
		if configuredMajor == 8 {
			session.Warn("el Java configurado es la versión 8 (incompatible en Android); se usa el JRE 17 integrado")
		} else {
			session.Warn("no hay Java configurado; se usa el JRE integrado")
		}
		javaPath = bundledJava
	} else if isRegularFile(javaPath) {
		session.Event("jre", "OpenJDK %d · %s", configuredMajor, configuredHome)
	} else {
		session.Error("No hay ningún Java instalado en %s", javaPath)
		return nil, nil, nil, fmt.Errorf("no hay JRE disponible: %s", javaPath)
	}
	session.Event("jre", "Ejecutable: %s", javaPath)
	if nativesDir != "" {
		session.Event("natives", "Bibliotecas nativas del juego: %s", nativesDir)
	}
	if rendererNativesDir != "" && rendererNativesDir != nativesDir {
		session.Event("natives", "Bibliotecas de render del motor: %s", rendererNativesDir)
	}
	jreHome := filepath.Dir(filepath.Dir(javaPath))
	jreLibs := jreLibraryDirs(jreHome)
	jreLibPath := strings.Join(jreLibs, ":")

	merged := stepRuntimeClasspath(jvmArgs)
	pojavJars := 0
	if jarsDir != "" {
		parts := []string{}
		classesJar := filepath.Join(base, "classes", patchedJar)
		if isRegularFile(classesJar) {
			parts = append(parts, classesJar)
		}
		jars, _ := filepath.Glob(filepath.Join(jarsDir, "*.jar"))
		sort.Strings(jars)
		pojavJars = len(jars)
		parts = append(parts, jars...)
		if merged != "" {
			parts = append(parts, merged)
		}
		merged = strings.Join(parts, ":")
	}
	launcherEntries := 0
	if classpath := stepRuntimeClasspath(jvmArgs); classpath != "" {
		launcherEntries = len(strings.Split(classpath, ":"))
	}
	session.Event("classpath", "%d entradas del launcher + %d JAR del motor", launcherEntries, pojavJars)
	// 26.1/26.2 usan LWJGL 3.4.1 con GLFW; 26.3 cambia a SDL3. MainActivity
	// ya ha inicializado el puente Java antes de mostrar la Surface (marcador
	// sdl.enabled), y aquí se le pasa la biblioteca GL del perfil resuelto.
	usesSDL := classpathUsesSDL(stepRuntimeClasspath(jvmArgs))
	if usesSDL {
		session.Event("graphics", "esta versión abre la ventana con SDL3; puente Java inicializado antes del lanzamiento")
	}

	allJvm := make([]string, 0, len(jvmArgs)+3)
	replaced := false
	for i := 0; i < len(jvmArgs); i++ {
		arg := jvmArgs[i]
		if (arg == "-cp" || arg == "--class-path") && i+1 < len(jvmArgs) {
			allJvm = append(allJvm, arg, merged)
			i++
			replaced = true
			continue
		}
		// El JRE carga sus propios .so (libnet.so, libnio.so…) desde
		// java.library.path, no solo desde el namespace del linker.
		//
		// En Android se SUSTITUYE la ruta del juego por la del motor, no se
		// añade: los natives que extrae Mojang son binarios de escritorio
		// (x86_64) y LWJGL2 en 1.7.10 deja un liblwjgl.so incompatible que,
		// al ir antes en la ruta, LWJGL3/lwjglx cargaba y el juego moría. Los
		// natives buenos (LWJGL3, OpenAL, Freetype, GL4ES) son los del motor.
		if strings.HasPrefix(arg, "-Djava.library.path=") {
			extra := jreLibPath
			for _, dir := range []string{nativesDir, rendererNativesDir} {
				if dir == "" || strings.Contains(":"+extra+":", ":"+dir+":") {
					continue
				}
				extra += ":" + dir
			}
			arg = "-Djava.library.path=" + extra
			session.Event("jre", "java.library.path: %d dirs del JRE + natives del motor", len(strings.Split(extra, ":")))
		}

		// En Android el proceso ya tiene mapeado el espacio bajo; OpenJDK 8
		// aarch64 no puede codificar compressed oops con esas bases y muere en
		// JNI_CreateJavaVM. Se limita el heap y se desactivan los punteros
		// comprimidos antes de pasar la clase principal.
		if strings.HasPrefix(arg, "-Xmx") || strings.HasPrefix(arg, "-Xms") {
			if megabytes, err := strconv.Atoi(strings.TrimSuffix(arg[4:], "M")); err == nil {
				limit := 1024
				if strings.HasPrefix(arg, "-Xms") {
					limit = 64
				}
				if megabytes > limit {
					arg = arg[:4] + strconv.Itoa(limit) + "M"
					log.Printf("[StepRuntime] heap ajustado: %s", arg)
				}
			}
		}
		allJvm = append(allJvm, arg)
	}
	if !replaced {
		allJvm = append(allJvm, "-cp", merged)
	}
	allJvm = append(allJvm,
		"-XX:-UseCompressedOops",
		"-XX:-UseCompressedClassPointers",
		mainClass)

	// Perfil gráfico Android: el equivalente a src/graphics.c del motor.
	pojav, glES, driver := "opengles2", "2", ""
	// glLibrary es la biblioteca GL que LWJGL abre con
	// -Dorg.lwjgl.opengl.libname. Casi siempre se deduce del renderer de
	// Pojav, pero MobileGlues necesita un nombre distinto al del puente.
	glLibrary := ""
	// mgDir solo se rellena con el perfil MobileGlues: es su carpeta de
	// configuración y registros, separada del resto del motor.
	mgDir := ""
	switch renderer {
	case "auto":
		if needsModernGraphics(mcVersion) {
			// GL4ES 1.1.5 solo expone GL 2.1: no hay UBO, glBufferStorage ni
			// VAOs de core, y 1.21.11 falla en createBuffer con GL_INVALID_ENUM.
			// Zink traduce ese GL moderno a Vulkan sobre OSMesa; el usuario
			// puede forzar GL4ES desde Ajustes si su GPU no tiene Vulkan.
			pojav, glES = "vulkan_zink", "3"
			driver = "zink"
			session.Event("graphics", "Perfil automático elevado a Zink (OSMesa) para %s: GL4ES no ofrece UBO ni glBufferStorage", mcVersion)
		}
	case "gles3":
		// "opengles3_ltw" exige POJAVEXEC_EGL=libltw.so (ANGLE con loader
		// propio), que no se empaqueta todavía: se usa GL4ES sobre GLES3 del
		// sistema, que no necesita bibliotecas extra.
		pojav, glES = "opengles3", "3"
	case "mobileglues":
		// MobileGlues traduce el GL de escritorio (4.x) al GLES 3.x del
		// sistema y exporta su propio EGL. El puente debe crear un contexto
		// de escritorio (EGL_OPENGL_API), igual que el renderer LTW de Pojav;
		// LWJGL carga libmobileglues.so directamente como biblioteca GL.
		pojav, glES = "opengles3_desktopgl", "3"
		glLibrary = "libmobileglues.so"
		// Fuera de stepruntime/: el extractor borra esa carpeta entera al
		// cambiar de versión y se llevaría por delante config y caché de
		// shaders de MobileGlues.
		mgDir = filepath.Join(filepath.Dir(base), "mobileglues")
	case "zink", "freedreno", "panfrost":
		pojav, glES = "vulkan_zink", "3"
		if renderer == "panfrost" {
			driver = "panfrost"
		} else {
			driver = "zink"
		}
	case "virgl":
		// No se empaqueta el backend virgl, y pojavInitOpenGL no reconoce
		// "virgl" (dejaría el puente GL sin inicializar y reventaría en
		// br_init): se usa GL4ES sobre GLES2.
		pojav, glES = "opengles2", "2"
	}
	if glLibrary == "" {
		glLibrary = rendererLibrary(pojav)
	}
	// Propiedades que Pojav fija antes de arrancar la JVM. Sin
	// org.lwjgl.opengl.libname, LWJGL3 intenta cargar la GL de escritorio
	// (libGL.so.1, inexistente en Android) y el juego muere antes de crear la
	// ventana; el resto adapta Freetype, Vulkan y el stub de GLFW.
	//
	// El stub de GLFW toma su tamaño inicial de glfwstub.windowWidth/Height.
	// Debe ser el Surface real (ya con el margen horizontal), no un valor
	// fijo: si no, el splash de carga nace pequeño y solo se corrige cuando
	// el juego empieza a bombear eventos.
	surfaceWidth, surfaceHeight := gameSurfaceSize()
	if surfaceWidth <= 0 || surfaceHeight <= 0 {
		surfaceWidth, surfaceHeight = 854, 480
	}
	session.Event("graphics", "Surface inicial: %dx%d px", surfaceWidth, surfaceHeight)
	// Android solo permite dlopen desde la carpeta privada de la app. Las
	// versiones modernas (26.3) traen en su version.json -Djna.tmpdir,
	// -Dorg.lwjgl.system.SharedLibraryExtractPath y -Dio.netty.native.workdir
	// apuntando a ${natives_directory}, que en Android es almacenamiento
	// compartido (/storage/emulated/0/...). JNA extrae ahí libjnidispatch y el
	// enlazador lo rechaza con "is not accessible for the namespace"; después
	// OSHI no puede leer CPU/RAM y el informe de crash se llena de errores.
	// Se redirigen a una carpeta privada y escribible del motor.
	privateTmp := filepath.Join(base, "tmp")
	for _, sub := range []string{"jna", "lwjgl", "netty", "cache"} {
		_ = os.MkdirAll(filepath.Join(privateTmp, sub), 0755)
	}
	// LWJGL busca sus .so aquí; la pila 3.3.3 debe encontrar primero los suyos
	// y, si falta alguno (GL4ES, EGL, OpenAL de render), caer a natives/.
	lwjglLibraryPath := nativesDir
	if rendererNativesDir != "" && rendererNativesDir != nativesDir {
		lwjglLibraryPath += ":" + rendererNativesDir
	}
	mainClassArg := allJvm[len(allJvm)-1]
	allJvm = allJvm[:len(allJvm)-1]
	allJvm = append(allJvm, "-Dorg.lwjgl.opengl.libname="+glLibrary)
	// La pila 3.4.1 carga el núcleo de LWJGL (liblwjgl.so) con su propio
	// dlopen cuando org.lwjgl.librarypath está definido. Ese handle no queda
	// registrado en la JVM, así que los métodos nativos de LibFFI/MemoryUtil
	// no se enlazan y Minecraft 26.x muere con UnsatisfiedLinkError en
	// FFI_TYPE_DOUBLE. Sin la propiedad, LWJGL cae a System.loadLibrary, que
	// sí registra la biblioteca; los demás módulos (OpenGL, OpenAL, GLFW)
	// siguen resolviéndose por el namespace del enlazador, que ya incluye
	// natives34 y natives (sr_update_linker_path).
	if stack != stackLwjgl34 {
		allJvm = append(allJvm, "-Dorg.lwjgl.librarypath="+lwjglLibraryPath)
	}
	allJvm = append(allJvm,
		"-Dorg.lwjgl.freetype.libname="+filepath.Join(nativesDir, "libfreetype.so"),
		"-Dorg.lwjgl.vulkan.libname=libvulkan.so",
		"-Djna.tmpdir="+filepath.Join(privateTmp, "jna"),
		"-Dorg.lwjgl.system.SharedLibraryExtractPath="+filepath.Join(privateTmp, "lwjgl"),
		"-Dio.netty.native.workdir="+filepath.Join(privateTmp, "netty"),
		// LWJGL compara el SHA1 de sus JAR con el .so que carga y avisa
		// "Incompatible Java and native library versions" cuando los nativos
		// vienen de otro build (los de Zalith sustituyen a los de Pojav). Es
		// un diagnóstico de classpath, no un fallo de carga: se desactiva para
		// no ensuciar el registro del juego.
		"-Dorg.lwjgl.util.NoChecks=true",
		"-Dglfwstub.windowWidth="+strconv.Itoa(surfaceWidth),
		"-Dglfwstub.windowHeight="+strconv.Itoa(surfaceHeight),
		"-Dglfwstub.initEgl=false",
		"-Dos.name=Linux",
		// JNA decide el binario por os.name. Como se fuerza "Linux", el JNA
		// que trae Minecraft 26 extrae del JAR su build glibc y el enlazador
		// la rechaza con «library "libc.so.6" not found»; OSHI se queda sin
		// CPU/RAM y el informe de crash se llena de errores. Pojav publica el
		// libjnidispatch de Android en jna.boot.library.path para que JNA lo
		// cargue antes de extraer nada. El motor lo despliega en natives/.
		"-Djna.boot.library.path="+filepath.Join(base, "natives"),
		"-Djdk.lang.Process.launchMechanism=FORK",
		"-Djava.io.tmpdir="+filepath.Join(privateTmp, "cache"),
		// La JVM hereda el cwd del proceso del launcher (que en Android es
		// "/"). Sin esto, log4j resuelve logs/latest.log contra la raíz y el
		// juego no encuentra su carpeta. user.dir cambia la resolución de
		// rutas relativas de Java sin tocar el cwd del proceso del launcher.
		"-Duser.dir="+workDir,
		"-Dfml.earlyprogresswindow=false",
		"-Dloader.disable_forked_guis=true",
		"-Dlog4j2.formatMsgNoLookups=true",
	)
	// Diagnóstico de caídas nativas: la JVM comparte proceso con la app, así
	// que un SIGSEGV/SIGABRT mata el launcher sin excepción de Java ni código
	// de salida. hs_err deja el hilo y la pila nativa en la misma carpeta que
	// el registro (logs/<versión>/hs_err_<pid>.log), sin necesidad de adb.
	allJvm = append(allJvm, "-XX:ErrorFile="+filepath.Join(logDir, "hs_err_%p.log"))
	// -Xlog:library=info registra cada biblioteca que la JVM abre con
	// System.loadLibrary (libpojavexec y, en la pila 3.4, liblwjgl). Es un
	// nivel barato: sirve para saber qué .so se cargó sin llenar el registro.
	if jreMajor(jreHome) >= 9 {
		allJvm = append(allJvm, "-Xlog:library=info")
	}
	// La pila 3.4.x resuelve sus módulos por dlopen (no por la JVM), así que
	// el cargador de LWJGL deja en el registro cada biblioteca que intenta
	// abrir: es la única pista cuando falta un .so del render.
	if stack == stackLwjgl34 {
		allJvm = append(allJvm, "-Dorg.lwjgl.util.DebugLoader=true")
	}
	// Si una clase intenta usar un nativo que no se enlazó, jni+resolve deja
	// en el registro el último método buscado: es la pista exacta del .so que
	// faltó, y su volumen es mínimo comparado con class+init.
	//
	// exceptions deja el tipo y el mensaje de cada excepción en cuanto se
	// lanza. En 26.x el proceso muere al rellenar la pila del
	// StackTraceElement, así que sin esto la excepción original se pierde.
	if stack == stackLwjgl34 && jreMajor(jreHome) >= 11 {
		allJvm = append(allJvm, "-Xlog:jni+resolve=debug", "-Xlog:exceptions=info")
	}
	// La pila 3.4.x no trae jemalloc para Android (Amethyst usa el asignador
	// del sistema); sin esto LWJGL intenta cargar liblwjgl_jemalloc.so, falla
	// y deja ruido en el registro.
	if stack == stackLwjgl34 {
		allJvm = append(allJvm, "-Dorg.lwjgl.system.allocator=system")
		// 26.x crea el hilo de render con la pila por defecto de la JVM. En
		// los registros, el proceso muere justo al construir un
		// StackTraceElement (initStackTraceElements), que es el síntoma de un
		// hilo que se queda sin pila al encadenar GLFW 3.4/SDL3 y el puente
		// nativo. Se sube el tamaño de los hilos nuevos; el hilo principal de
		// Android no cambia.
		allJvm = append(allJvm, "-Xss4M")
		// El GLFW 3.4.1 parcheado ejecuta GLFWErrorCallback.createPrint() en
		// su <clinit>, antes de cargar el núcleo con Library.loadNative(). Ese
		// callback inicializa LibFFI y sus nativos aún no están registrados
		// en la JVM, así que 26.x muere con UnsatisfiedLinkError en
		// FFI_TYPE_DOUBLE. El agente inicializa Library —que carga
		// libpojavexec y liblwjgl— y comprueba LibFFI en premain, antes de
		// que el juego toque ninguna clase de LWJGL.
		agentJar := filepath.Join(base, "agent", "stepagent.jar")
		if isRegularFile(agentJar) {
			allJvm = append(allJvm, "-javaagent:"+agentJar)
			session.Event("jre", "Agente de arranque LWJGL: %s", agentJar)
		} else {
			session.Warn("Falta el agente de arranque %s; 26.x puede fallar en LibFFI", agentJar)
		}
	}
	allJvm = append(allJvm, mainClassArg)
	env := make(map[string]string, len(extraEnv)+6)
	for key, value := range extraEnv {
		env[key] = value
	}
	// Mismo entorno que JREUtils.setJavaEnvironment de Pojav.
	env["JAVA_HOME"] = jreHome
	env["HOME"] = workDir
	env["TMPDIR"] = filepath.Join(privateTmp, "cache")
	env["PATH"] = filepath.Join(jreHome, "bin") + ":" + os.Getenv("PATH")
	// libpojavexec busca aquí libEGL/libOSMesa/Vulkan (render), no los módulos
	// de LWJGL: siempre apunta a la carpeta del motor, también con la pila 3.4.
	env["POJAV_NATIVEDIR"] = rendererNativesDir
	env["LIBGL_MIPMAP"] = "3"
	env["LIBGL_NOERROR"] = "1"
	env["LIBGL_NOINTOVLHACK"] = "1"
	env["LIBGL_NORMALIZE"] = "1"
	env["AWTSTUB_WIDTH"] = strconv.Itoa(surfaceWidth)
	env["AWTSTUB_HEIGHT"] = strconv.Itoa(surfaceHeight)
	env["POJAV_RENDERER"] = pojav
	env["LIBGL_ES"] = glES
	// MobileGlues se carga como EGL propio y escribe su config/log en
	// MG_DIR_PATH. La carpeta es privada y escribible, igual que el resto del
	// estado del motor.
	if mgDir != "" {
		_ = os.MkdirAll(mgDir, 0755)
		// El puente C hace dlopen con este valor y Android ignora
		// LD_LIBRARY_PATH para nombres sueltos: la ruta absoluta evita que
		// busque en /system/lib64 y no encuentre el asset extraído.
		env["POJAVEXEC_EGL"] = filepath.Join(rendererNativesDir, glLibrary)
		env["MG_DIR_PATH"] = mgDir
	}
	// SDL3 (26.3) debe cargar la misma biblioteca GL que el perfil del motor;
	// si no, abre la ventana con el GLES del sistema y el juego se queda sin
	// contexto. Con ES 3.0 se ofrece además el EGL de ANGLE cuando está
	// desplegado; con los demás perfiles SDL encuentra el EGL del sistema.
	if usesSDL {
		env["SDL_OPENGL_LIBRARY"] = filepath.Join(rendererNativesDir, glLibrary)
		if renderer == "gles3" {
			angleEGL := filepath.Join(rendererNativesDir, "libEGL_angle.so")
			if isRegularFile(angleEGL) {
				env["SDL_EGL_LIBRARY"] = angleEGL
			}
		}
		if mgDir != "" {
			// SDL3 también debe abrir el EGL de MobileGlues, no el del
			// sistema: el contexto GL y la superficie tienen que vivir en la
			// misma implementación.
			env["SDL_EGL_LIBRARY"] = filepath.Join(rendererNativesDir, glLibrary)
		}
	}
	// GL4ES anuncia GLSL ES 3.10 al driver y deja pasar texture2D de los
	// shaders #version 120 (entity_outline de 1.8.9), que el compilador ES 3.0
	// rechaza. El backport a #version 100 arregla esos shaders antiguos; en
	// 1.17+ los core shaders son GLSL 150 y el backport los rompería, así que
	// solo se activa en versiones antiguas sobre GL4ES.
	if (pojav == "opengles2" || pojav == "opengles3") && isLegacyMinecraft(mcVersion) {
		env["LIBGL_VGPU_BACKPORT"] = "1"
	}
	// pojavInitOpenGL hace strcmp(getenv("FORCE_VSYNC"), "true") sin comprobar
	// NULL: si la variable no existe, el proceso muere con SIGSEGV justo
	// después de inicializar GL4ES. Debe viajar siempre, con "true" o "false".
	env["FORCE_VSYNC"] = "false"
	// Extensiones que Minecraft 1.12.2 espera encontrar al compilar shaders.
	env["force_glsl_extensions_warn"] = "true"
	env["allow_higher_compat_version"] = "true"
	env["allow_glsl_extension_directive_midshader"] = "true"
	if driver != "" {
		env["MESA_LOADER_DRIVER_OVERRIDE"] = driver
		env["GALLIUM_DRIVER"] = driver
	}
	if renderer == "freedreno" {
		env["POJAV_LOAD_TURNIP"] = "1"
	}
	if base != "" {
		env["MESA_GLSL_CACHE_DIR"] = filepath.Join(base, "cache")
		env["VTEST_SOCKET_NAME"] = filepath.Join(base, "cache", ".virgl_test")
	}

	// Localiza libjli.so en cualquier layout de JRE Android (lib/ o
	// lib/aarch64/jli/) y prepara el namespace del linker.
	jliPath := locateJli(jreHome)
	if jliPath == "" {
		session.Error("No se encontró libjli.so dentro del Java instalado: %s", jreHome)
		return nil, nil, nil, fmt.Errorf("no se encontró libjli.so en %s", jreHome)
	}

	// Java 9+ necesita abrir paquetes para Minecraft 1.12.2; Java 8 no
	// entiende --add-opens y abortaría con "Unrecognized option".
	if major := jreMajor(jreHome); major >= 9 {
		mainClassArg := allJvm[len(allJvm)-1]
		allJvm = allJvm[:len(allJvm)-1]
		for _, pkg := range []string{
			"java.base/java.lang", "java.base/java.util", "java.base/java.io",
			"java.base/java.net", "java.base/java.nio", "java.base/sun.nio.ch",
			"java.base/java.util.concurrent", "java.base/java.util.concurrent.atomic",
			"java.base/java.lang.reflect", "java.base/java.text",
			"java.desktop/java.awt.font", "java.desktop/sun.awt",
			"java.desktop/sun.java2d",
		} {
			allJvm = append(allJvm, "--add-opens="+pkg+"=ALL-UNNAMED")
		}
		// La JVM comparte proceso con la app. El guardián convierte el
		// System.exit() de Minecraft (cerrar o crashear) en una excepción:
		// la JVM termina ordenada y el launcher sigue vivo para volver al
		// menú. Va en el bootclasspath porque System carga el SecurityManager
		// desde el cargador de arranque.
		//
		// JEP 486: desde JDK 24 el SecurityManager está eliminado y cualquier
		// valor de -Djava.security.manager distinto de "disallow" aborta la VM
		// antes de ejecutar main ("Enabling a Security Manager is not
		// supported"). En esas versiones no se puede instalar el guardián; se
		// avisa en la sesión en vez de matar el arranque.
		if major >= 24 {
			session.Warn("Java %d eliminó el SecurityManager (JEP 486): sin guardián de salida; cerrar el juego cerrará la app", major)
		} else if guardJar := filepath.Join(base, "classes", "exit-guard.jar"); isRegularFile(guardJar) {
			allJvm = append(allJvm,
				"-Xbootclasspath/a:"+guardJar,
				"-Djava.security.manager=steplauncher.runtime.ExitGuard",
			)
			session.Event("jre", "guardián de salida activo: la app sobrevive al cierre del juego")
		} else {
			session.Warn("sin exit-guard.jar: un System.exit() del juego cerrará el launcher")
		}
		allJvm = append(allJvm, mainClassArg)
		session.Event("jre", "Java %d: --add-opens aplicados", major)
	}

	libsDir := jreLibPath
	// La pila 3.4 cambia nativesDir a natives34, pero libpojavexec y los .so de
	// render (GL4ES, ANGLE, OSMesa) siguen en natives. Ambas carpetas deben
	// entrar en la precarga: si solo va natives34, sr_load_engine no encuentra
	// libpojavexec y el namespace del cargador queda sin actualizar.
	for _, dir := range []string{nativesDir, rendererNativesDir} {
		if dir == "" || strings.Contains(":"+libsDir+":", ":"+dir+":") {
			continue
		}
		libsDir += ":" + dir
	}

	session.Event("graphics", "%s · %s", rendererLabel(pojav), filepath.Base(jliPath))

	// libpojavexec debe ser siempre el del motor (natives/), no el primero que
	// aparezca en la ruta de búsqueda: si el JRE o un resto de otra versión
	// deja una copia sin linker_ns_load, el namespace del cargador no se crea.
	pojavexecPath := filepath.Join(base, "natives", "libpojavexec.so")
	if !isRegularFile(pojavexecPath) {
		pojavexecPath = findPojavexec(libsDir)
	}
	if pojavexecPath == "" {
		session.Error("No se encontró libpojavexec.so en %s", libsDir)
		return nil, nil, nil, fmt.Errorf("no se encontró libpojavexec.so en %s", libsDir)
	}
	session.Event("natives", "Puente JNI: %s", pojavexecPath)

	// El registro del juego y el nativo se abren antes de lanzar: la salida
	// de la JVM llega por un pipe y el writer decide a cuál va cada línea.
	if err := os.MkdirAll(filepath.Dir(logPath), 0755); err != nil {
		session.Error("No se pudo crear la carpeta del registro del juego: %v", err)
		return nil, nil, nil, err
	}
	logFile, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		session.Error("No se pudo escribir el registro del juego en %s: %v", logPath, err)
		return nil, nil, nil, fmt.Errorf("no se pudo escribir el registro del juego en %s: %w (revisa los permisos y el espacio libre del directorio de trabajo)", logPath, err)
	}
	jvmFile, jvmPath := session.JVMLog()
	if jvmFile != nil {
		session.Event("session", "Salida nativa/JVM: %s", jvmPath)
	} else if jvmPath != "" {
		session.Warn("No se pudo escribir el registro nativo en %s", jvmPath)
	}
	out := NewRuntimeOutputWriter(logFile, jvmFile)

	reader, writer, err := os.Pipe()
	if err != nil {
		logFile.Close()
		if jvmFile != nil {
			jvmFile.Close()
		}
		session.Error("No se pudo crear el pipe de salida de la JVM: %v", err)
		return nil, nil, nil, fmt.Errorf("no se pudo crear el pipe de salida de la JVM: %w", err)
	}
	out.StartConsuming(reader)

	pid, err := launchStepRuntimeJVM(javaPath, allJvm, gameArgs, workDir, libsDir, jliPath, pojavexecPath, env, writer)
	if err != nil {
		reader.Close()
		writer.Close()
		_ = out.Close()
		logFile.Close()
		session.Error("%v", err)
		return nil, nil, nil, err
	}

	fullArgs := append([]string{javaPath}, allJvm...)
	fullArgs = append(fullArgs, gameArgs...)
	cmd := &exec.Cmd{Path: javaPath, Args: fullArgs, Dir: workDir, Stdout: out, Stderr: out}
	process, err := os.FindProcess(pid)
	if err != nil {
		logFile.Close()
		_ = out.Close()
		return nil, nil, nil, fmt.Errorf("no se pudo tomar el proceso %d: %w", pid, err)
	}
	cmd.Process = process
	started = true
	log.Printf("[StepRuntime] JVM lanzada con fork+JLI: pid=%d, %d argumentos, renderer=%s",
		pid, len(fullArgs), pojav)
	return cmd, logFile, out, nil
}

func stepRuntimeClasspath(jvmArgs []string) string {
	for i, arg := range jvmArgs {
		if (arg == "-cp" || arg == "-classpath") && i+1 < len(jvmArgs) {
			return jvmArgs[i+1]
		}
	}
	return ""
}

// classpathUsesSDL indica si la versión trae la pila SDL3 de LWJGL 3.4+.
// Minecraft cambió a SDL en la serie 26.x; el motor Android sigue en GLFW.
func classpathUsesSDL(classpath string) bool {
	return strings.Contains(classpath, "lwjgl-sdl")
}

// lwjglStack identifica la pila LWJGL que necesita el juego.
type lwjglStack int

const (
	stackLwjgl33 lwjglStack = iota
	stackLwjgl34
)

// detectLwjglStack deduce la pila del classpath del juego, sin listas por
// versión de Minecraft: lwjgl-sdl (26.3) o un artefacto org.lwjgl:lwjgl 3.4+
// piden la pila 3.4.x; el resto sigue con la 3.3.3.
func detectLwjglStack(classpath string) lwjglStack {
	if classpathUsesSDL(classpath) || lwjglMinorVersion(classpath) >= 4 {
		return stackLwjgl34
	}
	return stackLwjgl33
}

// resolveLwjglStack combina la detección por classpath con el ajuste manual
// de Ajustes > Juego > Gráficos: "lwjgl33"/"lwjgl34" fuerzan la pila y
// cualquier otro valor (incluido "auto") deja mandar al classpath.
func resolveLwjglStack(classpath, forced string) lwjglStack {
	switch forced {
	case "lwjgl33":
		return stackLwjgl33
	case "lwjgl34":
		return stackLwjgl34
	}
	return detectLwjglStack(classpath)
}

// lwjglMinorVersion devuelve el minor de la mayor versión de LWJGL presente
// en el classpath (3.2.2 -> 2, 3.4.1 -> 4). Ignora los módulos (lwjgl-glfw,
// lwjgl-freetype…) y devuelve 0 si no encuentra el artefacto core.
func lwjglMinorVersion(classpath string) int {
	best := 0
	for _, entry := range strings.Split(classpath, ":") {
		entry = strings.ReplaceAll(entry, "\\", "/")
		parts := strings.Split(entry, "/")
		for i := 0; i+1 < len(parts); i++ {
			if parts[i] != "lwjgl" {
				continue
			}
			if minor := semverMinor(parts[i+1]); minor > best {
				best = minor
			}
		}
		name := parts[len(parts)-1]
		if strings.HasPrefix(name, "lwjgl-") && strings.HasSuffix(name, ".jar") {
			version := strings.TrimSuffix(strings.TrimPrefix(name, "lwjgl-"), ".jar")
			if minor := semverMinor(version); minor > best {
				best = minor
			}
		}
	}
	return best
}

// semverMinor extrae el minor de una versión "3.4.1" (4). Devuelve 0 para
// mayores anteriores a 3 o para nombres que no empiezan por número
// (lwjgl-glfw-3.4.1.jar); para mayores posteriores devuelve un valor alto.
func semverMinor(version string) int {
	fields := strings.SplitN(version, ".", 3)
	if len(fields) < 2 {
		return 0
	}
	major, err := strconv.Atoi(fields[0])
	if err != nil || major < 3 {
		return 0
	}
	if major > 3 {
		return 99
	}
	minor, err := strconv.Atoi(fields[1])
	if err != nil {
		return 0
	}
	return minor
}

// rendererLibrary traduce el perfil de StepRuntime al nombre de la biblioteca
// GL que LWJGL3 debe abrir. Es la misma tabla que JREUtils.loadGraphicsLibrary
// de Pojav.
func rendererLibrary(pojav string) string {
	if pojav == "vulkan_zink" {
		return "libOSMesa.so"
	}
	return "libgl4es_114.so"
}

// rendererLabel describe el perfil gráfico en lenguaje llano para el registro
// del motor.
func rendererLabel(pojav string) string {
	switch pojav {
	case "opengles2":
		return "GL4ES sobre OpenGL ES 2.0"
	case "opengles3":
		return "GL4ES sobre OpenGL ES 3.0"
	case "opengles3_desktopgl":
		return "MobileGlues (GL de escritorio sobre OpenGL ES 3.x)"
	case "vulkan_zink":
		return "Zink (Vulkan) sobre OpenGL ES 3.0"
	}
	return pojav
}
