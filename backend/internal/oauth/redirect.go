package oauth

import (
	"net"
	"net/url"
	"slices"
	"strings"
)

const maxURILength = 2048

// appSchemes: programas instalados que voltam por um esquema próprio sem ponto.
// Fora daqui, só esquema com ponto (com.exemplo.app), como pede a RFC 8252.
var appSchemes = []string{"cursor", "vscode", "vscode-insiders", "windsurf", "zed", "claude"}

// checkRedirectURI aceita https, http só no próprio computador e o esquema de
// um programa instalado. Sem fragmento, sem usuário e sem caractere que o
// navegador lê diferente do Go.
func checkRedirectURI(raw string) error {
	if len(raw) > maxURILength || strings.ContainsAny(raw, "#\\") || strings.ContainsFunc(raw, notVisible) {
		return ErrInvalidRedirect
	}
	u, err := url.Parse(raw)
	if err != nil || u.User != nil || !allowedTarget(u) {
		return ErrInvalidRedirect
	}
	return nil
}

func notVisible(r rune) bool { return r <= ' ' || r > '~' }

func allowedTarget(u *url.URL) bool {
	switch u.Scheme {
	case "https":
		return u.Hostname() != ""
	case "http":
		return isLoopback(u)
	}
	return slices.Contains(appSchemes, u.Scheme) || strings.Contains(u.Scheme, ".")
}

func isLoopback(u *url.URL) bool {
	host := u.Hostname()
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

// matchRedirectURI: igualdade exata com uma das registradas. No próprio
// computador a porta pode mudar (o programa abre a que estiver livre).
func matchRedirectURI(registered []string, uri string) bool {
	return slices.ContainsFunc(registered, func(r string) bool { return r == uri || sameLoopback(r, uri) })
}

func sameLoopback(registered, uri string) bool {
	a, errA := url.Parse(registered)
	b, errB := url.Parse(uri)
	if errA != nil || errB != nil || a.Scheme != "http" || b.Scheme != "http" || !isLoopback(a) || !isLoopback(b) {
		return false
	}
	return withoutPort(a) == withoutPort(b)
}

func withoutPort(u *url.URL) string {
	c := *u
	c.Host = c.Hostname()
	return c.String()
}

// RedirectKind: para onde a pessoa volta depois de autorizar.
type RedirectKind string

const (
	RedirectWeb      RedirectKind = "web"
	RedirectLoopback RedirectKind = "loopback"
	RedirectApp      RedirectKind = "app"
)

// Redirect é o destino que a tela de autorizar mostra.
type Redirect struct {
	Host string       `json:"host"`
	Kind RedirectKind `json:"kind"`
}

func describeRedirect(raw string) Redirect {
	u, err := url.Parse(raw)
	switch {
	case err != nil:
		return Redirect{}
	case u.Scheme == "https":
		return Redirect{Host: u.Host, Kind: RedirectWeb}
	case u.Scheme == "http":
		return Redirect{Host: net.JoinHostPort(u.Hostname(), u.Port()), Kind: RedirectLoopback}.trimPort()
	}
	return Redirect{Host: u.Scheme, Kind: RedirectApp}
}

func (r Redirect) trimPort() Redirect {
	r.Host = strings.TrimSuffix(r.Host, ":")
	return r
}

// withParams põe os parâmetros da resposta no endereço de volta, sem mexer nos que já tinha.
func withParams(uri string, params url.Values) string {
	separator := "?"
	if strings.Contains(uri, "?") {
		separator = "&"
	}
	return uri + separator + params.Encode()
}
