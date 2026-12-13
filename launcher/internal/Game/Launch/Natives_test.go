package launch

import (
	"testing"

	"StepLauncher/internal/Game/Downloads"
)

// Las versiones modernas (26.3) publican cada jar nativo como una librería
// independiente con el clasificador en el nombre y un artifact propio. Antes
// no se resolvía su descarga y la verificación previa al lanzamiento los daba
// por imposibles de descargar.
func TestResolveNativeJarDownloadEntradaModerna(t *testing.T) {
	lib := downloads.Library{
		Name: "org.lwjgl:lwjgl:3.4.3:natives-linux",
		Downloads: &downloads.LibDownloads{
			Artifact: &downloads.Artifact{
				Path: "org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar",
				URL:  "https://libraries.minecraft.net/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar",
			},
		},
	}

	dest, url, _, _ := ResolveNativeJarDownload(lib, "/libs", "linux")
	if dest != "/libs/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar" {
		t.Fatalf("destino inesperado: %q", dest)
	}
	if url != "https://libraries.minecraft.net/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar" {
		t.Fatalf("URL inesperada: %q", url)
	}
}

// El formato antiguo con classifiers sigue resolviéndose igual.
func TestResolveNativeJarDownloadClassifiersAntiguo(t *testing.T) {
	lib := downloads.Library{
		Name:    "org.lwjgl.lwjgl:lwjgl-platform:2.9.4-nightly-20150209",
		Natives: map[string]string{"linux": "natives-linux"},
		Downloads: &downloads.LibDownloads{
			Classifiers: map[string]downloads.Artifact{
				"natives-linux": {
					Path: "org/lwjgl/lwjgl/lwjgl-platform/2.9.4-nightly-20150209/lwjgl-platform-2.9.4-nightly-20150209-natives-linux.jar",
					URL:  "https://libraries.minecraft.net/ejemplo-natives-linux.jar",
				},
			},
		},
	}

	dest, url, _, _ := ResolveNativeJarDownload(lib, "/libs", "linux")
	if dest == "" || url == "" {
		t.Fatalf("el formato antiguo debe seguir resolviendo su descarga (dest=%q url=%q)", dest, url)
	}
}
