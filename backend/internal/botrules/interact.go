package botrules

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/interaction"
)

// Handles: um comando ou um botão das regras deste bot.
func (e *Engine) Handles(botID string, ev interaction.Event) bool { return e.ruleOf(botID, ev) != nil }

func (e *Engine) ruleOf(botID string, ev interaction.Event) *liveRule {
	rules := e.index.of(botID)
	switch {
	case rules == nil:
		return nil
	case ev.Type == interaction.TypeCommand && ev.Command != nil:
		return rules.commands[ev.Command.Name]
	case ev.Type == interaction.TypeComponent && ev.Component != nil && ev.Component.Kind == "button":
		return rules.buttons[ev.Component.CustomID]
	}
	return nil
}

// respondTime: quanto a regra tem para trabalhar. O app espera 3 segundos pela
// primeira resposta; a que já começou a sair termina.
const respondTime = 10 * time.Second

// Interact roda a regra e responde por conta própria: assim a falha da resposta
// (o bot não escreve naquele canal) também fica na ficha.
func (e *Engine) Interact(ctx context.Context, botID string, ev interaction.Event) (*interaction.Callback, error) {
	rule := e.ruleOf(botID, ev)
	if rule == nil {
		return nil, errors.New("a regra não existe mais")
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), respondTime)
	defer cancel()
	out := &interactionReply{responder: e.responder, id: ev.ID, token: ev.Token}
	occ := &occurrence{
		botID: botID, serverID: ev.ServerID, channelID: ev.ChannelID, conversationID: ev.ConversationID, userID: ev.User.ID,
	}
	if ev.Command != nil {
		occ.options = e.optionTexts(ctx, rule.Trigger.Options, ev)
	}
	if err := e.admit(ctx, rule, occ); err != nil {
		e.settleRefusal(rule, botID, err)
		return nil, out.tell(ctx, apology(explain(err)))
	}
	x := e.execution(occ, out)
	err := x.perform(ctx, rule.Actions)
	e.settle(rule, botID, err)
	switch {
	case err != nil && !out.done:
		return nil, out.tell(ctx, apology(err))
	case !out.done:
		return nil, out.finish(ctx, ev.Type, x.notes)
	}
	return nil, nil
}

// apology é o que a pessoa lê quando não deu certo. O defeito da regra é assunto
// de quem cuida do bot.
func apology(err error) string {
	var h *hiccup
	if errors.As(err, &h) {
		return h.text
	}
	return "O bot não conseguiu fazer isso. Quem cuida dele já pode ver o motivo."
}

// interactionReply responde a quem usou o comando ou o botão.
type interactionReply struct {
	responder Responder
	id, token string
	// done: já houve resposta.
	done bool
}

func (r *interactionReply) send(ctx context.Context, cb interaction.Callback) error {
	_, err := r.responder.Respond(ctx, r.id, r.token, cb)
	r.done = r.done || err == nil
	return err
}

func (r *interactionReply) reply(ctx context.Context, _ *occurrence, b body, ephemeral bool) error {
	if fold(b.content) == "" && len(b.embeds) == 0 {
		return nil // finish avisa que terminou
	}
	return r.send(ctx, b.callback(ephemeral))
}

// tell responde só para quem usou.
func (r *interactionReply) tell(ctx context.Context, text string) error {
	return r.send(ctx, body{content: text}.callback(true))
}

// finish fecha a interação de uma regra sem resposta: diz o que mudou ou, se não há
// o que dizer, só tira o "esperando" do botão.
func (r *interactionReply) finish(ctx context.Context, kind string, notes []string) error {
	switch {
	case len(notes) > 0:
		return r.tell(ctx, strings.Join(notes, "\n"))
	case kind == interaction.TypeComponent:
		return r.send(ctx, interaction.Callback{Type: interaction.DeferUpdate})
	}
	return r.tell(ctx, "Pronto.")
}

// optionTexts: cada opção do comando como vai no texto. A que a pessoa não
// preencheu fica vazia.
func (e *Engine) optionTexts(ctx context.Context, options []botcommand.Option, ev interaction.Event) map[string]string {
	texts := map[string]string{}
	v := values{Engine: e, occ: &occurrence{serverID: ev.ServerID}}
	for _, o := range options {
		if value, given := ev.Command.Options[o.Name]; given {
			texts[o.Name] = v.optionText(ctx, o, value)
		}
	}
	return texts
}

func (v *values) optionText(ctx context.Context, o botcommand.Option, value any) string {
	switch value := value.(type) {
	case bool:
		if value {
			return "sim"
		}
		return "não"
	case float64:
		return strconv.FormatFloat(value, 'f', -1, 64)
	case string:
		return v.namedText(ctx, o, value)
	}
	return fromPerson(fmt.Sprint(value))
}

// namedText: pessoa, canal e cargo chegam pelo id; o texto com escolhas prontas
// mostra o nome da escolha.
func (v *values) namedText(ctx context.Context, o botcommand.Option, value string) string {
	switch o.Type {
	case botcommand.User:
		if u, err := v.Users.FindByID(ctx, value); err == nil {
			return "@" + u.Username
		}
		return ""
	case botcommand.Channel:
		return "#" + fromPerson(v.lookup(ctx, v.Store.ChannelName, value))
	case botcommand.Role:
		if snap := v.snapshot(ctx); snap != nil {
			return fromPerson(snap.Roles[value].Name)
		}
		return ""
	}
	for _, c := range o.Choices {
		if c.Value == value {
			return c.Name
		}
	}
	return fromPerson(value)
}
