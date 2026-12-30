package moderacao

import (
	"context"
	"log"
	"slices"
	"time"
)

// Punição direta pelo perfil, sem denúncia (ADR 0160): o time e os moderadores
// globais suspendem com prazo, banem e reativam. Moderador não age sobre o
// time, outro moderador nem uma punição que o time aplicou.

// directMinutes: os prazos da suspensão direta (10 min, 1 h, 1, 7 e 30 dias).
var directMinutes = []int{10, 60, 24 * 60, 7 * 24 * 60, 30 * 24 * 60}

// Ações da punição direta na auditoria do painel.
const (
	AuditSuspended   = "moderacao.suspensao"
	AuditBanned      = "moderacao.banimento"
	AuditReactivated = "moderacao.reativacao"
)

type directStore interface {
	DirectTarget(ctx context.Context, userID string) (DirectTarget, error)
	IsModerator(ctx context.Context, userID string) (bool, error)
	Active(ctx context.Context, userID string) (*Punishment, error)
	Punish(ctx context.Context, p Punishment) (string, error)
}

type DirectDeps struct {
	Store    directStore
	Accounts Accounts
	Mail     BanMailer
	Audit    Auditor
	Team     func(userID string) bool
	Now      func() time.Time
}

type Direct struct{ DirectDeps }

func NewDirect(d DirectDeps) *Direct {
	if d.Now == nil {
		d.Now = time.Now
	}
	return &Direct{DirectDeps: d}
}

// Access: o que a pessoa pode. Grant (dar o papel) é só do time.
type Access struct {
	Punish bool `json:"can_punish"`
	Grant  bool `json:"can_grant"`
}

func (d *Direct) Access(ctx context.Context, userID string) (Access, error) {
	if d.Team(userID) {
		return Access{Punish: true, Grant: true}, nil
	}
	moderator, err := d.Store.IsModerator(ctx, userID)
	return Access{Punish: moderator}, err
}

// DirectStatus: a conta como a janela "Moderar" a mostra. Blocked é o código
// do motivo de não dar para agir (vazio = dá).
type DirectStatus struct {
	Moderator  bool        `json:"moderator"`
	Suspended  bool        `json:"suspended"`
	Punishment *Punishment `json:"punishment"`
	Blocked    string      `json:"blocked"`
}

// directCase: a conta-alvo e a punição valendo.
type directCase struct {
	DirectTarget
	active *Punishment
}

func (d *Direct) read(ctx context.Context, targetID string) (directCase, error) {
	t, err := d.Store.DirectTarget(ctx, targetID)
	if err != nil {
		return directCase{}, err
	}
	active, err := d.Store.Active(ctx, targetID)
	return directCase{DirectTarget: t, active: active}, err
}

// check: as travas de toda ação direta.
func (d *Direct) check(actorID, targetID string, c directCase) error {
	if actorID == targetID {
		return ErrSelf
	}
	if c.Untouchable || d.Team(targetID) {
		return ErrProtected
	}
	if d.Team(actorID) {
		return nil
	}
	if c.Moderator {
		return ErrModerator
	}
	if c.Suspended && (c.active == nil || !c.active.ByModerator) {
		return ErrTeamPunished
	}
	return nil
}

func (d *Direct) Status(ctx context.Context, actorID, targetID string) (DirectStatus, error) {
	c, err := d.read(ctx, targetID)
	if err != nil {
		return DirectStatus{}, err
	}
	return DirectStatus{Moderator: c.Moderator, Suspended: c.Suspended, Punishment: c.active,
		Blocked: refusalCode(d.check(actorID, targetID, c))}, nil
}

// DirectSuspendInput: Minutes é um dos directMinutes.
type DirectSuspendInput struct {
	Minutes int    `json:"minutes"`
	Reason  string `json:"reason"`
}

func (d *Direct) Suspend(ctx context.Context, actorID, targetID string, in DirectSuspendInput) error {
	reason, err := cleanText(in.Reason, maxReason)
	if err != nil || !slices.Contains(directMinutes, in.Minutes) {
		return ErrInvalid
	}
	end := d.Now().Add(time.Duration(in.Minutes) * time.Minute)
	if err := d.punish(ctx, actorID, Punishment{UserID: targetID, Kind: Suspension, Reason: reason, EndsAt: &end}); err != nil {
		return err
	}
	d.record(ctx, actorID, AuditSuspended, targetID, map[string]any{"motivo": reason, "minutos": in.Minutes})
	return nil
}

// Ban: sem data para voltar. Os servidores da pessoa ficam como estão (dar
// outro destino é só pela denúncia, com o time).
func (d *Direct) Ban(ctx context.Context, actorID, targetID, reason string) error {
	reason, err := cleanText(reason, maxReason)
	if err != nil {
		return err
	}
	if err := d.punish(ctx, actorID, Punishment{UserID: targetID, Kind: Ban, Reason: reason}); err != nil {
		return err
	}
	d.record(ctx, actorID, AuditBanned, targetID, map[string]any{"motivo": reason})
	d.Mail.SendBan(targetID, reason, "")
	return nil
}

// punish confere as travas, grava a punição e derruba as sessões. Se a conta
// não chegou a ser suspensa, a punição gravada é desfeita.
func (d *Direct) punish(ctx context.Context, actorID string, p Punishment) error {
	c, err := d.read(ctx, p.UserID)
	if err != nil {
		return err
	}
	if err := d.check(actorID, p.UserID, c); err != nil {
		return err
	}
	p.ByModerator = !d.Team(actorID)
	if _, err := d.Store.Punish(ctx, p); err != nil {
		return err
	}
	// Já suspensa: a punição nova só troca o motivo e o prazo.
	if _, err = d.Accounts.Suspend(ctx, p.UserID); err != nil && !c.Suspended {
		if _, undo := d.Accounts.Reactivate(context.WithoutCancel(ctx), p.UserID); undo != nil {
			log.Printf("[moderacao] ERRO desfazer a punição de %s: %v", p.UserID, undo)
		}
	}
	return err
}

func (d *Direct) Reactivate(ctx context.Context, actorID, targetID string) error {
	c, err := d.read(ctx, targetID)
	if err != nil {
		return err
	}
	if err := d.check(actorID, targetID, c); err != nil {
		return err
	}
	if !c.Suspended {
		return ErrNotPunished
	}
	if _, err := d.Accounts.Reactivate(ctx, targetID); err != nil {
		return err
	}
	d.record(ctx, actorID, AuditReactivated, targetID, nil)
	return nil
}

// record: a ação já aconteceu; a falha da auditoria vai para o log.
func (d *Direct) record(ctx context.Context, actorID, action, targetID string, detail map[string]any) {
	if err := d.Audit.Record(context.WithoutCancel(ctx), actorID, action, targetID, detail); err != nil {
		log.Printf("[moderacao] ERRO auditoria de %s por %s sobre %s: %v", action, actorID, targetID, err)
	}
}
