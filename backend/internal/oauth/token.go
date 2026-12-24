package oauth

import (
	"context"
	"errors"
	"fmt"
	"log"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"
)

// TokenError é a recusa no formato do OAuth (RFC 6749, 5.2).
type TokenError struct {
	Code    string
	Message string
}

func (e *TokenError) Error() string { return e.Code + ": " + e.Message }

var (
	// ErrReused: código ou renovação usados de novo; a ligação inteira caiu.
	ErrReused = fmt.Errorf("%w: usada mais de uma vez", ErrInvalidGrant)

	errGrant  = &TokenError{Code: "invalid_grant", Message: "a autorização venceu, já foi usada ou foi desligada; peça à pessoa para autorizar de novo"}
	errTarget = &TokenError{Code: "invalid_target", Message: "resource não é o da autorização"}
)

// TokenRequest é o corpo do POST /oauth/token.
type TokenRequest struct {
	GrantType    string
	ClientID     string
	Code         string
	RedirectURI  string
	CodeVerifier string
	RefreshToken string
	Resource     string
	Scope        string
}

// Tokens é a resposta da troca.
type Tokens struct {
	AccessToken  string `json:"access_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int    `json:"expires_in"`
	RefreshToken string `json:"refresh_token"`
	Scope        string `json:"scope"`
}

// Token troca o código ou renova.
func (s *Service) Token(ctx context.Context, req TokenRequest) (Tokens, error) {
	if req.ClientID == "" {
		return Tokens{}, &TokenError{Code: "invalid_request", Message: "falta client_id"}
	}
	switch req.GrantType {
	case "authorization_code":
		return s.exchange(ctx, req)
	case "refresh_token":
		return s.refresh(ctx, req)
	}
	return Tokens{}, &TokenError{Code: "unsupported_grant_type", Message: "use authorization_code ou refresh_token"}
}

func (s *Service) exchange(ctx context.Context, req TokenRequest) (Tokens, error) {
	secret, next := s.newRefresh()
	issued, err := s.store.RedeemCode(ctx, hashSecret(req.Code), func(c Code) error {
		switch {
		case c.ClientID != req.ClientID, c.RedirectURI != req.RedirectURI, !verifyPKCE(c.Challenge, req.CodeVerifier):
			return errGrant
		}
		return s.sameTarget(c.Resource, req.Resource)
	}, next)
	if err != nil {
		return Tokens{}, s.refuse(issued, err)
	}
	tokens, err := s.issue(ctx, issued, issued.Scopes, secret)
	if err != nil {
		// O código já foi gasto: sem o token, a ligação não serve para nada.
		_, undo := s.store.DeleteGrant(ctx, issued.UserID, issued.ID)
		return Tokens{}, errors.Join(err, undo)
	}
	return tokens, nil
}

func (s *Service) refresh(ctx context.Context, req TokenRequest) (Tokens, error) {
	secret, next := s.newRefresh()
	old := hashSecret(req.RefreshToken)
	var scopes []string
	issued, err := s.store.RotateRefresh(ctx, old, func(g Grant) (err error) {
		if g.ClientID != req.ClientID {
			return errGrant
		}
		if scopes, err = narrowed(g.Scopes, req.Scope); err != nil {
			return err
		}
		return s.sameTarget(g.Resource, req.Resource)
	}, next)
	if err != nil {
		return Tokens{}, s.refuse(issued, err)
	}
	tokens, err := s.issue(ctx, issued, scopes, secret)
	if err != nil {
		// Falha nossa não pode queimar a renovação do programa.
		return Tokens{}, errors.Join(err, s.store.UndoRotation(ctx, old, next.Hash))
	}
	return tokens, nil
}

func (s *Service) newRefresh() (string, Refresh) {
	secret, hash := newSecret(refreshPrefix)
	return secret, Refresh{Hash: hash, ExpiresAt: s.now().Add(RefreshTTL)}
}

// sameTarget: a audiência da troca é a da autorização. Sem o parâmetro (programa
// antigo), vale a autorizada, desde que ainda seja a deste servidor.
func (s *Service) sameTarget(authorized, asked string) error {
	if asked == "" {
		asked = authorized
	}
	if resource, ok := s.cfg.resource(asked); !ok || resource != authorized {
		return errTarget
	}
	return nil
}

// narrowed: a renovação pode pedir menos escopos, nunca mais.
func narrowed(granted []string, raw string) ([]string, error) {
	asked := strings.Fields(raw)
	if len(asked) == 0 {
		return granted, nil
	}
	for _, id := range asked {
		if id != "offline_access" && !slices.Contains(granted, id) {
			return nil, &TokenError{Code: "invalid_scope", Message: "a pessoa não autorizou " + id}
		}
	}
	kept := slices.DeleteFunc(slices.Clone(granted), func(id string) bool { return !slices.Contains(asked, id) })
	if len(kept) == 0 {
		return granted, nil
	}
	return kept, nil
}

// refuse traduz a recusa do banco. Reuso já derrubou a ligação: o que está em
// cache tem de cair junto.
func (s *Service) refuse(issued Issued, err error) error {
	if errors.Is(err, ErrReused) {
		log.Printf("[oauth] autorização %s usada de novo: ligação derrubada", issued.ID)
		s.credentials.Forget(issued.UserID)
	}
	if errors.Is(err, ErrInvalidGrant) {
		return errGrant
	}
	return err
}

func (s *Service) issue(ctx context.Context, issued Issued, scopes []string, refresh string) (Tokens, error) {
	expires := s.now().Add(AccessTTL)
	token, cred, err := s.credentials.Issue(ctx, apicredential.New{
		Kind: authctx.OAuth, UserID: issued.UserID, ClientID: issued.ClientID, GrantID: issued.ID,
		Name: issued.ClientName, Scopes: scopes, ExpiresAt: &expires,
	})
	if errors.Is(err, apicredential.ErrInvalid) {
		return Tokens{}, errGrant
	}
	if err != nil {
		return Tokens{}, err
	}
	return Tokens{
		AccessToken: token, TokenType: "Bearer", ExpiresIn: int(AccessTTL.Seconds()),
		RefreshToken: refresh, Scope: strings.Join(cred.Scopes, " "),
	}, nil
}

// Revoke desliga a ligação de um token (de acesso ou de renovação). Token que
// não existe também é sucesso (RFC 7009).
func (s *Service) Revoke(ctx context.Context, token, clientID string) error {
	issued, err := s.store.FindGrantByToken(ctx, hashSecret(token))
	if errors.Is(err, ErrNotFound) || (err == nil && clientID != "" && clientID != issued.ClientID) {
		return nil
	}
	if err != nil {
		return err
	}
	if err := s.Disconnect(ctx, issued.UserID, issued.ID); !errors.Is(err, ErrNotFound) {
		return err
	}
	return nil
}
