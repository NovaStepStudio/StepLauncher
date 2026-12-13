package engine

import (
	"StepLauncher/internal/Game"
	linstance "StepLauncher/internal/Game/Instance"
)

type InstanceMetadata = linstance.InstanceMetadata
type InstanceLaunchConfig = linstance.InstanceLaunchConfig
type InstanceInfo = linstance.InstanceInfo
type CreateInstanceReq = linstance.CreateInstanceReq
type UpdateMetadataReq = linstance.UpdateMetadataReq
type CloneInstanceReq = linstance.CloneInstanceReq
type AddVersionReq = linstance.AddVersionReq
type VerifyResult = linstance.VerifyResult
type VerifyIssue = linstance.VerifyIssue
type InstanceVerifyProgress = linstance.InstanceVerifyProgress
type InstanceLaunchResult = linstance.InstanceLaunchResult
type ProvisionInfo = linstance.ProvisionInfo

func (e *Engine) CreateInstance(req CreateInstanceReq) (*InstanceMetadata, string, error) {
	return e.instances.Create(req)
}

func (e *Engine) ListInstances() []*InstanceInfo {
	return e.instances.List()
}

// ListProvisioning expone las instancias en creación por modpacks.
func (e *Engine) ListProvisioning() []*ProvisionInfo {
	list := e.instances.ListProvisioning()
	if list == nil {
		list = []*ProvisionInfo{}
	}
	return list
}

func (e *Engine) GetInstance(name string) (*InstanceMetadata, *InstanceLaunchConfig, error) {
	return e.instances.Get(name)
}

func (e *Engine) DeleteInstance(name string) error {
	return e.instances.Delete(name)
}

func (e *Engine) OpenInstanceFolder(name string) error {
	return e.instances.OpenFolder(name)
}

func (e *Engine) UpdateInstanceMetadata(name string, req UpdateMetadataReq) (*InstanceMetadata, error) {
	return e.instances.UpdateMetadata(name, req)
}

func (e *Engine) UpdateInstanceConfig(name string, cfg *InstanceLaunchConfig) (*InstanceLaunchConfig, error) {
	return e.instances.UpdateConfig(name, cfg)
}

func (e *Engine) AddInstanceVersion(name string, req AddVersionReq) (string, string, error) {
	dl, err := e.instances.AddVersion(name, req)
	if err != nil {
		return "", "", err
	}
	return dl.ID, dl.Version, nil
}

func (e *Engine) ListInstanceVersions(name string) ([]string, error) {
	return e.instances.Versions(name)
}

func (e *Engine) RemoveInstanceVersion(name, version string) error {
	return e.instances.RemoveVersion(name, version)
}

func (e *Engine) VerifyInstance(name string) ([]VerifyResult, error) {
	return e.instances.VerifyInstance(name)
}

func (e *Engine) VerifyInstanceVersion(name, version string) (*VerifyResult, error) {
	return e.instances.VerifySingleVersion(name, version)
}

// StartInstanceVerify lanza la verificación de integridad ASÍNCRONA de una
// instancia concreta: mientras dure, la instancia NO se puede utilizar
// (lanzar, descargar, editar...). El progreso se consulta con
// InstanceVerifyStatus.
func (e *Engine) StartInstanceVerify(name string) error {
	return e.instances.StartInstanceVerify(name)
}

func (e *Engine) CancelInstanceVerify(name string) {
	e.instances.CancelInstanceVerify(name)
}

func (e *Engine) InstanceVerifyStatus(name string) *InstanceVerifyProgress {
	return e.instances.InstanceVerifyStatus(name)
}

// CreateInstanceBackup genera el zip de la instancia en
// <instances>/backups/<name>.zip y devuelve su ruta.
func (e *Engine) CreateInstanceBackup(name string) (string, error) {
	return e.instances.CreateBackup(name)
}

func (e *Engine) CloneInstance(name, newName string, copyVersions bool) (*InstanceMetadata, error) {
	return e.instances.Clone(name, newName, copyVersions)
}

func (e *Engine) LaunchInstance(name string, username, uuid, accessToken, xuid, clientID string) (*InstanceLaunchResult, error) {
	// En Android el JRE no viaja en la APK: se aprovisiona antes de lanzar.
	if err := e.EnsureAndroidJava(); err != nil {
		return nil, err
	}
	cfg := game.LaunchConfig{
		Username: username, UUID: uuid, AccessToken: accessToken,
		XUID: xuid, ClientID: clientID,
	}
	// La config global del launcher es la BASE del lanzamiento de la
	// instancia (JavaAgent, pantalla completa, RAM, proxy, logs...): sin
	// esto, jugar desde una instancia ignoraba todo lo de Ajustes.
	cfg = e.buildBaseLaunchConfig(cfg)
	// La versión de la instancia se reporta al servidor de auth (actividad
	// de la cuenta) en el validate/refresh de las credenciales.
	if e.instances != nil {
		if _, icfg, err := e.instances.Get(name); err == nil && icfg != nil {
			cfg.Version = icfg.Version
		}
	}
	if err := e.fillAccountCredentials(&cfg, ""); err != nil {
		return nil, err
	}
	res, err := e.instances.LaunchInstance(name, cfg)
	if err != nil {
		return nil, err
	}
	if inst := e.launcher.Get(res.ID); inst != nil {
		inst.LauncherLogPath = e.log.GetLogPath()
	}
	return res, nil
}

func (e *Engine) GetInstanceDownloadStatus(dlID string) (string, string, string, string) {
	info, err := e.instances.DownloadStatus(dlID)
	if err != nil {
		return "", "", "", err.Error()
	}
	return info.ID, info.Version, string(info.State), info.Error
}

func (e *Engine) CancelInstanceDownload(dlID string) error {
	return e.instances.CancelDownload(dlID)
}

func (e *Engine) InstallInstanceModLoader(name, loader, loaderVersion, mcVersion string) (*ModLoaderInstallResult, error) {
	sessionID, err := e.instances.InstallModLoader(name, loader, loaderVersion, mcVersion)
	if err != nil {
		return nil, err
	}
	return &ModLoaderInstallResult{SessionID: sessionID, Status: "installing"}, nil
}

func (e *Engine) GetInstalledInstanceModLoader(name string) (*InstalledLoader, error) {
	return e.instances.InstalledModLoader(name)
}

func (e *Engine) RemoveInstanceModLoaderState(name string) error {
	return e.instances.RemoveModLoaderState(name)
}
