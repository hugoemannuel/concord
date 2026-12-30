package admin

import (
	"context"
	"log"
)

// As ações moram nos domínios donos da regra; o admin só as pede por estas
// interfaces pequenas (ligadas em cmd/wire_admin.go).

// EmailConfirmer: user.Service.
type EmailConfirmer interface {
	MarkEmailVerified(ctx context.Context, userID string) error
}

// SessionEnder: auth.Service (derruba tokens e WebSocket).
type SessionEnder interface {
	RevokeAllSessions(ctx context.Context, userID string) error
}

// Suspender: auth.Service (ADR 0097).
type Suspender interface {
	Suspend(ctx context.Context, userID string) (bool, error)
	Reactivate(ctx context.Context, userID string) (bool, error)
}

// PasswordResetter: auth.Passwords (troca a senha pela provisória
// e derruba as sessões).
type PasswordResetter interface {
	ResetPassword(ctx context.Context, userID string) error
}

// TypingPhraseClearer: typingstyle.Service (ADR 0118).
type TypingPhraseClearer interface {
	ClearPhrase(ctx context.Context, userID string) (bool, error)
}

// CastigoRemover: castigo.Service (remove todos os castigos ativos da pessoa).
type CastigoRemover interface {
	ClearAll(ctx context.Context, userID string) (bool, error)
}

// FounderGranter: badge.FounderGrants.
type FounderGranter interface {
	GrantFounder(ctx context.Context, userID string) (bool, error)
	RevokeFounder(ctx context.Context, userID string) (bool, error)
}

// ModeratorGranter: moderacao.Moderators (ADR 0160).
type ModeratorGranter interface {
	GrantModerator(ctx context.Context, userID string) (bool, error)
	RevokeModerator(ctx context.Context, userID string) (bool, error)
}

// Recorder: quem grava a auditoria (AuditLog).
type Recorder interface {
	Record(ctx context.Context, e Entry) error
}

type targetReader interface {
	Target(ctx context.Context, id string) (Target, error)
}

// ActionOwners: os donos das ações.
type ActionOwners struct {
	Emails      EmailConfirmer
	Sessions    SessionEnder
	Suspensions Suspender
	Founders    FounderGranter
	Moderators  ModeratorGranter
	Passwords   PasswordResetter
	// TypingPhrases: a frase do "digitando" personalizado.
	TypingPhrases TypingPhraseClearer
	// Castigos: remoção dos castigos ativos em todos os servidores.
	Castigos CastigoRemover
	// AccountEdits: troca de @ e e-mail pelo painel (user.AccountService).
	AccountEdits AccountEditor
	// DisplayNames: troca do nome de exibição (user.ProfileService).
	DisplayNames DisplayNameEditor
	// ProfileCleaners: limpeza de avatar, banner, bio e nota (user.ProfileHandler).
	ProfileCleaners ProfileCleaner
	// EmailVerifier: envio de link de confirmação (auth.EmailService; opcional).
	EmailVerifier EmailVerifier
}

// Actions: as ações sobre uma conta, com as travas e a auditoria.
type Actions struct {
	targets targetReader
	owners  ActionOwners
	audit   Recorder
	team    *Team
}

func NewActions(targets targetReader, owners ActionOwners, audit Recorder, team *Team) *Actions {
	return &Actions{targets: targets, owners: owners, audit: audit, team: team}
}

// action: uma ação do painel. run devolve se mudou algo. noTeam: não vale
// para conta do time.
type action struct {
	name        string
	destructive bool
	noTeam      bool
	// bots: vale também para o bot da comunidade.
	bots   bool
	reason string
	run    func(ctx context.Context, id string, t Target) (bool, error)
}

func (a *Actions) ConfirmEmail(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionConfirmEmail, run: a.confirmEmail})
}

func (a *Actions) confirmEmail(ctx context.Context, id string, t Target) (bool, error) {
	if t.Verified {
		return false, nil
	}
	return true, a.owners.Emails.MarkEmailVerified(ctx, id)
}

func (a *Actions) EndSessions(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionEndSessions, destructive: true,
		run: func(ctx context.Context, id string, _ Target) (bool, error) {
			return true, a.owners.Sessions.RevokeAllSessions(ctx, id)
		}})
}

// Suspend: reason é opcional e fica só na auditoria.
func (a *Actions) Suspend(ctx context.Context, actorID, targetID, reason string) (ActionResult, error) {
	reason, err := suspendReason(reason)
	if err != nil {
		return ActionResult{}, err
	}
	return a.do(ctx, actorID, targetID, action{name: ActionSuspend, destructive: true, bots: true, reason: reason,
		run: ignoreTarget(a.owners.Suspensions.Suspend)})
}

func (a *Actions) Reactivate(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionReactivate, bots: true, run: ignoreTarget(a.owners.Suspensions.Reactivate)})
}

func (a *Actions) GrantFounder(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionFounderGrant, run: ignoreTarget(a.owners.Founders.GrantFounder)})
}

func (a *Actions) RevokeFounder(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionFounderRevoke, destructive: true,
		run: ignoreTarget(a.owners.Founders.RevokeFounder)})
}

// GrantModerator: a conta passa a suspender e banir pelo perfil.
func (a *Actions) GrantModerator(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionModeratorGrant, run: ignoreTarget(a.owners.Moderators.GrantModerator)})
}

func (a *Actions) RevokeModerator(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionModeratorRevoke, run: ignoreTarget(a.owners.Moderators.RevokeModerator)})
}

// ResetPassword: a senha da conta vira a provisória (auth.ProvisionalPassword)
// e a pessoa sai de todos os aparelhos. Nunca na própria conta nem em conta
// do time.
func (a *Actions) ResetPassword(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionResetPassword, destructive: true, noTeam: true,
		run: func(ctx context.Context, id string, _ Target) (bool, error) {
			return true, a.owners.Passwords.ResetPassword(ctx, id)
		}})
}

// ClearTypingPhrase: a frase do "digitando" volta à padrão (a animação fica).
func (a *Actions) ClearTypingPhrase(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionClearTyping, run: ignoreTarget(a.owners.TypingPhrases.ClearPhrase)})
}

// RemoveCastigo: remove todos os castigos ativos do usuário em qualquer servidor.
func (a *Actions) RemoveCastigo(ctx context.Context, actorID, targetID string) (ActionResult, error) {
	return a.do(ctx, actorID, targetID, action{name: ActionRemoveCastigo, run: ignoreTarget(a.owners.Castigos.ClearAll)})
}

func ignoreTarget(fn func(ctx context.Context, id string) (bool, error)) func(context.Context, string, Target) (bool, error) {
	return func(ctx context.Context, id string, _ Target) (bool, error) { return fn(ctx, id) }
}

// do: travas → dono → auditoria (só se mudou algo).
func (a *Actions) do(ctx context.Context, actorID, targetID string, act action) (ActionResult, error) {
	t, err := a.targets.Target(ctx, targetID)
	if err != nil {
		return ActionResult{}, err
	}
	if act.bots && t.CommunityBot {
		t.IsBot = false
	}
	if err := checkTarget(t, actorID == targetID, act.destructive); err != nil {
		return ActionResult{}, err
	}
	if act.noTeam && a.team.Has(targetID) {
		return ActionResult{}, ErrTeamTarget
	}
	changed, err := act.run(ctx, targetID, t)
	if err != nil || !changed {
		return ActionResult{}, err
	}
	a.record(ctx, actorID, targetID, act)
	return ActionResult{Changed: true}, nil
}

// record: a ação já aconteceu; a falha da auditoria vai para o log em vez de
// dizer ao time que a ação falhou.
func (a *Actions) record(ctx context.Context, actorID, targetID string, act action) {
	a.recordDetail(ctx, actorID, targetID, act.name, actionDetail(a.team.Has(targetID), act.reason))
}

func (a *Actions) recordDetail(ctx context.Context, actorID, targetID, actionName string, detail map[string]any) {
	err := a.audit.Record(context.WithoutCancel(ctx), Entry{
		ActorID: actorID, Action: actionName, TargetType: TargetUser, TargetID: targetID,
		Detail: detail,
	})
	if err != nil {
		log.Printf("[admin] ERRO auditoria de %s por %s sobre %s: %v", actionName, actorID, targetID, err)
	}
}
