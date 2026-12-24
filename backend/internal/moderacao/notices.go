package moderacao

import (
	"context"
	"fmt"
	"log"
	"time"
)

// NoticePath: o link do aviso na DM. O app mostra um cartão para ele, com o
// botão de se explicar; quem não tem o cartão abre a página pelo link.
const NoticePath = "/aviso/"

// brasilia: sem horário de verão desde 2019; fixo evita depender do tzdata.
var brasilia = time.FixedZone("BRT", -3*60*60)

func noticeMessage(in NoticeInput, deadline time.Time, link string) string {
	text := in.Text + "\n\n**Motivo:** " + Rules[in.Rule]
	if len(in.Items) > 0 {
		text += "\n**O que precisa mudar:** " + itemList(in.Items)
	}
	return fmt.Sprintf("%s\n**Prazo para responder:** %s (horário de Brasília)\n\n%s",
		text, deadline.In(brasilia).Format("02/01/2006 às 15:04"), link)
}

func cleanedMessage(items []string) string {
	return "O time da Salinha removeu do seu perfil: " + itemList(items) + ". Isso ia contra as regras de conduta."
}

const closedMessage = "O time da Salinha analisou o seu caso e encerrou o aviso. Nenhuma punição foi aplicada."

// Notify manda o aviso na DM do Salinha Bot. origin: o endereço do servidor,
// para o link abrir no mesmo lugar.
func (s *Service) Notify(ctx context.Context, actorID, reportID, origin string, in NoticeInput) error {
	in, err := in.validated()
	if err != nil {
		return err
	}
	rep, err := s.openReport(ctx, reportID)
	if err != nil {
		return err
	}
	deadline := s.Now().Add(time.Duration(in.Days) * 24 * time.Hour)
	id, err := s.Store.AddNotice(ctx, Notice{ReportID: rep.ID, UserID: rep.TargetID, Rule: in.Rule, Items: in.Items, Text: in.Text, Deadline: deadline})
	if err != nil {
		return err
	}
	if err := s.Bot.Notify(ctx, rep.TargetID, noticeMessage(in, deadline, origin+NoticePath+id)); err != nil {
		// Sem a DM não houve aviso: o prazo não pode correr.
		if undo := s.Store.DeleteNotice(context.WithoutCancel(ctx), id); undo != nil {
			return fmt.Errorf("mandar o aviso: %w (e desfazer: %v)", err, undo)
		}
		return fmt.Errorf("mandar o aviso: %w", err)
	}
	s.did(ctx, rep, actorID, EventNotice, map[string]any{"rule": Rules[in.Rule], "items": in.Items, "days": in.Days, "text": in.Text})
	return nil
}

// Notice: o aviso para a própria pessoa. Abrir pela primeira vez conta como visto.
func (s *Service) Notice(ctx context.Context, userID, id string) (NoticeView, error) {
	n, err := s.Store.FindNotice(ctx, id, userID)
	if err != nil {
		return NoticeView{}, err
	}
	s.markSeen(ctx, id)
	return n.view(), nil
}

// markSeen: a falha só vai para o log, a pessoa não pode ficar sem ler o aviso.
func (s *Service) markSeen(ctx context.Context, id string) {
	first, err := s.Store.MarkSeen(ctx, id)
	if err != nil {
		log.Printf("[moderacao] ERRO marcar o aviso %s como visto: %v", id, err)
		return
	}
	if first {
		s.Reports.Changed()
	}
}

// Explain guarda a explicação da pessoa: uma por aviso, enquanto a denúncia
// estiver aberta (depois do prazo também vale, se o time ainda não decidiu).
func (s *Service) Explain(ctx context.Context, userID, id, raw string) (NoticeView, error) {
	text, err := cleanText(raw, maxText)
	if err != nil {
		return NoticeView{}, err
	}
	n, err := s.Store.FindNotice(ctx, id, userID)
	if err != nil {
		return NoticeView{}, err
	}
	switch {
	case n.ExplainedAt != nil:
		return NoticeView{}, ErrAnswered
	case !n.view().CanExplain:
		return NoticeView{}, ErrClosed
	}
	first, err := s.Store.Explain(ctx, id, text)
	if err != nil {
		return NoticeView{}, err
	}
	if !first {
		return NoticeView{}, ErrAnswered
	}
	now := s.Now()
	n.Explanation, n.ExplainedAt = text, &now
	if err := s.Store.AddEvent(ctx, n.ReportID, "", EventExplained, map[string]any{"text": text, "late": now.After(n.Deadline)}); err != nil {
		return NoticeView{}, err
	}
	s.Reports.Changed()
	return n.view(), nil
}

// ReportClosed: o time finalizou sem punir; quem tinha sido avisado fica sabendo.
func (s *Service) ReportClosed(ctx context.Context, reportID, userID string) {
	if had, err := s.Store.HasNotice(ctx, reportID); err == nil && had {
		s.tell(ctx, userID, closedMessage)
	}
}
