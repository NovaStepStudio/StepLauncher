package java

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"

	"github.com/ulikunitz/xz"
)

// ExtractArchive extrae un zip o tar.gz dentro de destDir. Rechaza rutas que
// escapan de la instalación y crea solo enlaces simbólicos que apuntan dentro.
func ExtractArchive(archivePath, archiveType, destDir string) error {
	switch strings.ToLower(strings.TrimSpace(archiveType)) {
	case "zip":
		return extractZip(archivePath, destDir)
	case "tar.gz", "tgz":
		return extractTarGz(archivePath, destDir)
	case "tar.xz", "txz":
		return extractTarXz(archivePath, destDir)
	default:
		return fmt.Errorf("formato de archivo no soportado: %s", archiveType)
	}
}

func extractZip(archivePath, destDir string) error {
	reader, err := zip.OpenReader(archivePath)
	if err != nil {
		return err
	}
	defer reader.Close()
	for _, file := range reader.File {
		dest, err := SafeJoin(destDir, file.Name)
		if err != nil {
			return err
		}
		mode := file.Mode()
		if mode.IsDir() {
			if err := os.MkdirAll(dest, 0755); err != nil {
				return err
			}
			continue
		}
		if mode&os.ModeSymlink != 0 {
			// El destino del enlace viene como contenido del archivo.
			src, err := file.Open()
			if err != nil {
				return err
			}
			targetBytes, readErr := io.ReadAll(io.LimitReader(src, 4096))
			src.Close()
			if readErr != nil {
				return readErr
			}
			if err := createSafeSymlink(destDir, dest, string(targetBytes)); err != nil {
				continue
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dest), 0755); err != nil {
			return err
		}
		src, err := file.Open()
		if err != nil {
			return err
		}
		perm := os.FileMode(0644)
		if mode&0111 != 0 {
			perm = 0755
		}
		out, err := os.OpenFile(dest, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, perm)
		if err != nil {
			src.Close()
			return err
		}
		_, copyErr := io.Copy(out, src)
		out.Close()
		src.Close()
		if copyErr != nil {
			return copyErr
		}
	}
	return nil
}

func extractTarGz(archivePath, destDir string) error {
	file, err := os.Open(archivePath)
	if err != nil {
		return err
	}
	defer file.Close()
	gz, err := gzip.NewReader(file)
	if err != nil {
		return err
	}
	defer gz.Close()
	return extractTarStream(tar.NewReader(gz), destDir)
}

// extractTarXz extrae un tar.xz (formato de los binpacks JRE de Android).
func extractTarXz(archivePath, destDir string) error {
	file, err := os.Open(archivePath)
	if err != nil {
		return err
	}
	defer file.Close()
	reader, err := xz.NewReader(file)
	if err != nil {
		return err
	}
	return extractTarStream(tar.NewReader(reader), destDir)
}

// extractTarStream contiene el bucle común a tar.gz y tar.xz. Las entradas
// sueltas "./" de los binpacks se omiten: no son archivos y SafeJoin las
// rechazaría por resolverse a ".".
func extractTarStream(reader *tar.Reader, destDir string) error {
	for {
		header, err := reader.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return err
		}
		if filepath.Clean(filepath.FromSlash(header.Name)) == "." {
			continue
		}
		dest, err := SafeJoin(destDir, header.Name)
		if err != nil {
			return err
		}
		switch header.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(dest, 0755); err != nil {
				return err
			}
		case tar.TypeSymlink:
			if err := createSafeSymlink(destDir, dest, header.Linkname); err != nil {
				continue
			}
		case tar.TypeLink:
			// Enlaces duros: se copia el contenido si el origen está dentro.
			source, err := SafeJoin(destDir, header.Linkname)
			if err != nil {
				continue
			}
			if err := os.MkdirAll(filepath.Dir(dest), 0755); err != nil {
				return err
			}
			_ = os.Link(source, dest)
		case tar.TypeReg, tar.TypeRegA:
			if err := os.MkdirAll(filepath.Dir(dest), 0755); err != nil {
				return err
			}
			perm := os.FileMode(0644)
			if header.Mode&0111 != 0 {
				perm = 0755
			}
			out, err := os.OpenFile(dest, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, perm)
			if err != nil {
				return err
			}
			_, copyErr := io.Copy(out, reader)
			out.Close()
			if copyErr != nil {
				return copyErr
			}
		}
	}
	return nil
}

// createSafeSymlink crea un enlace solo si su destino resuelto no sale de la
// carpeta de extracción. En Windows los enlaces pueden requerir permisos: un
// fallo se ignora (se omite el enlace, no se aborta la instalación).
func createSafeSymlink(baseDir, linkPath, target string) error {
	target = strings.TrimSpace(target)
	if target == "" || filepath.IsAbs(target) {
		return fmt.Errorf("enlace simbólico inseguro")
	}
	resolved := filepath.Clean(filepath.Join(filepath.Dir(linkPath), filepath.FromSlash(target)))
	if !pathWithin(baseDir, resolved) {
		return fmt.Errorf("enlace simbólico fuera de la instalación")
	}
	if err := os.MkdirAll(filepath.Dir(linkPath), 0755); err != nil {
		return err
	}
	if runtime.GOOS == "windows" {
		// En Windows el enlace necesita privilegios; se ignora el fallo.
		_ = os.Symlink(filepath.FromSlash(target), linkPath)
		return nil
	}
	return os.Symlink(filepath.FromSlash(target), linkPath)
}

// SafeJoin une una ruta relativa a una base rechazando escapes de carpeta.
func SafeJoin(base, rel string) (string, error) {
	clean := filepath.Clean(filepath.FromSlash(rel))
	if clean == "." || clean == ".." || strings.HasPrefix(clean, ".."+string(os.PathSeparator)) || filepath.IsAbs(clean) {
		return "", fmt.Errorf("ruta insegura en la instalación: %s", rel)
	}
	target := filepath.Join(base, clean)
	relative, err := filepath.Rel(base, target)
	if err != nil || relative == ".." || strings.HasPrefix(relative, ".."+string(os.PathSeparator)) {
		return "", fmt.Errorf("ruta fuera de la instalación: %s", rel)
	}
	return target, nil
}

// pathWithin indica si target está dentro de base.
func pathWithin(base, target string) bool {
	relative, err := filepath.Rel(base, target)
	if err != nil {
		return false
	}
	return relative != ".." && !strings.HasPrefix(relative, ".."+string(os.PathSeparator))
}

// FindJavaHome busca la carpeta raíz de Java (la que contiene bin/java) en
// una extracción. Devuelve una ruta absoluta dentro de root.
func FindJavaHome(root string) (string, error) {
	javaName := "java"
	if runtime.GOOS == "windows" {
		javaName = "java.exe"
	}
	var candidates []string
	err := filepath.WalkDir(root, func(path string, entry os.DirEntry, walkErr error) error {
		if walkErr != nil {
			return nil
		}
		if entry.IsDir() {
			return nil
		}
		name := strings.ToLower(entry.Name())
		if name != javaName && !(javaName == "java" && name == "java") {
			return nil
		}
		if strings.ToLower(filepath.Base(filepath.Dir(path))) != "bin" {
			return nil
		}
		if info, statErr := entry.Info(); statErr == nil && info.Mode().IsRegular() {
			candidates = append(candidates, filepath.Dir(filepath.Dir(path)))
		}
		return nil
	})
	if err != nil {
		return "", err
	}
	if len(candidates) == 0 {
		return "", fmt.Errorf("la descarga no contiene un Java válido (bin/%s)", javaName)
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		return len(candidates[i]) < len(candidates[j])
	})
	return candidates[0], nil
}

// EnsureExecutables marca como ejecutables los binarios de Java y sus
// auxiliares (jspawnhelper, etc.). En Windows no hace nada.
func EnsureExecutables(homeDir string) {
	if runtime.GOOS == "windows" {
		return
	}
	binDir := filepath.Join(homeDir, "bin")
	entries, err := os.ReadDir(binDir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		_ = os.Chmod(filepath.Join(binDir, entry.Name()), 0755)
	}
}
