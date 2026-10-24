//go:build windows

// Autostart en Windows: valor en HKCU\...\Run con la ruta entrecomillada.
package startup

import (
	"golang.org/x/sys/windows/registry"
)

const runKeyPath = `Software\Microsoft\Windows\CurrentVersion\Run`

func isEnabled() (bool, error) {
	k, err := registry.OpenKey(registry.CURRENT_USER, runKeyPath, registry.QUERY_VALUE)
	if err != nil {
		return false, nil
	}
	defer k.Close()
	stored, _, err := k.GetStringValue(EntryName)
	if err != nil {
		return false, nil
	}
	return sameExe(stored, currentExe()), nil
}

func setEnabled(on bool) error {
	exe := currentExe()
	if exe == "" {
		return errNoExecutable
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, runKeyPath, registry.SET_VALUE)
	if err != nil {
		// Sin la clave no hay nada que quitar; crearla sí exige abrirla.
		if !on {
			return nil
		}
		k, _, err = registry.CreateKey(registry.CURRENT_USER, runKeyPath, registry.SET_VALUE)
		if err != nil {
			return err
		}
	}
	defer k.Close()
	if !on {
		if err := k.DeleteValue(EntryName); err != nil && err != registry.ErrNotExist {
			return err
		}
		return nil
	}
	return k.SetStringValue(EntryName, `"`+exe+`"`)
}
