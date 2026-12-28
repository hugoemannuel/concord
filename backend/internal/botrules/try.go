package botrules

import (
	"context"
	"encoding/json"
	"errors"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// "Testar agora": faz as ações de verdade, com as permissões do bot, como se quem
// testa tivesse disparado a regra.

// Try é o pedido de teste.
type Try struct {
	Rule     json.RawMessage `json:"rule"`
	ServerID string          `json:"server_id"`
	// ChannelID: onde sai a resposta, que no uso real iria para onde a pessoa está.
	ChannelID string `json:"channel_id"`
}

// Como cada ação se saiu no teste.
const (
	TryOK      = "ok"
	TryFailed  = "failed"
	TrySkipped = "skipped"
)

type TryResult struct {
	Action string `json:"action"`
	Status string `json:"status"`
	Detail string `json:"detail,omitempty"`
}

// Test roda uma regra, salva ou não. A espera entre usos não conta; o limite de
// ações por minuto, sim.
func (s *Service) Test(ctx context.Context, botID, userID string, in Try) ([]TryResult, error) {
	rule, err := ParseOne(in.Rule)
	if err != nil {
		return nil, err
	}
	e := s.engine
	if err := e.canTry(ctx, botID, userID, in); err != nil {
		return nil, err
	}
	occ := &occurrence{botID: botID, serverID: in.ServerID, channelID: in.ChannelID, userID: userID, text: "mensagem de exemplo"}
	if err := e.prepareTry(ctx, rule, occ); err != nil {
		return []TryResult{failed(rule.Actions[0], explain(err))}, nil
	}
	x := e.execution(occ, tryReply{e})
	x.peek = true
	results := []TryResult{}
	for _, a := range inOrder(rule.Actions) {
		results = append(results, x.try(ctx, a))
	}
	return results, nil
}

// canTry: quem testa e o bot estão no servidor, e quem testa vê o canal.
func (e *Engine) canTry(ctx context.Context, botID, userID string, in Try) error {
	if !isID(in.ServerID) || in.ChannelID != "" && !isID(in.ChannelID) {
		return ErrNotThere
	}
	snap, err := e.Perms.Snapshot(ctx, in.ServerID)
	if errors.Is(err, permission.ErrNotMember) || err == nil && !(snap.IsMember(userID) && snap.IsMember(botID)) {
		return ErrNotThere
	}
	if err != nil {
		return err
	}
	if in.ChannelID != "" && !snap.CanView(in.ChannelID, userID) {
		return ErrNotThere
	}
	return nil
}

func (e *Engine) prepareTry(ctx context.Context, rule Rule, occ *occurrence) error {
	if err := e.belongs(ctx, rule.Actions, occ); err != nil {
		return err
	}
	if err := e.identify(ctx, occ); err != nil {
		return err
	}
	occ.options = sampleOptions(rule.Trigger.Options, occ.user)
	return e.spend(rule.Actions, occ)
}

func sampleOptions(options []botcommand.Option, user person) map[string]string {
	samples := map[string]string{
		botcommand.String: "exemplo", botcommand.Integer: "7", botcommand.Number: "7", botcommand.Boolean: "sim",
		botcommand.User: "@" + user.username, botcommand.Channel: "#canal", botcommand.Role: "cargo",
	}
	texts := map[string]string{}
	for _, o := range options {
		texts[o.Name] = samples[o.Type]
	}
	return texts
}

func (x *execution) try(ctx context.Context, a Action) TryResult {
	if a.Type == DoReact || a.Type == DoDeleteMessage {
		return TryResult{Action: a.Type, Status: TrySkipped, Detail: "Só dá para ver com uma mensagem de verdade."}
	}
	if a.Type == DoCloseTicket {
		return TryResult{Action: a.Type, Status: TrySkipped, Detail: "Só dá para ver dentro de um ticket."}
	}
	if err := explain(x.do(ctx, a)); err != nil {
		return failed(a, err)
	}
	return TryResult{Action: a.Type, Status: TryOK}
}

func failed(a Action, err error) TryResult {
	return TryResult{Action: a.Type, Status: TryFailed, Detail: err.Error()}
}

// tryReply manda a resposta no canal escolhido para o teste.
type tryReply struct{ e *Engine }

func (t tryReply) reply(ctx context.Context, occ *occurrence, b body, _ bool) error {
	if occ.channelID == "" {
		return &hiccup{"Escolha em que canal a resposta do teste sai."}
	}
	return t.e.publish(ctx, b.post(message.Room{ChannelID: occ.channelID}, occ.botID))
}
