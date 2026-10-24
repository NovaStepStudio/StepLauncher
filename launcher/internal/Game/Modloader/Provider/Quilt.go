package provider

import (
	"net/http"

	"StepLauncher/internal/Game/Modloader"
	"StepLauncher/internal/System/Cache"
)

type QuiltProvider struct {
	*AbstractFabricProvider
}

func NewQuiltProvider(cacheDir string, client *http.Client, cacheMgr *cache.Manager) *QuiltProvider {
	return &QuiltProvider{
		AbstractFabricProvider: &AbstractFabricProvider{
			NameVal:      "quilt",
			MetaBase:     "https://meta.quiltmc.org/v3",
			MavenBase:    "https://maven.fabricmc.net/",
			CacheDir:     cacheDir,
			CacheManager: cacheMgr,
			HttpClient:   client,
		},
	}
}

var _ modloader.ModLoaderProvider = (*QuiltProvider)(nil)
