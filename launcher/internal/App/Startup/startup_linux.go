//go:build linux

// Autostart en Linux: archivo .desktop en ~/.config/autostart.
package startup

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func desktopPath() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return "", errNoExecutable
	}
	return filepath.Join(home, ".config", "autostart", "steplauncher.desktop"), nil
}

func desktopContents(exe string) string {
	return "[Desktop Entry]\n" +
		"Type=Application\n" +
		"Name=" + EntryName + "\n" +
		"Exec=" + fmt.Sprintf("%q", exe) + "\n" +
		"Hidden=false\n" +
		"X-GNOME-Autostart-enabled=true\n"
}

func isEnabled() (bool, error) {
	path, err := desktopPath()
	if err != nil {
		return false, err
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return false, nil
	}
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if !strings.HasPrefix(line, "Exec=") {
			continue
		}
		value := strings.TrimSpace(strings.TrimPrefix(line, "Exec="))
		return sameExe(value, currentExe()), nil
	}
	return false, nil
}

func setEnabled(on bool) error {
	path, err := desktopPath()
	if err != nil {
		return err
	}
	if !on {
		if err := os.Remove(path); err != nil && !os.IsNotExist(err) {
			return err
		}
		return nil
	}
	exe := currentExe()
	if exe == "" {
		return errNoExecutable
	}
	if err := os.MkdirAll(filepath.Dir(path), 0755); err != nil {
		return err
	}
	return os.WriteFile(path, []byte(desktopContents(exe)), 0644)
}
