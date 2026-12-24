package oauth

import (
	"context"
	"errors"
	"net/url"
	"slices"

	"gin-quickstart/backend/internal/apicredential"
)

const maxState = 2048

// AuthorizeRequest é o pedido como o programa o fez. Vem da página de
// autorizar duas vezes (mostrar e decidir) e é conferido inteiro nas duas.
type AuthorizeRequest struct {
	ResponseType        string `json:"response_type"`
	ClientID            string `json:"client_id"`
	RedirectURI         string `json:"redirect_uri"`
	Scope               string `json:"scope"`
	State               string `json:"state"`
	CodeChallenge       string `json:"code_challenge"`
	CodeChallengeMethod string `json:"code_challenge_method"`
	Resource            string `json:"resource"`
}

// RequestError é um pedido que não dá para mostrar à pessoa. RedirectTo vazio =
// não se sabe para onde voltar com segurança; preenchido, só com um clique dela
// (redirecionar sozinho faria do servidor uma ponte para o site do atacante).
type RequestError struct {
	Code       string
	Message    string
	RedirectTo string
}

func (e *RequestError) Error() string { return e.Code + ": " + e.Message }

// Proposal é o que a tela mostra.
type Proposal struct {
	Client struct {
		Name string `json:"name"`
		// Host: o domínio conferido; vazio quando ninguém garante quem é.
		Host string `json:"host"`
	} `json:"client"`
	Redirect Redirect              `json:"redirect"`
	Scopes   []apicredential.Scope `json:"scopes"`
}

type checkedRequest struct {
	client   Client
	scopes   []string
	resource string
}

func (s *Service) check(ctx context.Context, req AuthorizeRequest) (checkedRequest, error) {
	client, err := s.client(ctx, req.ClientID)
	if err != nil {
		return checkedRequest{}, clientError(err)
	}
	if checkRedirectURI(req.RedirectURI) != nil || !matchRedirectURI(client.RedirectURIs, req.RedirectURI) {
		return checkedRequest{}, &RequestError{Code: "invalid_redirect_uri", Message: "O endereço de volta não é um dos que este programa registrou."}
	}
	// Daqui em diante o endereço de volta é conferido: o programa pode saber do erro.
	resource, ok := s.cfg.resource(req.Resource)
	scopes, scopeErr := requestedScopes(req.Scope)
	problem := ""
	message := ""
	switch {
	case len(req.State) > maxState:
		req.State = ""
		problem, message = "invalid_request", "O pedido do programa é grande demais."
	case req.ResponseType != "code":
		problem, message = "unsupported_response_type", "O programa pediu um tipo de acesso que a Salinha não usa."
	case req.CodeChallengeMethod != "S256" || !validChallenge(req.CodeChallenge):
		problem, message = "invalid_request", "O programa não mandou a proteção obrigatória do pedido (PKCE S256)."
	case !ok:
		problem, message = "invalid_target", "O programa pediu acesso a outro servidor."
	case scopeErr != nil:
		problem, message = "invalid_scope", "O programa pediu permissões que não existem."
	}
	if problem != "" {
		return checkedRequest{}, &RequestError{Code: problem, Message: message, RedirectTo: s.errorRedirect(req, problem)}
	}
	return checkedRequest{client: client, scopes: scopes, resource: resource}, nil
}

func clientError(err error) error {
	switch {
	case errors.Is(err, ErrUnknownClient):
		return &RequestError{Code: "invalid_client", Message: "Não reconhecemos este programa. Tente ligar de novo a partir dele."}
	case errors.Is(err, ErrClientUnavailable):
		return &RequestError{Code: "client_unavailable", Message: "Não deu para conferir quem é este programa agora. Tente de novo em um minuto."}
	}
	return err
}

func (s *Service) errorRedirect(req AuthorizeRequest, code string) string {
	return s.respond(req, url.Values{"error": {code}})
}

// respond monta a volta ao programa, sempre com quem respondeu (iss, RFC 9207).
func (s *Service) respond(req AuthorizeRequest, params url.Values) string {
	params.Set("iss", s.cfg.Issuer)
	if req.State != "" {
		params.Set("state", req.State)
	}
	return withParams(req.RedirectURI, params)
}

// Describe confere o pedido e diz o que mostrar.
func (s *Service) Describe(ctx context.Context, req AuthorizeRequest) (Proposal, error) {
	checked, err := s.check(ctx, req)
	if err != nil {
		return Proposal{}, err
	}
	var p Proposal
	p.Client.Name, p.Client.Host = checked.client.Name, clientHost(checked.client.ID)
	p.Redirect = describeRedirect(req.RedirectURI)
	for _, scope := range apicredential.Scopes {
		if slices.Contains(checked.scopes, scope.ID) {
			p.Scopes = append(p.Scopes, scope)
		}
	}
	return p, nil
}

// Approve grava o código e devolve para onde levar a pessoa. scopes é o que
// ela deixou marcado: nunca mais do que o programa pediu.
func (s *Service) Approve(ctx context.Context, userID string, req AuthorizeRequest, scopes []string) (string, error) {
	checked, err := s.check(ctx, req)
	if err != nil {
		return "", err
	}
	granted := slices.DeleteFunc(slices.Clone(checked.scopes), func(id string) bool { return !slices.Contains(scopes, id) })
	if len(granted) == 0 || slices.ContainsFunc(scopes, func(id string) bool { return !slices.Contains(checked.scopes, id) }) {
		return "", &RequestError{Code: "invalid_scope", Message: "Marque pelo menos uma permissão das que o programa pediu."}
	}
	secret, hash := newSecret(codePrefix)
	err = s.store.SaveCode(ctx, hash, Code{
		Grant:       Grant{UserID: userID, ClientID: checked.client.ID, ClientName: checked.client.Name, Scopes: granted, Resource: checked.resource},
		RedirectURI: req.RedirectURI, Challenge: req.CodeChallenge, ExpiresAt: s.now().Add(CodeTTL),
	})
	if err != nil {
		return "", err
	}
	if !isDocumentID(checked.client.ID) {
		if err := s.store.TouchClient(ctx, checked.client.ID); err != nil {
			return "", err
		}
	}
	return s.respond(req, url.Values{"code": {secret}}), nil
}

// Deny: a pessoa disse não. O programa fica sabendo.
func (s *Service) Deny(ctx context.Context, req AuthorizeRequest) (string, error) {
	if _, err := s.check(ctx, req); err != nil {
		return "", err
	}
	return s.errorRedirect(req, "access_denied"), nil
}
