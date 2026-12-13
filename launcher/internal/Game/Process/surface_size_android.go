//go:build android && cgo

package process

// gameSurfaceSize devuelve el tamaño de la ventana nativa del juego ya
// registrada por MainActivity. En Android se consulta al ANativeWindow para
// que la JVM arranque con el viewport definitivo (margen incluido).
func gameSurfaceSize() (int, int) {
	return GameSurfaceSize()
}
