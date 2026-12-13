//go:build !android || !cgo

package process

// gameSurfaceSize no aplica fuera de Android: el motor StepRuntime solo se
// activa allí y el lanzamiento de escritorio no usa el stub de GLFW.
func gameSurfaceSize() (int, int) {
	return 0, 0
}
