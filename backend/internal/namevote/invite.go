package namevote

import (
	"context"
	"fmt"
	"time"
)

// Invites: quem já recebeu o convite da votação na DM (name_vote_invites).
type Invites interface {
	MarkInvited(ctx context.Context, userID string) (bool, error)
}

// InvitePath: o link do convite. O app que já tem a votação mostra um cartão
// com botão para ele e abre o modal no clique.
const InvitePath = "/votacao-nome"

// brasilia: sem horário de verão desde 2019; fixo evita depender do tzdata.
var brasilia = time.FixedZone("BRT", -3*60*60)

var months = [...]string{"janeiro", "fevereiro", "março", "abril", "maio", "junho",
	"julho", "agosto", "setembro", "outubro", "novembro", "dezembro"}

// deadlineDay: "15 de dezembro", no dia de Brasília.
func deadlineDay(t time.Time) string {
	local := t.In(brasilia)
	return fmt.Sprintf("%d de %s", local.Day(), months[local.Month()-1])
}

// inviteMessage: a DM do Salinha Bot chamando para a votação (texto aprovado).
func inviteMessage(endsAt time.Time, link string) string {
	return "Oi! Vamos lançar o Salinha oficialmente e, como já existe um app com esse nome, " +
		"estamos chamando todo mundo para ajudar a escolher o novo nome. " +
		"Sugira um nome ou vote nos da galera até " + deadlineDay(endsAt) + ".\n\n" + link
}

func (s *Service) WithInvites(inv Invites) *Service {
	s.invites = inv
	return s
}

// Invite: o app (já na versão com o botão) pede o convite ao abrir. O Salinha
// Bot manda a DM uma vez só, e só para quem ainda não votou nem sugeriu.
// false: não mandou (já participou, já recebeu ou falta bot/tabela).
func (s *Service) Invite(ctx context.Context, userID, link string) (bool, error) {
	if err := s.open(); err != nil {
		return false, err
	}
	if s.notifier == nil || s.invites == nil {
		return false, nil
	}
	vote, suggested, err := s.store.Mine(ctx, userID)
	if err != nil || vote != nil || suggested > 0 {
		return false, err
	}
	first, err := s.invites.MarkInvited(ctx, userID)
	if err != nil || !first {
		return false, err
	}
	// Marcado antes de mandar: no máximo uma DM por pessoa, mesmo se falhar.
	if err := s.notifier.Notify(ctx, userID, inviteMessage(*s.endsAt, link)); err != nil {
		return false, err
	}
	return true, nil
}
