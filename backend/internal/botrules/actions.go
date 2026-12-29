package botrules

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"math/rand/v2"
	"slices"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/richmessage"
)

// replier leva a resposta da regra: na conversa, na interação ou no teste.
type replier interface {
	reply(ctx context.Context, occ *occurrence, b body, ephemeral bool) error
}

// execution é uma regra rodando.
type execution struct {
	*values
	out replier
	// notes: o que mudou para a pessoa, para o botão que não tem resposta própria.
	notes []string
	// answered: a regra já respondeu a quem disparou.
	answered bool
}

func (e *Engine) execution(occ *occurrence, out replier) *execution {
	return &execution{values: &values{Engine: e, occ: occ, known: map[string]string{}}, out: out}
}

// inOrder põe a resposta depois do resto ("Cargo dado!" só sai se o cargo foi dado) e o
// fechar o ticket no fim: ele leva o canal embora, com a resposta junto.
func inOrder(actions []Action) []Action {
	ordered := slices.Clone(actions)
	slices.SortStableFunc(ordered, func(a, b Action) int { return cmp.Compare(a.turn(), b.turn()) })
	return ordered
}

func (a Action) turn() int {
	switch {
	case a.Type == DoCloseTicket:
		return 2
	case a.answers():
		return 1
	}
	return 0
}

// perform faz as ações e para na primeira que falha.
func (x *execution) perform(ctx context.Context, actions []Action) error {
	if err := explain(x.closable(ctx, actions)); err != nil {
		return err
	}
	for _, a := range inOrder(actions) {
		if err := explain(x.do(ctx, a)); err != nil {
			return err
		}
	}
	return nil
}

// do faz uma ação, sempre em nome do bot e com as permissões dele.
func (x *execution) do(ctx context.Context, a Action) error {
	switch a.Type {
	case DoReply, DoRandomReply:
		return x.answer(ctx, a)
	case DoSendMessage:
		return x.sendMessage(ctx, a)
	case DoDM:
		return x.dm(ctx, a)
	case DoReact:
		return x.react(ctx, a.Emoji)
	case DoAddRole, DoRemoveRole, DoToggleRole:
		return x.changeRole(ctx, a)
	case DoDeleteMessage:
		return x.deleteMessage(ctx)
	case DoOpenTicket:
		return x.openTicket(ctx, a)
	case DoCloseTicket:
		return x.closeTicket(ctx)
	}
	return fmt.Errorf("ação desconhecida: %q", a.Type)
}

func (x *execution) answer(ctx context.Context, a Action) error {
	if a.Type == DoRandomReply {
		a.Content = a.Options[rand.IntN(len(a.Options))]
	}
	x.answered = true
	return x.out.reply(ctx, x.occ, x.body(ctx, a, x.occ.channelID), a.Ephemeral)
}

func (x *execution) sendMessage(ctx context.Context, a Action) error {
	if x.occ.userID == "" { // horário: o servidor é o do canal
		server, err := x.Perms.ChannelServerID(ctx, a.ChannelID)
		if err != nil {
			return err
		}
		x.occ.serverID = server
	}
	return x.publish(ctx, x.body(ctx, a, a.ChannelID).post(message.Room{ChannelID: a.ChannelID}, x.occ.botID))
}

// publish manda a mensagem. A que ficou sem nada (a variável veio vazia) não sai, e
// não é erro da regra.
func (e *Engine) publish(ctx context.Context, p message.RichPost) error {
	if silent(p.Content, p.Embeds) {
		return nil
	}
	_, err := e.Sender.Publish(ctx, p)
	return err
}

// silent: não sobrou nada para dizer.
func silent(content string, embeds []richmessage.Embed) bool {
	return fold(content) == "" && len(embeds) == 0
}

func (x *execution) dm(ctx context.Context, a Action) error {
	if _, ok := x.dms.Allow(x.occ.botID + "|" + x.occ.userID); !ok {
		return &hiccup{"O bot já te mandou mensagens demais agora."}
	}
	conv, err := x.DMs.GetOrCreateWith(ctx, x.occ.botID, x.occ.userID)
	if err != nil {
		return err
	}
	return x.publish(ctx, x.body(ctx, a, "").post(message.Room{ConversationID: conv.ID}, x.occ.botID))
}

func (x *execution) react(ctx context.Context, emoji string) error {
	in := message.ReactionInput{Emoji: emoji}
	if x.occ.channelID == "" {
		return x.Messages.AddConversationReaction(ctx, x.occ.conversationID, x.occ.messageID, x.occ.botID, in)
	}
	perms, err := x.Perms.ChannelPerms(ctx, x.occ.channelID, x.occ.botID)
	if err != nil {
		return err
	}
	if !permission.Has(perms, permission.ViewChannel|permission.AddReactions) {
		return &fault{"Falta ao bot a permissão Adicionar reações."}
	}
	return x.Messages.AddChannelReaction(ctx, x.occ.channelID, x.occ.messageID, x.occ.botID, in)
}

func (x *execution) deleteMessage(ctx context.Context) error {
	if x.occ.channelID == "" {
		return &hiccup{"No privado, o bot não apaga a sua mensagem."}
	}
	return x.Messages.DeleteChannelMessage(ctx, x.occ.channelID, x.occ.messageID, x.occ.botID)
}

func (x *execution) changeRole(ctx context.Context, a Action) error {
	snap, err := x.Perms.Snapshot(ctx, x.occ.serverID)
	if err != nil {
		return err
	}
	has := slices.Contains(snap.MemberRoles[x.occ.userID], a.RoleID)
	add := a.Type == DoAddRole || a.Type == DoToggleRole && !has
	if add == has { // já está como a regra quer
		x.note(add, snap.Roles[a.RoleID].Name)
		return nil
	}
	if _, err := x.Roles.SetMemberRole(ctx, x.occ.serverID, x.occ.botID, x.occ.userID, a.RoleID, add); err != nil {
		return err
	}
	x.note(add, snap.Roles[a.RoleID].Name)
	return nil
}

func (x *execution) note(has bool, roleName string) {
	if has {
		x.notes = append(x.notes, fmt.Sprintf("Agora você tem o cargo **%s**.", fromPerson(roleName)))
	} else {
		x.notes = append(x.notes, fmt.Sprintf("Você não tem mais o cargo **%s**.", fromPerson(roleName)))
	}
}

// chatReply responde na conversa, citando a mensagem.
type chatReply struct{ e *Engine }

func (c chatReply) reply(ctx context.Context, occ *occurrence, b body, _ bool) error {
	p := b.post(occ.room(), occ.botID)
	if occ.messageID == "" {
		return c.e.publish(ctx, p)
	}
	p.ReplyToID = &occ.messageID
	err := c.e.publish(ctx, p)
	if errors.Is(err, message.ErrInvalidReply) { // a própria regra a apagou
		p.ReplyToID = nil
		return c.e.publish(ctx, p)
	}
	return err
}
