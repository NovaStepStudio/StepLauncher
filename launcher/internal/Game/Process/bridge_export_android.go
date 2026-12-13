//go:build android && cgo

package process

/*
#include <stdlib.h>

typedef unsigned char sr_jboolean;

extern void sr_set_pojavexec_path(const char *path);
extern int sr_forward_surface(void *env, void *clazz, void *surface);
extern int sr_surface_size(int *width, int *height);
*/
import "C"

import "unsafe"

// Java_com_wails_app_WailsBridge_nativeGameSurface recibe el Surface del
// SurfaceView creado por MainActivity y se lo pasa al puente JNI de Pojav.
// Devuelve true solo si la ventana nativa quedó registrada: la actividad usa
// ese resultado para avisar al frontend de que ya puede arrancar la JVM.
//
//export Java_com_wails_app_WailsBridge_nativeGameSurface
func Java_com_wails_app_WailsBridge_nativeGameSurface(env, clazz, surface unsafe.Pointer) C.sr_jboolean {
	return C.sr_jboolean(C.sr_forward_surface(env, clazz, surface))
}

// SetPojavexecPath registra la ruta del libpojavexec.so desplegado.
func SetPojavexecPath(path string) {
	cPath := C.CString(path)
	defer C.free(unsafe.Pointer(cPath))
	C.sr_set_pojavexec_path(cPath)
}

// GameSurfaceSize devuelve el tamaño real del Surface del juego. Se usa para
// que el stub de GLFW nazca con el viewport definitivo (el splash también).
func GameSurfaceSize() (int, int) {
	var width, height C.int
	if C.sr_surface_size(&width, &height) == 0 {
		return 0, 0
	}
	return int(width), int(height)
}
