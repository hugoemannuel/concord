package push

import (
	"context"
	"errors"
	"log"
	"slices"
	"sort"
	"strings"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/notifysettings"
	"gin-quickstart/backend/internal/platform/fcm"
	"gin-quickstart/backend/internal/user"
)

// Interfaces pequenas, declaradas aqui (quem consome): o Hub, o notifysettings, o banco e o FCM entram por elas.
type Presence interface {
	// IsAppOpen: o app do celular está aberto (aí não precisa de push; o desktop não conta).
	IsAppOpen(userID string) bool
	EffectiveStatus(userID string) string
}

type SettingsSource interface {
	All(ctx context.Context, userID string) (notifysettings.All, error)
	// AllFor: as preferências de várias pessoas numa consulta (menção em canal).
	AllFor(ctx context.Context, userIDs []string) (map[string]notifysettings.All, error)
}

type Directory interface {
	ChannelName(ctx context.Context, channelID string) (string, error)
	ConversationName(ctx context.Context, conversationID string) (name string, group bool, err error)
	ServerMemberIDs(ctx context.Context, serverID string) ([]string, error)
	MemberIDsByUsername(ctx context.Context, serverID string, usernames []string) ([]string, error)
	// RoleMemberIDs: quem tem algum destes cargos do servidor (menção de cargo).
	RoleMemberIDs(ctx context.Context, serverID string, roleIDs []string) ([]string, error)
}

type ChannelAccess interface {
	CanView(ctx context.Context, channelID, userID string) bool
	// AgeRestricted: canal 18+; a notificação não leva o conteúdo.
	AgeRestricted(ctx context.Context, channelID string) bool
}

type TokenStore interface {
	TokensForUser(ctx context.Context, userID string) ([]string, error)
	TokensForUsers(ctx context.Context, userIDs []string) (map[string][]string, error)
	Delete(ctx context.Context, token string) error
}

type Sender interface {
	Enabled() bool
	Send(ctx context.Context, m fcm.Message) error
}

// Deps junta o que o Notifier usa. Run roda o envio fora do caminho da requisição (padrão: goroutine);
// os testes passam um Run síncrono.
type Deps struct {
	Presence  Presence
	Settings  SettingsSource
	Directory Directory
	Access    ChannelAccess
	Tokens    TokenStore
	Sender    Sender
	// Nicknames: opcional; sem ele, todo mundo vê o nome de exibição.
	Nicknames FriendNicknames
	Run       func(func())
	Now       func() time.Time
}

// Notifier decide quem recebe push (DM, @menção em canal, pedido de amizade) e envia.
type Notifier struct{ Deps }

const sendTimeout = 20 * time.Second

func NewNotifier(d Deps) *Notifier {
	if d.Run == nil {
		d.Run = func(f func()) { go f() }
	}
	if d.Now == nil {
		d.Now = time.Now
	}
	return &Notifier{d}
}

// OnMessage trata uma mensagem nova: DM/grupo para os outros participantes, canal só para menções.
func (n *Notifier) OnMessage(ev message.CreateEvent) {
	if !n.Sender.Enabled() || !pushesMessage(ev.Message) {
		return
	}
	n.Run(func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		switch {
		case ev.ConversationID != nil:
			n.directMessage(ctx, ev)
		case ev.ChannelID != nil:
			n.channelMention(ctx, ev)
		}
	})
}

// pushesMessage: mensagem de sistema (aniversário, Maestro, avisos) não gera
// push, a não ser a que pinga todo mundo: o alerta crítico do servidor dos
// devs (internal/alert, ADR 0071).
func pushesMessage(m message.Message) bool {
	return m.SystemKind == nil || m.MentionEveryone != nil
}

// OnFriendRequest avisa quem recebeu um pedido de amizade.
func (n *Notifier) OnFriendRequest(recipientID string, requester *user.User) {
	if !n.Sender.Enabled() || requester == nil {
		return
	}
	n.Run(func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		n.deliver(ctx, recipientID, fcm.Message{
			Title: "Novo pedido de amizade",
			Body:  requester.DisplayName + " quer ser seu amigo",
			Data:  map[string]string{"type": "friend_request", "username": requester.Username},
		})
	})
}

// CallInvite é uma chamada de DM que acabou de começar a tocar (vem do internal/call pelo wiring).
type CallInvite struct {
	CallID         string
	ConversationID string
	CalleeID       string
	InitiatorID    string
	InitiatorName  string
}

// ReplyCategory é a categoria do app com o botão Responder (mesmo nome em
// mobile/src/features/notifications/lib/quickReply.ts, ADR 0091).
const ReplyCategory = "message_reply"

// callChannel é o canal Android das chamadas, separado do das mensagens (o app o cria).
const callChannel = "chamadas"

// OnCallInvite avisa quem está sendo chamado numa DM e não está com o app aberto.
func (n *Notifier) OnCallInvite(invite CallInvite) {
	if !n.Sender.Enabled() {
		return
	}
	n.Run(func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		if !n.pushable(invite.CalleeID) {
			return
		}
		name := n.namesFor(ctx, invite.InitiatorID, invite.InitiatorName, []string{invite.CalleeID})(invite.CalleeID)
		n.deliver(ctx, invite.CalleeID, fcm.Message{
			Title:   name,
			Body:    "Está te ligando",
			Channel: callChannel,
			Data: map[string]string{
				"type": "call_invite", "call_id": invite.CallID, "conversation_id": invite.ConversationID, "name": name,
			},
		})
	})
}

func authorName(m message.Message) string {
	if m.Author != nil {
		return m.Author.DisplayName
	}
	return "Alguém"
}

// previewBody é o corpo da notificação: o texto, se houver; senão o rótulo da
// visualização única; senão "Enviou um anexo" quando só há mídia.
func previewBody(m message.Message) string {
	if m.ViewOnce != nil && strings.TrimSpace(m.Content) == "" {
		return ViewOncePreview(m.ViewOnce.Kind)
	}
	return Preview(m.Content, hasMedia(m))
}

func hasMedia(m message.Message) bool {
	return len(m.Attachments) > 0 || m.StickerID != nil || m.GifURL != nil
}

// directMessage: só vai ao banco (nome da conversa, tokens) se alguém dos
// outros participantes pode receber push agora.
func (n *Notifier) directMessage(ctx context.Context, ev message.CreateEvent) {
	recipients := n.pushableRecipients(ev.UserIDs, ev.Message.AuthorID)
	if len(recipients) == 0 {
		return
	}
	conversationID := *ev.ConversationID
	name, group, err := n.Directory.ConversationName(ctx, conversationID)
	if err != nil {
		log.Printf("[push] conversa %s: %v", conversationID, err)
		return
	}
	nameFor := n.namesFor(ctx, ev.Message.AuthorID, authorName(ev.Message), recipients)
	n.deliverEach(ctx, recipients, func(userID string) fcm.Message {
		return directMessagePush(ev.Message, conversationID, nameFor(userID), name, group)
	})
}

// directMessagePush: a notificação de uma DM (ou grupo) com o nome do autor
// como quem recebe o vê.
func directMessagePush(m message.Message, conversationID, author, groupName string, group bool) fcm.Message {
	title, header, kind := author, author, "dm"
	if group {
		kind, header = "group", groupName
		if header == "" {
			header = "Grupo"
		}
		title = author + " · " + header
	}
	return fcm.Message{
		Title:    title,
		Body:     previewBody(m),
		Category: ReplyCategory,
		Data: map[string]string{
			"type": "dm", "conversation_id": conversationID, "conversation_type": kind,
			"name": header, "message_id": m.ID,
		},
	}
}

// pushableRecipients: os participantes, menos o autor, que podem receber push agora.
func (n *Notifier) pushableRecipients(userIDs []string, authorID string) []string {
	var out []string
	for _, id := range userIDs {
		if id != authorID && n.pushable(id) {
			out = append(out, id)
		}
	}
	return out
}

// channelMention: mensagem comum de canal não notifica; só quem foi citado (@usuário), o cargo ou o @all.
// Em tópico, também quem participa.
func (n *Notifier) channelMention(ctx context.Context, ev message.CreateEvent) {
	targets, err := n.mentionTargets(ctx, ev)
	if err != nil {
		log.Printf("[push] menções de %s: %v", ev.Message.ID, err)
		return
	}
	if len(targets) == 0 {
		return
	}
	channelID := *ev.ChannelID
	channelName, err := n.Directory.ChannelName(ctx, channelID)
	if err != nil {
		log.Printf("[push] canal %s: %v", channelID, err)
		return
	}
	msg := channelPush(ev, channelName)
	if n.Access.AgeRestricted(ctx, channelID) {
		msg = withoutAdultContent(msg, ev)
	}
	ids := n.reachable(ctx, channelID, targets)
	if len(ids) == 0 {
		return
	}
	// Num @all, uma consulta de preferências e uma de tokens para todos.
	settings, err := n.Settings.AllFor(ctx, ids)
	if err != nil {
		log.Printf("[push] preferências da menção %s: %v", ev.Message.ID, err)
		return
	}
	var send []string
	for _, id := range ids {
		if n.wants(settings[id], ev, id, targets[id]) {
			send = append(send, id)
		}
	}
	n.deliverAll(ctx, send, msg)
}

// channelPush monta a notificação da mensagem de canal ou de tópico. O tipo é o
// mesmo nos dois: o app antigo abre o tópico como abre um canal; o novo usa o
// parent_id para voltar ao canal.
func channelPush(ev message.CreateEvent, channelName string) fcm.Message {
	where := "#" + channelName
	data := map[string]string{
		"type": "mention", "channel_id": *ev.ChannelID, "server_id": ev.ServerID,
		"name": channelName, "message_id": ev.Message.ID,
	}
	if ev.Topic != nil {
		where = channelName
		data["parent_id"] = ev.Topic.ParentID
	}
	return fcm.Message{Title: authorName(ev.Message) + " em " + where, Body: previewBody(ev.Message), Category: ReplyCategory, Data: data}
}

// wants: as preferências da pessoa deixam avisar. Quem ignora @all ou cargo mas
// participa do tópico recebe a mensagem como qualquer outra dele.
func (n *Notifier) wants(all notifysettings.All, ev message.CreateEvent, userID string, how reach) bool {
	rooms, now := notifyRooms(ev), n.Now()
	return allowed(all, ev.ServerID, rooms, how, now) ||
		(ev.Topic != nil && slices.Contains(ev.Topic.MemberIDs, userID) && allowed(all, ev.ServerID, rooms, reachMember, now))
}

// notifyRooms: as salas cujas preferências valem para a mensagem.
func notifyRooms(ev message.CreateEvent) []string {
	if ev.Topic != nil {
		return []string{ev.Topic.ID, ev.Topic.ParentID}
	}
	return []string{*ev.ChannelID}
}

// AgeRestrictedBody: o corpo da notificação de canal 18+. Ela aparece na tela
// bloqueada, para quem estiver perto do celular: só diz que há mensagem.
const AgeRestrictedBody = "Nova mensagem em um canal 18+"

// withoutAdultContent tira o texto da notificação de canal 18+. O título do
// tópico ou do post também sai: ele é escrito por quem o criou.
func withoutAdultContent(m fcm.Message, ev message.CreateEvent) fcm.Message {
	m.Body = AgeRestrictedBody
	if ev.Topic != nil {
		m.Title = authorName(ev.Message) + " em um canal 18+"
		m.Data["name"] = "Canal 18+" // o app antigo mostra no topo ao abrir
	}
	return m
}

// reachable: dos alvos, quem vê o canal e pode receber push agora (offline
// e fora do "não perturbe"), em ordem estável. Só memória e o cache de
// permissões: o banco fica para quem sobra.
func (n *Notifier) reachable(ctx context.Context, channelID string, targets map[string]reach) []string {
	ids := make([]string, 0, len(targets))
	for id := range targets {
		if n.pushable(id) && n.Access.CanView(ctx, channelID, id) {
			ids = append(ids, id)
		}
	}
	sort.Strings(ids) // ordem estável: o envio não depende da ordem do mapa
	return ids
}

// pushable: quem está com o app do celular aberto recebe por ele (o desktop
// não conta); "não perturbe" não recebe. Aqui só pega quem está conectado; o
// "não perturbe" de quem está com o app fechado sai na consulta dos tokens.
func (n *Notifier) pushable(userID string) bool {
	return !n.Presence.IsAppOpen(userID) && n.Presence.EffectiveStatus(userID) != "dnd"
}

// deliver manda para todos os aparelhos da pessoa, se ela não está com o app do celular aberto nem em Não perturbar.
func (n *Notifier) deliver(ctx context.Context, userID string, m fcm.Message) {
	if !n.pushable(userID) {
		return
	}
	tokens, err := n.Tokens.TokensForUser(ctx, userID)
	if err != nil {
		log.Printf("[push] tokens de %s: %v", userID, err)
		return
	}
	n.sendTo(ctx, userID, tokens, m)
}

// deliverAll manda a mesma notificação a todos.
func (n *Notifier) deliverAll(ctx context.Context, userIDs []string, m fcm.Message) {
	n.deliverEach(ctx, userIDs, func(string) fcm.Message { return m })
}

// deliverEach: os tokens de todos numa consulta, e um envio por aparelho com a
// notificação de cada pessoa.
func (n *Notifier) deliverEach(ctx context.Context, userIDs []string, messageFor func(userID string) fcm.Message) {
	if len(userIDs) == 0 {
		return
	}
	tokens, err := n.Tokens.TokensForUsers(ctx, userIDs)
	if err != nil {
		log.Printf("[push] tokens de %d pessoas: %v", len(userIDs), err)
		return
	}
	for _, id := range userIDs {
		n.sendTo(ctx, id, tokens[id], messageFor(id))
	}
}

// sendTo manda m a cada aparelho; token que o FCM não reconhece mais é apagado.
func (n *Notifier) sendTo(ctx context.Context, userID string, tokens []string, m fcm.Message) {
	for _, token := range tokens {
		m.Token = token
		err := n.Sender.Send(ctx, m)
		switch {
		case errors.Is(err, fcm.ErrUnregistered):
			if delErr := n.Tokens.Delete(ctx, token); delErr != nil {
				log.Printf("[push] apagando token inválido: %v", delErr)
			}
		case err != nil:
			log.Printf("[push] envio para %s: %v", userID, err)
		}
	}
}
