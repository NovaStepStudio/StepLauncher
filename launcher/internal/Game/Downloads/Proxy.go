package downloads

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"
)

// BuildProxyFunc construye la función de proxy explícita del usuario para el
// cliente HTTP de descargas (Ajustes > Descargas > Servidor proxy). Sin proxy
// configurado devuelve nil y las peticiones van en directo.
//
// Acepta host con o sin esquema ("127.0.0.1:8080" equivale a http) y con
// credenciales en la config. Esquemas válidos: http, https, socks5 y socks5h
// (el Transport estándar los marca directamente, sin dependencias extra).
// Un esquema inválido devuelve error y quien llama conserva el cliente
// anterior en vez de romper todas las peticiones.
func BuildProxyFunc(enabled bool, host string, port int, user, pass string) (func(*http.Request) (*url.URL, error), error) {
	host = strings.TrimSpace(host)
	if !enabled || host == "" {
		return nil, nil
	}

	raw := host
	if !strings.Contains(raw, "://") {
		raw = "http://" + raw
	}
	parsed, err := url.Parse(raw)
	if err != nil {
		return nil, fmt.Errorf("proxy inválido %q: %w", host, err)
	}
	switch strings.ToLower(parsed.Scheme) {
	case "http", "https", "socks5", "socks5h":
	default:
		return nil, fmt.Errorf("proxy inválido %q: esquema %q no soportado (usa http:// o socks5://)", host, parsed.Scheme)
	}
	// Puerto suelto en el campo de puerto cuando el host no lo trae.
	if parsed.Port() == "" && port >= 1 && port <= 65535 {
		parsed.Host = fmt.Sprintf("%s:%d", parsed.Hostname(), port)
	}
	if parsed.Hostname() == "" {
		return nil, fmt.Errorf("proxy inválido %q: sin servidor", host)
	}
	user = strings.TrimSpace(user)
	if user != "" {
		if pass != "" {
			parsed.User = url.UserPassword(user, pass)
		} else {
			parsed.User = url.User(user)
		}
	}
	return http.ProxyURL(parsed), nil
}
