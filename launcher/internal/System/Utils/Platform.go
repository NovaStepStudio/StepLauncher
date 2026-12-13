package utils

import "StepLauncher/internal/System/Platform"

func OsName() string { return platform.OsName() }
func OsArch() string { return platform.OsArch() }
func OsKey() string  { return platform.OsKey() }

func NativeClassifier() string                   { return platform.NativeClassifier() }
func NativeClassifierFor(os, arch string) string { return platform.NativeClassifierFor(os, arch) }

// NativeClassifierCandidatesFor devuelve los clasificadores nativos aplicables
// a un SO/arquitectura, del más específico al genérico.
func NativeClassifierCandidatesFor(os, arch string) []string {
	return platform.NativeClassifierCandidatesFor(os, arch)
}

// NativeClassifierCandidates devuelve los clasificadores nativos aplicables,
// del más específico al genérico del SO.
func NativeClassifierCandidates() []string {
	return platform.NativeClassifierCandidatesFor(OsName(), OsArch())
}
