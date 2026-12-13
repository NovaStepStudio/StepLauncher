//go:build android && !cgo

package process

import (
	"errors"
	"os"
)

func launchStepRuntimeJVM(javaPath string, jvmArgs, gameArgs []string,
	workDir, libsDir, jliPath, pojavexecPath string, extraEnv map[string]string, redirect *os.File) (int, error) {
	if redirect != nil {
		_ = redirect.Close()
	}
	return 0, errors.New("el lanzamiento integrado de StepRuntime necesita cgo")
}

// WarmStepRuntimeJava no aplica sin cgo.
func WarmStepRuntimeJava(javaPath, nativesDir string) error {
	return errors.New("la precarga de la JVM necesita cgo")
}

// StepRuntimeJVMCreated solo puede ser cierto en Android.
func StepRuntimeJVMCreated() bool { return false }

// findPojavexec no aplica fuera del lanzamiento Android.
func findPojavexec(string) string { return "" }
