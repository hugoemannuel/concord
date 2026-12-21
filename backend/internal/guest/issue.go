package guest

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/permission"

	"github.com/google/uuid"
)

// IssueInput: o acesso que o sistema dá a uma conta, sem link aberto (ADR 0106).
// Hoje é o Salinhas em Jogo: quem pega um lugar numa partida de outro servidor
// entra como visitante só na call dela.
type IssueInput struct {
	ServerID  string
	ChannelID string
	UserID    string
	// IssuedBy: quem originou o acesso (aparece como autor do convite).
	IssuedBy  string
	ExpiresAt time.Time
}

// issuedPerms: na partida a pessoa ouve, fala e transmite.
const issuedPerms = permission.Speak | permission.Stream

// IssuePass dá o acesso de visitante a UserID no canal de voz até ExpiresAt.
// Quem já é membro não precisa: devolve "" sem criar nada. Banido: ErrNotFound.
// O convite gravado tem um token que ninguém recebe, então não abre por link.
func (s *Service) IssuePass(ctx context.Context, in IssueInput) (string, error) {
	ch, err := s.voiceChannel(ctx, in.ChannelID)
	if err != nil {
		return "", err
	}
	if ch.ServerID != in.ServerID {
		return "", ErrNotFound
	}
	if s.ageRestricted(ctx, ch.ServerID, ch.ID) {
		return "", ErrAgeRestricted
	}
	now := s.now()
	inv := &Invite{ID: uuid.NewString(), ServerID: ch.ServerID, ChannelID: ch.ID, CreatedBy: in.IssuedBy, Permissions: issuedPerms, ExpiresAt: in.ExpiresAt, CreatedAt: now}
	if err := s.accountCanJoin(ctx, inv, in.UserID); err != nil {
		if errors.Is(err, ErrAlreadyMember) {
			return "", nil
		}
		return "", err
	}
	if err := s.store.CreateInvite(ctx, inv, hashToken(newToken())); err != nil {
		return "", err
	}
	p, err := s.newPass(ctx, inv, in.UserID)
	if err != nil {
		return "", err
	}
	s.announce(ctx, p)
	return p.ID, nil
}

// EndPassByID encerra um acesso ainda ativo (tira da call e avisa). Acesso que
// já acabou ou não existe: nada a fazer.
func (s *Service) EndPassByID(ctx context.Context, passID, reason string) {
	for _, p := range s.active.matching(func(p Pass) bool { return p.ID == passID }) {
		s.end(ctx, p, reason)
	}
}
