package moderacao

import (
	"context"
	"errors"
	"fmt"
	"log"
	"slices"
	"strings"
	"time"
)

// Suspend suspende a conta por alguns dias (0 = até o time liberar).
func (s *Service) Suspend(ctx context.Context, actorID, reportID string, in SuspendInput) error {
	reason, err := cleanText(in.Reason, maxReason)
	if err != nil || !slices.Contains([]int{0, 1, 7, 30}, in.Days) {
		return ErrInvalid
	}
	rep, err := s.punishable(ctx, reportID)
	if err != nil {
		return err
	}
	p := Punishment{UserID: rep.TargetID, ReportID: &rep.ID, Kind: Suspension, Reason: reason}
	note := "Conta suspensa até o time liberar."
	if in.Days > 0 {
		end := s.Now().Add(time.Duration(in.Days) * 24 * time.Hour)
		p.EndsAt = &end
		note = fmt.Sprintf("Conta suspensa por %d dia(s).", in.Days)
	}
	if _, err := s.punish(ctx, actorID, rep, p, note); err != nil {
		return err
	}
	s.did(ctx, rep, actorID, EventSuspended, map[string]any{"days": in.Days, "reason": reason})
	return nil
}

// punish: fecha a denúncia primeiro (só um do time consegue), grava a punição
// e derruba as sessões. Falhou no meio: a denúncia volta para a fila.
func (s *Service) punish(ctx context.Context, actorID string, rep ReportInfo, p Punishment, note string) (string, error) {
	if err := s.Reports.Close(ctx, actorID, rep.ID, note); err != nil {
		return "", err
	}
	id, err := s.Store.Punish(ctx, p)
	if err == nil {
		_, err = s.Accounts.Suspend(ctx, p.UserID)
	}
	if err == nil {
		return id, nil
	}
	s.undoPunish(context.WithoutCancel(ctx), actorID, rep)
	return "", err
}

// undoPunish: Reactivate também encerra a punição gravada.
func (s *Service) undoPunish(ctx context.Context, actorID string, rep ReportInfo) {
	if _, err := s.Accounts.Reactivate(ctx, rep.TargetID); err != nil {
		log.Printf("[moderacao] ERRO desfazer a punição de %s: %v", rep.TargetID, err)
	}
	if err := s.Reports.Reopen(ctx, actorID, rep.ID); err != nil {
		log.Printf("[moderacao] ERRO reabrir a denúncia %s: %v", rep.ID, err)
	}
}

// Ban bane a conta e dá destino a cada servidor dela.
func (s *Service) Ban(ctx context.Context, actorID, reportID string, in BanInput) error {
	reason, err := cleanText(in.Reason, maxReason)
	if err != nil {
		return err
	}
	rep, err := s.punishable(ctx, reportID)
	if err != nil {
		return err
	}
	owned, err := s.Store.OwnedServers(ctx, rep.TargetID)
	if err != nil {
		return err
	}
	plan, err := planServers(owned, in)
	if err != nil {
		return err
	}
	id, err := s.punish(ctx, actorID, rep, Punishment{UserID: rep.TargetID, ReportID: &rep.ID, Kind: Ban, Reason: reason}, "Conta banida.")
	if err != nil {
		return err
	}
	// A conta já está banida: os servidores seguem mesmo se quem pediu sair da tela.
	ctx = context.WithoutCancel(ctx)
	outcomes := s.settleServers(ctx, rep.TargetID, plan)
	if err := s.Store.SetOutcomes(ctx, id, outcomes); err != nil {
		log.Printf("[moderacao] ERRO gravar o destino dos servidores de %s: %v", rep.TargetID, err)
	}
	s.did(ctx, rep, actorID, EventBanned, map[string]any{"reason": reason, "servers": outcomes})
	s.Mail.SendBan(rep.TargetID, reason, serversSentence(outcomes))
	return nil
}

// serversSentence conta à pessoa o destino dos servidores que ela criou.
func serversSentence(outcomes []ServerOutcome) string {
	names := map[string][]string{}
	for _, o := range outcomes {
		if o.Failed {
			o.Action = ServerKeep
		}
		names[o.Action] = append(names[o.Action], o.Name)
	}
	var parts []string
	for _, a := range []struct{ action, label string }{
		{ServerKeep, "Continuam no ar"}, {ServerTransfer, "Passaram para outra pessoa"}, {ServerDelete, "Foram apagados"},
	} {
		if list := names[a.action]; len(list) > 0 {
			parts = append(parts, a.label+": "+strings.Join(list, ", ")+".")
		}
	}
	if len(parts) == 0 {
		return ""
	}
	return "Servidores que você criou. " + strings.Join(parts, " ")
}

// plannedServer: um servidor com o destino já conferido.
type plannedServer struct {
	ServerOutcome
	newOwnerID string
}

// planServers confere as escolhas antes de punir. Servidor sem escolha fica
// como está (a pessoa pode ter criado outro com a tela aberta).
func planServers(owned []OwnedServer, in BanInput) ([]plannedServer, error) {
	choices := map[string]ServerChoice{}
	for _, c := range in.Servers {
		choices[c.ServerID] = c
	}
	plan := make([]plannedServer, 0, len(owned))
	for _, srv := range owned {
		p, err := planServer(srv, choices[srv.ID], in.ConfirmDelete)
		if err != nil {
			return nil, err
		}
		delete(choices, srv.ID)
		plan = append(plan, p)
	}
	if len(choices) > 0 {
		return nil, ErrServerChoice // servidor que não é (mais) da pessoa
	}
	return plan, nil
}

func planServer(srv OwnedServer, c ServerChoice, confirmed bool) (plannedServer, error) {
	p := plannedServer{ServerOutcome: ServerOutcome{ServerID: srv.ID, Name: srv.Name, Action: c.Action}}
	switch c.Action {
	case "", ServerKeep:
		p.Action = ServerKeep
		return p, nil
	case ServerDelete:
		if !confirmed {
			return p, ErrDeleteConfirm
		}
		return p, nil
	case ServerTransfer:
		i := slices.IndexFunc(srv.Candidates, func(m Candidate) bool { return m.ID == c.NewOwnerID })
		if i < 0 {
			return p, ErrServerChoice
		}
		p.newOwnerID, p.NewOwner = srv.Candidates[i].ID, srv.Candidates[i].Name
		return p, nil
	}
	return p, ErrServerChoice
}

// settleServers aplica o plano; o que falhar fica como estava e aparece no histórico.
func (s *Service) settleServers(ctx context.Context, ownerID string, plan []plannedServer) []ServerOutcome {
	out := make([]ServerOutcome, 0, len(plan))
	for _, p := range plan {
		var err error
		switch p.Action {
		case ServerTransfer:
			err = s.Servers.Transfer(ctx, p.ServerID, ownerID, p.newOwnerID)
		case ServerDelete:
			err = s.Servers.Delete(ctx, p.ServerID)
		}
		if err != nil {
			log.Printf("[moderacao] ERRO %s o servidor %s: %v", p.Action, p.ServerID, err)
			p.Failed = true
		}
		out = append(out, p.ServerOutcome)
	}
	return out
}

// Reactivate devolve a conta e reabre a denúncia. Servidor apagado não volta e
// o passado continua com o novo dono.
func (s *Service) Reactivate(ctx context.Context, actorID, reportID string) error {
	rep, err := s.Reports.Find(ctx, reportID)
	if err != nil {
		return err
	}
	if rep.TargetID == "" {
		return ErrNoTarget
	}
	active, err := s.Store.Active(ctx, rep.TargetID)
	if err != nil {
		return err
	}
	if active == nil || active.ReportID == nil || *active.ReportID != rep.ID {
		return ErrNotPunished
	}
	if _, err := s.Accounts.Reactivate(ctx, rep.TargetID); err != nil {
		return err
	}
	// ErrDuplicate: a outra denúncia já está na fila; a conta voltou do mesmo jeito.
	if err := s.Reports.Reopen(ctx, actorID, rep.ID); err != nil && !errors.Is(err, ErrDuplicate) {
		return err
	}
	s.did(ctx, rep, actorID, EventReactivate, nil)
	return nil
}

// Reopen devolve à fila uma denúncia finalizada sem punição valendo.
func (s *Service) Reopen(ctx context.Context, actorID, reportID string) error {
	rep, err := s.Reports.Find(ctx, reportID)
	if err != nil {
		return err
	}
	if err := s.Reports.Reopen(ctx, actorID, rep.ID); err != nil {
		return err
	}
	s.did(ctx, rep, actorID, EventReopened, nil)
	return nil
}

// ExpireEvery: de quanto em quanto tempo as suspensões vencidas são liberadas.
const ExpireEvery = time.Minute

// Run libera as suspensões vencidas até ctx acabar.
func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(ExpireEvery)
	defer ticker.Stop()
	for {
		s.ReleaseExpired(ctx)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// ReleaseExpired: a conta volta sozinha quando o prazo acaba.
func (s *Service) ReleaseExpired(ctx context.Context) {
	expired, err := s.Store.Expired(ctx, s.Now())
	if err != nil {
		if ctx.Err() == nil {
			log.Printf("[moderacao] %v", err)
		}
		return
	}
	for _, p := range expired {
		s.release(ctx, p)
	}
}

func (s *Service) release(ctx context.Context, p Punishment) {
	// O time pode ter banido a conta depois da listagem: confere antes de soltar.
	active, err := s.Store.Active(ctx, p.UserID)
	if err == nil && (active == nil || active.ID != p.ID) {
		return
	}
	if err == nil {
		_, err = s.Accounts.Reactivate(ctx, p.UserID)
	}
	if err != nil {
		log.Printf("[moderacao] ERRO liberar a conta %s: %v", p.UserID, err)
		return
	}
	if p.ReportID == nil {
		return
	}
	if err := s.Store.AddEvent(ctx, *p.ReportID, "", EventReactivate, map[string]any{"expired": true}); err != nil {
		log.Printf("[moderacao] ERRO %v", err)
	}
	s.Reports.Changed()
}
