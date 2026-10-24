//go:build darwin

// Autostart en macOS: plist en ~/Library/LaunchAgents con RunAtLoad.
package startup

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func plistPath() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return "", errNoExecutable
	}
	return filepath.Join(home, "Library", "LaunchAgents", "com.steplauncher.plist"), nil
}

func plistContents(exe string) string {
	return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
		"<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n" +
		"<plist version=\"1.0\">\n<dict>\n" +
		"\t<key>Label</key>\n\t<string>com.steplauncher</string>\n" +
		"\t<key>ProgramArguments</key>\n\t<array>\n" +
		fmt.Sprintf("\t\t<string>%s</string>\n", exe) +
		"\t</array>\n" +
		"\t<key>RunAtLoad</key>\n\t<true/>\n" +
		"</dict>\n</plist>\n"
}

func isEnabled() (bool, error) {
	path, err := plistPath()
	if err != nil {
		return false, err
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return false, nil
	}
	exe := currentExe()
	if exe == "" {
		return false, nil
	}
	return strings.Contains(string(data), exe), nil
}

func setEnabled(on bool) error {
	path, err := plistPath()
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
	return os.WriteFile(path, []byte(plistContents(exe)), 0644)
}
