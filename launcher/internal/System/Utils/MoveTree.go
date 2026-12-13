package utils

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// MoveProgress describe el avance de un movimiento de directorios. El backend
// lo emite al frontend para alimentar la pausa del bootstrap.
type MoveProgress struct {
	Phase        string `json:"phase"`
	Percent      int    `json:"percent"`
	MovedBytes   int64  `json:"movedBytes"`
	TotalBytes   int64  `json:"totalBytes"`
	MovedEntries int    `json:"movedEntries"`
	TotalEntries int    `json:"totalEntries"`
}

// MoveDirectoryContents mueve TODO el contenido de src dentro de dst y, si
// todo sale bien, borra la carpeta vieja. Mantiene la estructura de carpetas
// y funciona también entre sistemas de archivos distintos (p. ej. microSD):
// primero intenta os.Rename (instantáneo) y, si falla, copia y borra.
//
// No se usan cerrojos aquí: el trabajo se hace en una goroutine del binding y
// el progreso se entrega por callback sin retener nada.
func MoveDirectoryContents(src, dst string, report func(MoveProgress)) error {
	src = filepath.Clean(src)
	dst = filepath.Clean(dst)

	if err := validateMoveRoots(src, dst); err != nil {
		return err
	}
	if _, err := os.Stat(src); err != nil {
		return fmt.Errorf("no se puede leer la carpeta actual: %w", err)
	}
	if err := os.MkdirAll(dst, 0755); err != nil {
		return fmt.Errorf("no se puede crear la carpeta destino: %w", err)
	}

	totalBytes, totalEntries := measureTree(src)
	state := &moveState{
		totalBytes:   totalBytes,
		totalEntries: totalEntries,
		report:       report,
	}
	if state.totalEntries == 0 {
		state.totalEntries = 1
	}
	state.emit("Preparando la carpeta destino…")

	entries, err := os.ReadDir(src)
	if err != nil {
		return fmt.Errorf("no se puede enumerar la carpeta actual: %w", err)
	}
	for _, entry := range entries {
		from := filepath.Join(src, entry.Name())
		to := filepath.Join(dst, entry.Name())
		if err := moveEntry(from, to, state); err != nil {
			return err
		}
	}

	state.emit("Limpiando la carpeta anterior…")
	if err := os.RemoveAll(src); err != nil {
		return fmt.Errorf("no se pudo borrar la carpeta anterior: %w", err)
	}
	state.finish()
	return nil
}

type moveState struct {
	totalBytes   int64
	totalEntries int
	movedBytes   int64
	movedEntries int
	lastPercent  int
	report       func(MoveProgress)
}

// emit avisa solo cuando cambia el porcentaje (o al terminar) para no
// inundar el frontend con eventos durante una copia larga.
func (s *moveState) emit(phase string) {
	percent := 0
	if s.totalBytes > 0 {
		percent = int(s.movedBytes * 100 / s.totalBytes)
	} else {
		percent = int(int64(s.movedEntries) * 100 / int64(s.totalEntries))
	}
	if percent > 100 {
		percent = 100
	}
	if percent == s.lastPercent && phase == "" {
		return
	}
	s.lastPercent = percent
	if s.report == nil {
		return
	}
	if phase == "" {
		phase = "Moviendo archivos…"
	}
	s.report(MoveProgress{
		Phase:        phase,
		Percent:      percent,
		MovedBytes:   s.movedBytes,
		TotalBytes:   s.totalBytes,
		MovedEntries: s.movedEntries,
		TotalEntries: s.totalEntries,
	})
}

func (s *moveState) add(bytes int64, entries int) {
	s.movedBytes += bytes
	s.movedEntries += entries
	s.emit("")
}

func (s *moveState) finish() {
	s.movedBytes = s.totalBytes
	s.movedEntries = s.totalEntries
	s.emit("Carpeta lista")
}

// validateMoveRoots evita casos peligrosos: raíces del sistema, rutas iguales
// o una dentro de la otra (borrar la vieja podría llevarse la nueva por delante).
func validateMoveRoots(src, dst string) error {
	if src == "" || dst == "" {
		return fmt.Errorf("las rutas de origen y destino no pueden estar vacías")
	}
	if src == dst {
		return fmt.Errorf("la carpeta elegida ya es la carpeta del launcher")
	}
	if isRootPath(src) || isRootPath(dst) {
		return fmt.Errorf("no se puede usar la raíz del disco como carpeta del launcher")
	}
	if isInside(src, dst) || isInside(dst, src) {
		return fmt.Errorf("la carpeta elegida no puede estar dentro de la actual ni contenerla")
	}
	return nil
}

func isRootPath(path string) bool {
	clean := filepath.Clean(path)
	if clean == string(filepath.Separator) {
		return true
	}
	volume := filepath.VolumeName(clean)
	return volume != "" && clean == volume+string(filepath.Separator)
}

func isInside(path, dir string) bool {
	rel, err := filepath.Rel(dir, path)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator))
}

// measureTree cuenta bytes y entradas antes de empezar para tener un
// porcentaje real incluso cuando la copia cruza a otro disco.
func measureTree(root string) (int64, int) {
	var bytes int64
	entries := 0
	_ = filepath.WalkDir(root, func(path string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return nil
		}
		entries++
		if info, infoErr := d.Info(); infoErr == nil {
			bytes += info.Size()
		}
		return nil
	})
	return bytes, entries
}

func moveEntry(src, dst string, state *moveState) error {
	info, err := os.Lstat(src)
	if err != nil {
		return fmt.Errorf("no se puede leer %s: %w", src, err)
	}

	if _, statErr := os.Lstat(dst); os.IsNotExist(statErr) {
		if renameErr := os.Rename(src, dst); renameErr == nil {
			state.add(sizeOf(info, src), countOf(info))
			return nil
		}
		if err := copyPath(src, dst, info); err != nil {
			return fmt.Errorf("no se pudo mover %s: %w", src, err)
		}
		if err := os.RemoveAll(src); err != nil {
			return fmt.Errorf("no se pudo limpiar %s: %w", src, err)
		}
		state.add(sizeOf(info, src), countOf(info))
		return nil
	}

	// El destino ya existe: fusionamos directorios y decidimos por archivo.
	if info.IsDir() {
		dstInfo, statErr := os.Stat(dst)
		if statErr != nil || !dstInfo.IsDir() {
			return fmt.Errorf("no se puede fusionar %s: el destino no es una carpeta", src)
		}
		children, err := os.ReadDir(src)
		if err != nil {
			return fmt.Errorf("no se puede enumerar %s: %w", src, err)
		}
		for _, child := range children {
			if err := moveEntry(filepath.Join(src, child.Name()), filepath.Join(dst, child.Name()), state); err != nil {
				return err
			}
		}
		if err := os.Remove(src); err != nil {
			return fmt.Errorf("no se pudo limpiar %s: %w", src, err)
		}
		return nil
	}

	dstInfo, err := os.Lstat(dst)
	if err != nil {
		return fmt.Errorf("no se puede leer el destino %s: %w", dst, err)
	}
	if info.IsDir() != dstInfo.IsDir() {
		return fmt.Errorf("conflicto en %s: origen y destino son de tipos distintos", filepath.Base(src))
	}
	if info.Mode()&os.ModeSymlink != 0 {
		if err := os.Remove(dst); err != nil {
			return err
		}
		target, err := os.Readlink(src)
		if err != nil {
			return err
		}
		if err := os.Symlink(target, dst); err != nil {
			return err
		}
		if err := os.Remove(src); err != nil {
			return err
		}
		state.add(0, 1)
		return nil
	}

	// Mismo archivo por contenido/tamaño, o el origen es más reciente: gana
	// el origen. Si el destino es más reciente, se conserva el destino.
	keepSource := info.Size() != dstInfo.Size() || info.ModTime().After(dstInfo.ModTime().Add(2*time.Second))
	if keepSource {
		if err := copyFileAtomic(src, dst, info); err != nil {
			return fmt.Errorf("no se pudo sobrescribir %s: %w", dst, err)
		}
	}
	if err := os.Remove(src); err != nil {
		return fmt.Errorf("no se pudo limpiar %s: %w", src, err)
	}
	state.add(sizeOf(info, src), 1)
	return nil
}

func countOf(info os.FileInfo) int {
	if info.IsDir() {
		return 0
	}
	return 1
}

func sizeOf(info os.FileInfo, path string) int64 {
	if info.IsDir() {
		return 0
	}
	if info.Mode()&os.ModeSymlink != 0 {
		return 0
	}
	if info.Size() > 0 {
		return info.Size()
	}
	if stat, err := os.Stat(path); err == nil {
		return stat.Size()
	}
	return 0
}

// copyPath copia un archivo o un árbol completo cuando os.Rename no puede
// usarse (distinto sistema de archivos, típico al mover a una microSD).
func copyPath(src, dst string, info os.FileInfo) error {
	if info.IsDir() {
		perm := info.Mode().Perm()
		if perm&0200 == 0 {
			perm = 0755
		}
		if err := os.MkdirAll(dst, perm); err != nil {
			return err
		}
		children, err := os.ReadDir(src)
		if err != nil {
			return err
		}
		for _, child := range children {
			childInfo, err := os.Lstat(filepath.Join(src, child.Name()))
			if err != nil {
				return err
			}
			if err := copyPath(filepath.Join(src, child.Name()), filepath.Join(dst, child.Name()), childInfo); err != nil {
				return err
			}
		}
		return nil
	}
	if info.Mode()&os.ModeSymlink != 0 {
		target, err := os.Readlink(src)
		if err != nil {
			return err
		}
		return os.Symlink(target, dst)
	}
	return copyFileAtomic(src, dst, info)
}

// copyFileAtomic escribe primero un temporal junto al destino y lo renombra,
// para que un corte durante la copia no deje un archivo a medias.
func copyFileAtomic(src, dst string, info os.FileInfo) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()

	if err := os.MkdirAll(filepath.Dir(dst), 0755); err != nil {
		return err
	}
	tmp := dst + ".steplauncher-tmp"
	out, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, info.Mode().Perm())
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(out, in)
	closeErr := out.Close()
	if copyErr != nil {
		_ = os.Remove(tmp)
		return copyErr
	}
	if closeErr != nil {
		_ = os.Remove(tmp)
		return closeErr
	}
	return os.Rename(tmp, dst)
}
