package botrules

import (
	"context"
	"log"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/ticket"
)

// As ações de ticket: um canal privado para quem pediu e a equipe (pacote ticket).

func (x *execution) openTicket(ctx context.Context, a Action) error {
	if x.occ.serverID == "" {
		return &hiccup{"O ticket só abre dentro do servidor. Use lá."}
	}
	opened, err := x.Tickets.Open(ctx, ticket.Request{
		BotID: x.occ.botID, ServerID: x.occ.serverID, FromChannelID: x.occ.channelID,
		OpenerID: x.occ.userID, Username: x.occ.user.username, RoleIDs: a.RoleIDs,
	})
	if err != nil {
		return err
	}
	b := x.body(ctx, a, opened.ChannelID)
	if silent(b.content, b.embeds) { // a variável veio vazia: o botão de fechar sai com a menção
		a.Content = "{usuario}"
		b = x.body(ctx, a, opened.ChannelID)
	}
	x.callTeam(ctx, &b, opened)
	if err := x.publish(ctx, b.post(message.Room{ChannelID: opened.ChannelID}, x.occ.botID)); err != nil {
		// Sem a primeira mensagem não há botão de fechar: o canal vazio não fica.
		if undo := x.Tickets.Undo(context.WithoutCancel(ctx), x.occ.botID, opened.ChannelID); undo != nil {
			log.Printf("[botrules] desfazer o ticket %s: %v", opened.ChannelID, undo)
		}
		return err
	}
	x.notes = append(x.notes, "Pronto! Seu ticket está aberto em **#"+fromPerson(opened.Name)+"**.")
	return nil
}

// callTeam menciona, antes do texto, os cargos da equipe que o bot pode avisar.
func (x *execution) callTeam(ctx context.Context, b *body, opened ticket.Opened) {
	snap := x.snapshot(ctx)
	if snap == nil {
		return
	}
	mentionsAny := permission.Has(snap.Server(x.occ.botID), permission.MentionEveryone)
	var calls []string
	for _, r := range opened.Team {
		call := "@" + message.RoleHandle(r.Name)
		if !(r.Mentionable || mentionsAny) || call == "@" || message.DetectEveryoneMention(call) != "" || slices.Contains(calls, call) {
			continue
		}
		calls = append(calls, call)
		b.roleIDs = append(b.roleIDs, r.ID)
	}
	if len(calls) > 0 {
		b.mentions.Roles = true
		b.content = cut(strings.TrimSpace(strings.Join(calls, " ")+"\n"+b.content), maxContent)
	}
}

// closable: a regra que fecha o ticket só começa dentro de um. Sem isso, a resposta
// ("Fechado!") sairia antes de se saber que não há o que fechar.
func (x *execution) closable(ctx context.Context, actions []Action) error {
	if !slices.ContainsFunc(actions, func(a Action) bool { return a.Type == DoCloseTicket }) {
		return nil
	}
	return x.Tickets.Check(ctx, x.occ.botID, x.occ.channelID)
}

func (x *execution) closeTicket(ctx context.Context) error {
	if !x.answered { // depois, o canal da resposta não existe mais
		if err := x.out.reply(ctx, x.occ, body{content: "Fechando o ticket…"}, true); err != nil {
			return err
		}
	}
	return x.Tickets.Close(ctx, x.occ.botID, x.occ.channelID)
}
