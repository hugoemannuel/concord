package server

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

// Um código leva a um servidor por três caminhos: o permanente
// (servers.invite_code), o convite com validade e o link próprio. A prévia, o
// cartão e a entrada resolvem por aqui, sempre nesta ordem.

// Motivos de um convite não valer mais. São ErrInvalidCode para quem só quer
// saber se vale.
var (
	ErrInviteExpired   error = goneInvite("este convite expirou")
	ErrInviteExhausted error = goneInvite("este convite já foi usado o máximo de vezes")
)

type goneInvite string

func (e goneInvite) Error() string        { return string(e) }
func (e goneInvite) Is(target error) bool { return target == ErrInvalidCode }

// InviteTarget é o servidor de um código. LinkID só no convite com validade (a
// entrada gasta um uso dele).
type InviteTarget struct {
	ServerID  string
	LinkID    string
	ExpiresAt *time.Time
}

// InviteLinks: o link próprio e os convites com validade (invitelink.Repository).
type InviteLinks interface {
	// Resolve: ErrInvalidCode se não existe. No vencido e no esgotado o servidor
	// vem junto com o erro.
	Resolve(ctx context.Context, code string) (InviteTarget, error)
	// Spend gasta um uso na transação que grava o membro.
	Spend(ctx context.Context, tx pgx.Tx, linkID string) error
	// CodeInUse: o código já é de um link próprio ou de um convite.
	CodeInUse(ctx context.Context, code string) (bool, error)
}

// SetInviteLinks liga o link próprio e os convites com validade (no boot).
func (s *Service) SetInviteLinks(links InviteLinks) { s.links = links }

// ForgetInvitePreviews: o link do servidor mudou, a prévia guardada não vale mais.
func (s *Service) ForgetInvitePreviews(serverID string) { s.previews.forgetServer(serverID) }

// resolveInvite acha o servidor de um código já normalizado.
func (s *Service) resolveInvite(ctx context.Context, code string) (InviteTarget, error) {
	if !validInviteCode(code) {
		return InviteTarget{}, ErrInvalidCode
	}
	serverID, err := s.repository.FindIDByInviteCode(ctx, code)
	if err == nil {
		return InviteTarget{ServerID: serverID}, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return InviteTarget{}, err
	}
	if s.links == nil {
		return InviteTarget{}, ErrInvalidCode
	}
	return s.links.Resolve(ctx, code)
}

// freeInviteCode sorteia um código que não é o link próprio de ninguém.
func (s *Service) freeInviteCode(ctx context.Context) (string, error) {
	for range inviteCodeAttempts {
		code := newInviteCode()
		if s.links == nil {
			return code, nil
		}
		used, err := s.links.CodeInUse(ctx, code)
		if err != nil {
			return "", err
		}
		if !used {
			return code, nil
		}
	}
	return "", errNoFreeCode
}

// inviteReason: o motivo que o app traduz ("" = não existe).
func inviteReason(err error) string {
	switch {
	case errors.Is(err, ErrInviteExpired):
		return "invite_expired"
	case errors.Is(err, ErrInviteExhausted):
		return "invite_exhausted"
	}
	return ""
}

// invalidInviteBody: a resposta 404 de um convite que não vale.
func invalidInviteBody(err error, msg string) map[string]any {
	body := map[string]any{"error": msg}
	if reason := inviteReason(err); reason != "" {
		body["code"] = reason
	}
	return body
}
