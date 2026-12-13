package services

import (
	"StepLauncher/internal/App"
	engine "StepLauncher/internal/App/Engine"
	"StepLauncher/internal/Game/Accounts/Auth"
	"context"
	"errors"
	"strings"
	"time"
)

// AccountService gestiona cuentas, perfiles y Rich Presence.
type AccountService struct {
	handler *app.App
	engine  *engine.Engine
}

func NewAccountService(handler *app.App, eng *engine.Engine) *AccountService {
	return &AccountService{handler: handler, engine: eng}
}

func (s *AccountService) CancelAuthlibLogin() {
	if s.engine != nil {
		s.engine.CancelLogin()
	}
}

func (s *AccountService) CreateAccount(req engine.CreateAccountReq) (*engine.AccountInfo, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.CreateAccount(req)
}

func (s *AccountService) CreateProfile(p *engine.Profile) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.CreateProfile(p)
}

func (s *AccountService) DeleteAccount(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.DeleteAccount(id)
}

func (s *AccountService) DeleteProfile(name string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.DeleteProfile(name)
}

func (s *AccountService) GetAccount(id string) (*engine.AccountInfo, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.GetAccount(id)
}

func (s *AccountService) GetAccountAssets(id string) {
	if s.engine != nil {
		s.engine.GetAccountAssets(id)
	}
}

func (s *AccountService) GetAccountsAutoRefresh() bool {
	if s.engine == nil {
		return false
	}
	return s.engine.GetAccountsAutoRefresh()
}

func (s *AccountService) GetProfile(name string) (*engine.Profile, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.GetProfile(name)
}

func (s *AccountService) GetRichPresenceConfig() bool {
	if s.handler == nil {
		return true
	}
	return s.handler.GetRichPresenceConfig()
}

func (s *AccountService) GetSelectedAccount() string {
	if s.engine == nil {
		return ""
	}
	return s.engine.GetSelectedAccount()
}

func (s *AccountService) GetSelectedProfile() string {
	if s.engine == nil {
		return ""
	}
	return s.engine.GetSelectedProfile()
}

func (s *AccountService) GetSelectedVersion() string {
	if s.engine == nil {
		return ""
	}
	return s.engine.GetSelectedVersion()
}

func (s *AccountService) ListAccounts() []engine.AccountInfo {
	if s.engine == nil {
		return []engine.AccountInfo{}
	}
	return s.engine.ListAccounts()
}

func (s *AccountService) ListProfiles() map[string]*engine.Profile {
	if s.engine == nil {
		return map[string]*engine.Profile{}
	}
	return s.engine.ListProfiles()
}

func (s *AccountService) LoginAuthlib(req engine.AuthlibLoginReq) {
	if s.engine != nil {
		s.engine.LoginAuthlib(req)
	}
}

func (s *AccountService) RefreshAccount(id string) {
	if s.engine != nil {
		s.engine.RefreshAccount(id)
	}
}

func (s *AccountService) RefreshAllAccounts() int {
	if s.engine == nil {
		return 0
	}
	return s.engine.RefreshAllAccounts()
}

func (s *AccountService) ResolveAccountCredentials(id string) (*engine.AccountCredentials, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.ResolveAccountCredentials(id)
}

func (s *AccountService) SetAccountsAutoRefresh(v bool) {
	if s.engine != nil {
		s.engine.SetAccountsAutoRefresh(v)
	}
}

func (s *AccountService) SetRichPresenceEnabled(v bool) {
	s.handler.SetRichPresenceEnabled(v)
}

// SetRichPresenceState refleja en la presencia la sección visible de la interfaz
// y el elemento abierto en ella (una noticia, una instancia): ambos vacíos son
// válidos (ver App.SetRichPresenceState: el frontend manda las claves y el
// backend pone el texto).
func (s *AccountService) SetRichPresenceState(section, target string) {
	if s.handler == nil {
		return
	}
	s.handler.SetRichPresenceState(section, target)
}

func (s *AccountService) SetSelectedAccount(id string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.SetSelectedAccount(id)
}

func (s *AccountService) SetSelectedProfile(name string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.SetSelectedProfile(name)
}

func (s *AccountService) SetSelectedVersion(version string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.SetSelectedVersion(version)
}

func (s *AccountService) UpdateAccount(id string, req engine.CreateAccountReq) (*engine.AccountInfo, error) {
	if s.engine == nil {
		return nil, errors.New("engine no disponible")
	}
	return s.engine.UpdateAccount(id, req)
}

func (s *AccountService) SetAccountCustomProperty(id, key, value string) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.SetAccountCustomProperty(id, key, value)
}

func (s *AccountService) UpdateProfile(name string, p *engine.Profile) error {
	if s.engine == nil {
		return errors.New("engine no disponible")
	}
	return s.engine.UpdateProfile(name, p)
}

// AccountCosmetics agrupa las URLs de skin y capa firmadas de un jugador, más
// el modelo de brazos de la skin (classic/slim), para que el frontend pueda
// previsualizarlas en 3D sin tener que sortear CORS del servidor Yggdrasil.
type AccountCosmetics struct {
	SkinUrl string `json:"skinUrl"`
	CapeUrl string `json:"capeUrl"`
	Model   string `json:"model"`
}

// GetAccountCosmetics obtiene (a través del backend, evitando CORS) la skin y
// la capa equipadas en un servidor Yggdrasil a partir del UUID del jugador.
// Devuelve URLs vacías si el perfil no tiene texturas, sin error.
func (s *AccountService) GetAccountCosmetics(uuid, authServerUrl string) (*AccountCosmetics, error) {
	uuid = strings.TrimSpace(uuid)
	if uuid == "" {
		return nil, errors.New("el UUID del jugador es obligatorio")
	}
	client, err := auth.New(authServerUrl)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	profile, err := client.Profile(ctx, uuid)
	if err != nil {
		return nil, err
	}
	out := &AccountCosmetics{Model: "classic"}
	payload, err := profile.Textures()
	if err != nil {
		// Sin texturas no es un error: la cuenta puede no tener skin.
		return out, nil
	}
	out.SkinUrl = strings.TrimSpace(payload.Textures.SKIN.URL)
	out.CapeUrl = strings.TrimSpace(payload.Textures.CAPE.URL)
	if payload.Textures.SKIN.Metadata != nil && strings.TrimSpace(payload.Textures.SKIN.Metadata.Model) != "" {
		out.Model = strings.ToLower(strings.TrimSpace(payload.Textures.SKIN.Metadata.Model))
	}
	if out.Model != "slim" {
		out.Model = "classic"
	}
	return out, nil
}
