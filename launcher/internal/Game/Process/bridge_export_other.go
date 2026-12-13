//go:build !android || !cgo

package process

// SetPojavexecPath no hace nada fuera de Android con cgo.
func SetPojavexecPath(path string) {}
