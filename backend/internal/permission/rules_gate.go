package permission

import (
	"context"
	"errors"
)

// A trava das regras (ADR 0119): quem entrou num servidor com regras e ainda não
// as aceitou vê e lê, e mais nada. Fica no cálculo das permissões, então toda
// checagem do app (escrever, reagir, entrar em call...) já conta com ela.

// GatedPerms: o que sobra para quem ainda não aceitou as regras.
const GatedPerms = ViewChannel | ReadHistory

// rulesError é um "sem permissão" com o motivo: para o resto do código continua
// sendo ErrMissingPermission.
type rulesError struct{}

func (rulesError) Error() string {
	return "Para participar deste servidor, aceite as regras dele. Se o app não mostrar as regras, atualize a Salinha ou abra o servidor pelo navegador."
}

func (rulesError) Unwrap() error { return ErrMissingPermission }

// ErrRulesPending: a pessoa ainda não aceitou as regras do servidor.
var ErrRulesPending error = rulesError{}

// WithUnaccepted marca no snapshot quem ainda não aceitou as regras (testes e fakes).
func (s *Snapshot) WithUnaccepted(userID string) *Snapshot {
	if s.Unaccepted == nil {
		s.Unaccepted = map[string]bool{}
	}
	s.Unaccepted[userID] = true
	return s
}

// RulesPending: a trava das regras vale para userID agora. O dono e quem tem
// ADMINISTRATOR nunca ficam presos (são eles que mudam as regras).
func (s *Snapshot) RulesPending(userID string) bool {
	return s.Unaccepted[userID] && s.ungated(userID)&Administrator == 0
}

// gate aplica a trava: base são as permissões da pessoa no servidor antes dela,
// perms o que será devolvido (no servidor ou num canal).
func (s *Snapshot) gate(userID string, base, perms int64) int64 {
	if base&Administrator != 0 || !s.Unaccepted[userID] {
		return perms
	}
	return perms & GatedPerms
}

// ByRoles: as permissões de userID só pelos cargos, sem a trava das regras (0 se não
// é membro). Para conferir o posto de alguém, não o que ele pode fazer agora.
func (s *Snapshot) ByRoles(userID string) int64 { return s.ungated(userID) }

// refusal: por que userID não pode algo no servidor.
func (s *Snapshot) refusal(userID string) error {
	if s.Suspended {
		return ErrServerSuspended
	}
	if s.RulesPending(userID) {
		return ErrRulesPending
	}
	return ErrMissingPermission
}

// require: perms (de userID, no servidor ou num canal) têm todos os bits de want.
func (s *Snapshot) require(userID string, perms, want int64) error {
	if s.Suspended {
		return ErrServerSuspended
	}
	if !s.IsMember(userID) {
		return ErrNotMember
	}
	if !Has(perms, want) {
		return s.refusal(userID)
	}
	return nil
}

// OnRulesRefused registra o que fazer quando alguém é barrado por não ter aceitado
// as regras (só no boot). O app que conhece a tela nem tenta; quem cai aqui usa um
// app antigo e precisa saber o que falta.
func (s *Service) OnRulesRefused(fn func(serverID, userID string)) { s.onRulesRefused = fn }

// refuser é quem sabe dizer o motivo da recusa (o Service).
type refuser interface {
	ChannelRefusal(ctx context.Context, channelID, userID string) error
}

// Refusal: a recusa a mostrar quando perms (a interface pequena de quem consome)
// diz que userID não pode algo no canal. Sem o Service por trás, a comum.
func Refusal(ctx context.Context, perms any, channelID, userID string) error {
	if r, ok := perms.(refuser); ok {
		return r.ChannelRefusal(ctx, channelID, userID)
	}
	return ErrMissingPermission
}

// ChannelRefusal: a recusa a mostrar para quem não pode algo no canal. Erro ao
// ler as permissões vira a recusa comum.
func (s *Service) ChannelRefusal(ctx context.Context, channelID, userID string) error {
	snap, err := s.ChannelSnapshot(ctx, channelID)
	if err != nil {
		return ErrMissingPermission
	}
	err = snap.refusal(userID)
	if errors.Is(err, ErrRulesPending) && s.onRulesRefused != nil {
		s.onRulesRefused(snap.ServerID, userID)
	}
	return err
}
