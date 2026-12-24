package webhook

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"log"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/google/uuid"
)

// Sender publica e edita em nome do webhook (message.RichSender).
type Sender interface {
	Publish(ctx context.Context, p message.RichPost) (*message.Message, error)
	Edit(ctx context.Context, e message.RichEdit) (*message.Message, error)
	Delete(ctx context.Context, room message.Room, messageID, authorID string) error
}

// User é o lado de quem tem o endereço: mandar, editar e apagar, sem login.
type User struct {
	store    store
	channels Channels
	perms    Permissions
	sender   Sender
}

func NewUser(d Deps, sender Sender) *User {
	return &User{store: d.Store, channels: d.Channels, perms: d.Perms, sender: sender}
}

// Open confere o id e o token. Os dois errados dão o mesmo ErrNotFound, e a
// comparação leva o mesmo tempo qualquer que seja o token.
func (u *User) Open(ctx context.Context, id, token string) (*Webhook, error) {
	if uuid.Validate(id) != nil {
		return nil, ErrNotFound
	}
	w, err := u.store.Find(ctx, id)
	if err != nil {
		return nil, err
	}
	got, want := sha256.Sum256([]byte(token)), sha256.Sum256([]byte(w.Token))
	if subtle.ConstantTimeCompare(got[:], want[:]) != 1 {
		return nil, ErrNotFound
	}
	return w, nil
}

// Room é onde escrever: o canal do webhook ou, com threadID, um tópico dele.
func (u *User) Room(ctx context.Context, w *Webhook, threadID string) (message.Room, error) {
	if threadID == "" {
		return message.Room{ChannelID: w.ChannelID}, nil
	}
	if uuid.Validate(threadID) != nil {
		return message.Room{}, ErrThreadNotFound
	}
	topic, err := u.channels.FindByID(ctx, threadID)
	if err != nil || topic.Type != channel.TypeTopic || topic.ParentID == nil || *topic.ParentID != w.ChannelID {
		return message.Room{}, ErrThreadNotFound
	}
	if u.locked(ctx, threadID) {
		return message.Room{}, ErrThreadLocked
	}
	return message.Room{ChannelID: threadID}, nil
}

// locked: a moderação fechou o tópico. Sem conseguir ler, trata como fechado.
func (u *User) locked(ctx context.Context, threadID string) bool {
	snap, err := u.perms.ChannelSnapshot(ctx, threadID)
	if err != nil {
		log.Printf("[webhook] permissões do tópico: %v", err)
		return true
	}
	ref, ok := snap.Topic(threadID)
	return !ok || ref.Locked
}

// Send publica a mensagem. Não passa pelo modo lento (tem limite próprio) nem é
// lida como comando. @all e cargo valem pela permissão de quem criou o webhook, na
// hora do envio.
func (u *User) Send(ctx context.Context, w *Webhook, room message.Room, p Payload) (*message.Message, error) {
	mentions := richmessage.DefaultMentions()
	if p.Mentions != nil {
		mentions = *p.Mentions
	}
	msg, err := u.sender.Publish(ctx, message.RichPost{
		Room: room, AuthorID: w.ID, Content: orZero(p.Content), Embeds: orZero(p.Embeds), Components: orZero(p.Components),
		AttachmentIDs: p.fileIDs(), Images: p.Images, Mentions: mentions, MentionAs: w.creatorID(),
		Persona:    message.Persona{Name: p.Username, AvatarURL: p.AvatarURL},
		NoSlowmode: true, Trusted: true,
	})
	if err != nil {
		return nil, err
	}
	if err := u.store.Touch(ctx, w.ID); err != nil {
		log.Printf("[webhook] marcar uso de %s: %v", w.ID, err)
	}
	return msg, nil
}

// Edit troca uma mensagem que este webhook mandou nesta sala.
func (u *User) Edit(ctx context.Context, w *Webhook, room message.Room, messageID string, p Payload) (*message.Message, error) {
	if uuid.Validate(messageID) != nil {
		return nil, message.ErrMessageNotFound
	}
	if p.Content == nil && p.Embeds == nil && p.Components == nil {
		return nil, richmessage.Invalid("corpo", "mande content, embeds ou components")
	}
	msg, err := u.sender.Edit(ctx, message.RichEdit{
		Room: room, MessageID: messageID, AuthorID: w.ID, Content: p.Content, Embeds: p.Embeds, Components: p.Components,
		Mentions: p.Mentions, Trusted: true,
	})
	if errors.Is(err, message.ErrNotEditAuthor) {
		return nil, message.ErrMessageNotFound // não conta de quem é a mensagem
	}
	return msg, err
}

// Delete apaga uma mensagem que este webhook mandou nesta sala.
func (u *User) Delete(ctx context.Context, w *Webhook, room message.Room, messageID string) error {
	if uuid.Validate(messageID) != nil {
		return message.ErrMessageNotFound
	}
	return u.sender.Delete(ctx, room, messageID, w.ID)
}
