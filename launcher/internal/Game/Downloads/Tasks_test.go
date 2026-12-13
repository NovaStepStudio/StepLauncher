package downloads

import "testing"

// Las versiones modernas (26.3) publican cada jar nativo como una librería
// separada con el clasificador en el nombre y un artifact propio. En Android
// (linux/arm64) no existe "natives-linux-arm64": debe caer al genérico
// "natives-linux".
func TestResolveNativeArtifactEntradaConClasificadorModerno(t *testing.T) {
	lib := Library{
		Name: "org.lwjgl:lwjgl:3.4.3:natives-linux",
		Downloads: &LibDownloads{
			Artifact: &Artifact{
				Path: "org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar",
				URL:  "https://libraries.minecraft.net/org/lwjgl/lwjgl/3.4.3/lwjgl-3.4.3-natives-linux.jar",
			},
		},
	}

	if got := ResolveNativeArtifact(lib, "linux", "arm64"); got == nil {
		t.Fatal("26.3 en Android arm64 debe resolver el nativo genérico natives-linux")
	}
}

// El formato antiguo (classifiers + natives) sigue funcionando.
func TestResolveNativeArtifactClassifiersAntiguo(t *testing.T) {
	lib := Library{
		Name:    "org.lwjgl.lwjgl:lwjgl-platform:2.9.4-nightly-20150209",
		Natives: map[string]string{"linux": "natives-linux"},
		Downloads: &LibDownloads{
			Classifiers: map[string]Artifact{
				"natives-linux": {
					Path: "org/lwjgl/lwjgl/lwjgl-platform/2.9.4-nightly-20150209/lwjgl-platform-2.9.4-nightly-20150209-natives-linux.jar",
					URL:  "https://libraries.minecraft.net/ejemplo-natives-linux.jar",
				},
			},
		},
	}

	if got := ResolveNativeArtifact(lib, "linux", "arm64"); got == nil {
		t.Fatal("el formato antiguo con classifiers debe seguir resolviendo sus nativos")
	}
}
