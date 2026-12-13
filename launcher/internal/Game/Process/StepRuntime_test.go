package process

import "testing"

// El perfil automático debe subir a ES 3.0 justo donde GL4ES/GLES2 deja de
// bastar: 1.21.11 (OpenGL error 1280) y las versiones 26.x.
func TestNeedsModernGraphics(t *testing.T) {
	casos := []struct {
		version string
		quiero  bool
	}{
		{"1.16.5", false},
		{"1.21.4", false},
		{"1.21.5", true},
		{"1.21.11", true},
		{"26.1.2", true},
		{"26.3", true},
		{"", false},
		{"desconocida", false},
	}

	for _, caso := range casos {
		if got := needsModernGraphics(caso.version); got != caso.quiero {
			t.Errorf("needsModernGraphics(%q) = %v; se esperaba %v", caso.version, got, caso.quiero)
		}
	}
}

// El backport de GL4ES a #version 100 solo debe activarse en versiones que
// usan shaders GLSL 120 (hasta 1.16.5); en 1.17+ y en versiones modernas como
// 26.3 rompería los core shaders.
func TestIsLegacyMinecraft(t *testing.T) {
	casos := []struct {
		version string
		quiero  bool
	}{
		{"1.7.10", true},
		{"1.8.9", true},
		{"1.8.9-forge1.8.9-11.15.1.2318", true},
		{"1.12.2", true},
		{"1.16.5", true},
		{"1.17", false},
		{"1.20.1", false},
		{"1.21.2", false},
		{"26.3", false},
		{"25w46a", false},
		{"", false},
		{"desconocida", false},
	}

	for _, caso := range casos {
		if got := isLegacyMinecraft(caso.version); got != caso.quiero {
			t.Errorf("isLegacyMinecraft(%q) = %v; se esperaba %v", caso.version, got, caso.quiero)
		}
	}
}

// Las versiones con lwjgl-sdl (26.x) usan SDL3 y no la pila GLFW del motor.
func TestClasspathUsesSDL(t *testing.T) {
	casos := []struct {
		classpath string
		quiero    bool
	}{
		{"/juegos/libraries/org/lwjgl/lwjgl-sdl/3.4.3/lwjgl-sdl-3.4.3.jar", true},
		{"/juegos/libraries/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3.jar", false},
		{"/juegos/libraries/org/lwjgl/lwjgl/3.3.3/lwjgl-3.3.3.jar", false},
		{"", false},
	}

	for _, caso := range casos {
		if got := classpathUsesSDL(caso.classpath); got != caso.quiero {
			t.Errorf("classpathUsesSDL(%q) = %v; se esperaba %v", caso.classpath, got, caso.quiero)
		}
	}
}

// La pila se deduce de la versión de LWJGL del juego: 1.17-1.21 usan
// 3.2.x/3.3.x y 26.1+ usan 3.4.x (26.3 además con lwjgl-sdl).
func TestDetectLwjglStack(t *testing.T) {
	casos := []struct {
		classpath string
		quiero    lwjglStack
	}{
		{"/juegos/libraries/org/lwjgl/lwjgl/3.2.2/lwjgl-3.2.2.jar", stackLwjgl33},
		{"/juegos/libraries/org/lwjgl/lwjgl/3.3.3/lwjgl-3.3.3.jar", stackLwjgl33},
		{"/juegos/libraries/org/lwjgl/lwjgl/3.4.1/lwjgl-3.4.1.jar", stackLwjgl34},
		{"/juegos/libraries/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3.jar:/juegos/libraries/org/lwjgl/lwjgl-sdl/3.4.3/lwjgl-sdl-3.4.3.jar", stackLwjgl34},
		{"", stackLwjgl33},
	}

	for _, caso := range casos {
		if got := detectLwjglStack(caso.classpath); got != caso.quiero {
			t.Errorf("detectLwjglStack(%q) = %v; se esperaba %v", caso.classpath, got, caso.quiero)
		}
	}
}

// El ajuste manual de Ajustes > Juego > Gráficos manda sobre el classpath.
func TestResolveLwjglStack(t *testing.T) {
	cp33 := "/juegos/libraries/org/lwjgl/lwjgl/3.3.3/lwjgl-3.3.3.jar"
	cp34 := "/juegos/libraries/org/lwjgl/lwjgl/3.4.1/lwjgl-3.4.1.jar"
	casos := []struct {
		classpath string
		forzada   string
		quiero    lwjglStack
	}{
		{cp33, "", stackLwjgl33},
		{cp34, "", stackLwjgl34},
		{cp33, "auto", stackLwjgl33},
		{cp33, "lwjgl34", stackLwjgl34},
		{cp34, "lwjgl33", stackLwjgl33},
		{cp34, "basura", stackLwjgl34},
	}

	for _, caso := range casos {
		if got := resolveLwjglStack(caso.classpath, caso.forzada); got != caso.quiero {
			t.Errorf("resolveLwjglStack(%q, %q) = %v; se esperaba %v",
				caso.classpath, caso.forzada, got, caso.quiero)
		}
	}
}

func TestLwjglMinorVersion(t *testing.T) {
	casos := []struct {
		classpath string
		quiero    int
	}{
		{"/x/lwjgl/3.2.2/lwjgl-3.2.2.jar", 2},
		{"/x/lwjgl/3.4.1/lwjgl-3.4.1.jar", 4},
		{"/x/lwjgl-glfw/3.4.1/lwjgl-glfw-3.4.1.jar", 0},
		{"/x/lwjgl-3.4.1.jar", 4},
		{"/x/lwjgl-glfw-3.4.1.jar", 0},
		{"/x/lwjgl-freetype-3.4.1-mojang-2.15.0.3.jar", 0},
		{"/x/lwjgl/3.2.1/lwjgl-3.2.1.jar:/x/lwjgl/3.2.2/lwjgl-3.2.2.jar", 2},
		{"", 0},
	}

	for _, caso := range casos {
		if got := lwjglMinorVersion(caso.classpath); got != caso.quiero {
			t.Errorf("lwjglMinorVersion(%q) = %d; se esperaba %d", caso.classpath, got, caso.quiero)
		}
	}
}

// En escritorio el registro del motor sigue en la subcarpeta "stepruntime"
// junto al del juego; en Android comparte la carpeta de versión del juego.
func TestStepRuntimeLogDirDesktop(t *testing.T) {
	logPath := "/home/jugador/logs/game/StepLauncher-1.21.1-2026-12-06.log"
	want := "/home/jugador/logs/stepruntime"
	if got := StepRuntimeLogDir(logPath); got != want {
		t.Fatalf("StepRuntimeLogDir = %q; quiero %q", got, want)
	}
}
