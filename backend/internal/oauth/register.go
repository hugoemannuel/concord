package oauth

import (
	"context"
	"errors"
	"slices"
	"strings"
)

// maxAllURIs: o registro é aberto a qualquer um, e o banco é pequeno.
const maxAllURIs = 4 << 10

// Registration é o pedido de registro dinâmico (RFC 7591). O resto dos campos
// é ignorado: todo programa daqui é público, com PKCE.
type Registration struct {
	ClientName   string   `json:"client_name"`
	RedirectURIs []string `json:"redirect_uris"`
}

// Register guarda um programa que não tem ficha própria.
func (s *Service) Register(ctx context.Context, in Registration) (Client, error) {
	if n := len(in.RedirectURIs); n == 0 || n > maxRedirectURIs {
		return Client{}, &TokenError{Code: "invalid_redirect_uri", Message: "mande de 1 a 20 redirect_uris"}
	}
	if len(strings.Join(in.RedirectURIs, "")) > maxAllURIs {
		return Client{}, &TokenError{Code: "invalid_redirect_uri", Message: "redirect_uris grandes demais"}
	}
	for _, uri := range in.RedirectURIs {
		if checkRedirectURI(uri) != nil {
			return Client{}, &TokenError{Code: "invalid_redirect_uri", Message: "redirect_uri precisa ser https, http em localhost ou o esquema de um programa instalado"}
		}
	}
	id, _ := newSecret(clientPrefix)
	client := Client{ID: id, Name: cleanClientName(in.ClientName), RedirectURIs: slices.Clone(in.RedirectURIs)}
	err := s.store.InsertClient(ctx, client)
	if errors.Is(err, ErrTooManyClients) {
		return Client{}, &TokenError{Code: "temporarily_unavailable", Message: "registros demais; use um Client ID Metadata Document ou tente mais tarde"}
	}
	return client, err
}
