// Paquete version: identidad del launcher (hoja sin dependencias internas).
// Vive aquí para que los dominios bajos (news, updater, engine…) no tengan
// que importar Handlers solo por la versión (inversión de capas).
package version

const (
	AppName    = "StepLauncher"
	AppVersion = "2.6.0"
	AppAuthor  = "NovaStepStudio"
)
