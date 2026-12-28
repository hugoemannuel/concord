package moderacao

import (
	"context"
	"errors"
	"log"
	"time"
)

type store interface {
	IsBot(ctx context.Context, userID string) (bool, error)
	AddNotice(ctx context.Context, n Notice) (string, error)
	DeleteNotice(ctx context.Context, id string) error
	FindNotice(ctx context.Context, id, userID string) (Notice, error)
	Explain(ctx context.Context, id, text string) (bool, error)
	HasNotice(ctx context.Context, reportID string) (bool, error)
	MarkSeen(ctx context.Context, id string) (bool, error)
	AddEvent(ctx context.Context, reportID, actorID, kind string, detail any) error
	Events(ctx context.Context, reportID string) ([]Event, error)
	Active(ctx context.Context, userID string) (*Punishment, error)
	Punish(ctx context.Context, p Punishment) (string, error)
	SetOutcomes(ctx context.Context, id string, outcomes []ServerOutcome) error
	Expired(ctx context.Context, now time.Time) ([]Punishment, error)
	OwnedServers(ctx context.Context, ownerID string) ([]OwnedServer, error)
}

// ReportInfo: o que a moderação precisa saber da denúncia. ServerID: o
// servidor cujo perfil próprio foi denunciado (vazio = só o perfil global).
// OfServer: a denúncia é do servidor, e TargetID é o dono dele.
type ReportInfo struct {
	ID       string
	Open     bool
	TargetID string
	ServerID string
	OfServer bool
}

// Reports: a fila de denúncias (report.Service). Close e Reopen conferem quem
// é do time e avisam a fila em tempo real.
type Reports interface {
	Find(ctx context.Context, id string) (ReportInfo, error)
	Close(ctx context.Context, actorID, id, note string) error
	Reopen(ctx context.Context, actorID, id string) error
	Changed()
}

// Accounts: suspender e reativar (auth.Service).
type Accounts interface {
	Suspend(ctx context.Context, userID string) (bool, error)
	Reactivate(ctx context.Context, userID string) (bool, error)
}

// Bot: a DM do Salinha Bot.
type Bot interface {
	Notify(ctx context.Context, userID, text string) error
}

// Cleaner tira itens do perfil (serverID: também do perfil daquele servidor).
type Cleaner interface {
	Clean(ctx context.Context, userID, serverID string, items []string) error
}

// Servers: os donos das regras de posse e de exclusão de servidor.
type Servers interface {
	Transfer(ctx context.Context, serverID, fromID, toID string) error
	Delete(ctx context.Context, serverID string) error
}

// BanMailer manda o e-mail do banimento, se o endereço estiver confirmado. Não
// segura a resposta nem desfaz o banimento se falhar.
type BanMailer interface {
	SendBan(userID, reason, servers string)
}

// Auditor grava na auditoria do painel (admin.AuditLog).
type Auditor interface {
	Record(ctx context.Context, actorID, action, targetID string, detail map[string]any) error
}

type Deps struct {
	Store    store
	Reports  Reports
	Accounts Accounts
	Bot      Bot
	Cleaner  Cleaner
	Servers  Servers
	Mail     BanMailer
	Audit    Auditor
	// Team: contas do time não são punidas por aqui.
	Team func(userID string) bool
	Now  func() time.Time
}

type Service struct{ Deps }

func NewService(d Deps) *Service {
	if d.Now == nil {
		d.Now = time.Now
	}
	return &Service{Deps: d}
}

// openReport: a denúncia aberta com a conta denunciada ainda existindo.
func (s *Service) openReport(ctx context.Context, id string) (ReportInfo, error) {
	rep, err := s.Reports.Find(ctx, id)
	switch {
	case err != nil:
		return rep, err
	case !rep.Open:
		return rep, ErrClosed
	case rep.TargetID == "":
		return rep, ErrNoTarget
	}
	return rep, nil
}

// protected: conta do time ou de bot.
func (s *Service) protected(ctx context.Context, userID string) (bool, error) {
	if s.Team(userID) {
		return true, nil
	}
	return s.Store.IsBot(ctx, userID)
}

// punishable: denúncia aberta sobre uma conta que pode ser punida.
func (s *Service) punishable(ctx context.Context, id string) (ReportInfo, error) {
	rep, err := s.openReport(ctx, id)
	if err != nil {
		return rep, err
	}
	blocked, err := s.protected(ctx, rep.TargetID)
	if err == nil && blocked {
		err = ErrProtected
	}
	return rep, err
}

// Case: histórico, punição valendo e servidores da pessoa.
func (s *Service) Case(ctx context.Context, reportID string) (Case, error) {
	rep, err := s.Reports.Find(ctx, reportID)
	if err != nil {
		return Case{}, err
	}
	out := Case{Servers: []OwnedServer{}}
	if out.Events, err = s.Store.Events(ctx, reportID); err != nil || rep.TargetID == "" {
		return out, err
	}
	if out.Protected, err = s.protected(ctx, rep.TargetID); err != nil {
		if errors.Is(err, ErrNoTarget) {
			err = nil
		}
		return out, err
	}
	if out.Punishment, err = s.Store.Active(ctx, rep.TargetID); err != nil {
		return out, err
	}
	out.Servers, err = s.Store.OwnedServers(ctx, rep.TargetID)
	return out, err
}

// did: a ação já aconteceu. A falha do histórico ou da auditoria vai para o
// log em vez de dizer ao time que a ação falhou.
func (s *Service) did(ctx context.Context, rep ReportInfo, actorID, kind string, detail map[string]any) {
	ctx = context.WithoutCancel(ctx)
	if err := s.Store.AddEvent(ctx, rep.ID, actorID, kind, detail); err != nil {
		log.Printf("[moderacao] ERRO %v", err)
	}
	if err := s.Audit.Record(ctx, actorID, "denuncia."+kind, rep.TargetID, map[string]any{"denuncia": rep.ID}); err != nil {
		log.Printf("[moderacao] ERRO auditoria de %s sobre %s: %v", kind, rep.TargetID, err)
	}
	s.Reports.Changed()
}

// tell: DM que acompanha uma ação já feita; a falha só vai para o log.
func (s *Service) tell(ctx context.Context, userID, text string) {
	if err := s.Bot.Notify(context.WithoutCancel(ctx), userID, text); err != nil {
		log.Printf("[moderacao] DM para %s: %v", userID, err)
	}
}

// Clean tira itens do perfil e conta à pessoa o que saiu.
func (s *Service) Clean(ctx context.Context, actorID, reportID string, items []string) error {
	items, err := cleanItems(items)
	if err != nil || len(items) == 0 {
		return ErrInvalid
	}
	rep, err := s.punishable(ctx, reportID)
	if err != nil {
		return err
	}
	if rep.OfServer {
		return ErrInvalid // o perfil do dono não é o que foi denunciado
	}
	if err := s.Cleaner.Clean(ctx, rep.TargetID, rep.ServerID, items); err != nil {
		return err
	}
	s.did(ctx, rep, actorID, EventCleaned, map[string]any{"items": items})
	s.tell(ctx, rep.TargetID, cleanedMessage(items))
	return nil
}
