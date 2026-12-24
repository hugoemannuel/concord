package oauth

import (
	"errors"
	"net/url"
	"slices"
	"strings"
	"unicode"

	"gin-quickstart/backend/internal/apicredential"
)

// Config: os endereços públicos, sem barra no fim.
type Config struct {
	// Issuer: por onde os programas chegam ao backend (metadados, /oauth/* e /mcp).
	Issuer string
	// AppURL: o app web, que tem a página /autorizar.
	AppURL string
}

// resourcePaths: os endereços do servidor MCP; o primeiro é o padrão.
var resourcePaths = []string{"/mcp", "/api/mcp"}

// MCPURL é o endereço que a pessoa cola na IA.
func (c Config) MCPURL() string { return c.Issuer + resourcePaths[0] }

// resource confere a audiência pedida (RFC 8707). Vazia (programa antigo) vale
// a padrão; a raiz do servidor também.
func (c Config) resource(raw string) (string, bool) {
	if raw == "" {
		return c.MCPURL(), true
	}
	u, err := url.Parse(raw)
	if err != nil || u.User != nil || strings.ContainsAny(raw, "?#") {
		return "", false
	}
	if origin := strings.ToLower(u.Scheme + "://" + u.Host); origin != strings.ToLower(c.Issuer) {
		return "", false
	}
	path := strings.TrimSuffix(u.EscapedPath(), "/")
	if path == "" {
		return c.MCPURL(), true
	}
	return c.Issuer + path, slices.Contains(resourcePaths, path)
}

var errScope = errors.New("nenhum escopo conhecido")

// requestedScopes: os conhecidos do pedido, na ordem da tela. Sem scope, todos
// (a pessoa desmarca). offline_access não é permissão: todo acesso já renova.
func requestedScopes(raw string) ([]string, error) {
	asked := slices.DeleteFunc(strings.Fields(raw), func(s string) bool { return s == "offline_access" })
	known := []string{}
	for _, s := range apicredential.Scopes {
		if len(asked) == 0 || slices.Contains(asked, s.ID) {
			known = append(known, s.ID)
		}
	}
	if len(known) == 0 {
		return nil, errScope
	}
	return known, nil
}

const maxClientName = 60

// cleanClientName: o nome vem de fora. Sem controle nem direção de texto, que
// serviriam para se passar por outro.
func cleanClientName(raw string) string {
	name := strings.Map(func(r rune) rune {
		switch {
		case unicode.IsSpace(r):
			return ' '
		case !unicode.IsPrint(r):
			return -1
		}
		return r
	}, raw)
	letters := []rune(strings.Join(strings.Fields(name), " "))
	if len(letters) == 0 {
		return "Programa sem nome"
	}
	return string(letters[:min(len(letters), maxClientName)])
}
