package webhook

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"

	"github.com/google/uuid"
)

type store interface {
	Find(ctx context.Context, id string) (*Webhook, error)
	ListByChannel(ctx context.Context, channelID string) ([]Webhook, error)
	ListByServer(ctx context.Context, serverID string) ([]Webhook, error)
	Create(ctx context.Context, w Webhook) error
	Update(ctx context.Context, before *Webhook, name, channelID string) error
	SetToken(ctx context.Context, id, token string) error
	SetAvatar(ctx context.Context, id string, url *string) error
	Delete(ctx context.Context, id string) error
	Touch(ctx context.Context, id string) error
}

// Channels acha o canal (channel.Service).
type Channels interface {
	FindByID(ctx context.Context, id string) (*channel.Channel, error)
}

// Permissions são as permissões do servidor inteiro (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	ChannelSnapshot(ctx context.Context, channelID string) (*permission.Snapshot, error)
}

// Auditor grava no registro de auditoria (audit.Recorder).
type Auditor interface {
	Record(ctx context.Context, e audit.Event)
}

type Deps struct {
	Store    store
	Channels Channels
	Perms    Permissions
	Audit    Auditor
}

// Service é o lado de quem gerencia: criar, listar, mudar e apagar.
type Service struct{ Deps }

func NewService(d Deps) *Service { return &Service{d} }

// canManage: a pessoa gerencia o servidor e o canal está na lista dela. Quem nem
// é do servidor recebe ErrNotFound.
func canManage(snap *permission.Snapshot, channelID, userID string) error {
	switch {
	case !snap.IsMember(userID):
		return ErrNotFound
	case !permission.Has(snap.Server(userID), permission.ManageServer):
		return ErrForbidden
	case snap.Listed(channelID, userID)&permission.ViewChannel == 0:
		return ErrNotFound
	}
	return nil
}

func (s *Service) requireChannel(ctx context.Context, channelID, userID string) error {
	if uuid.Validate(channelID) != nil {
		return ErrNotFound
	}
	snap, err := s.Perms.ChannelSnapshot(ctx, channelID)
	if err != nil {
		return notFoundOr(err)
	}
	return canManage(snap, channelID, userID)
}

func notFoundOr(err error) error {
	if errors.Is(err, permission.ErrChannelNotFound) || errors.Is(err, permission.ErrNotMember) {
		return ErrNotFound
	}
	return err
}

// managed: o webhook, se a pessoa pode mexer nele.
func (s *Service) managed(ctx context.Context, id, userID string) (*Webhook, error) {
	if uuid.Validate(id) != nil {
		return nil, ErrNotFound
	}
	w, err := s.Store.Find(ctx, id)
	if err != nil {
		return nil, err
	}
	return w, s.requireChannel(ctx, w.ChannelID, userID)
}

func (s *Service) ListChannel(ctx context.Context, channelID, userID string) ([]Webhook, error) {
	if err := s.requireChannel(ctx, channelID, userID); err != nil {
		return nil, err
	}
	return s.Store.ListByChannel(ctx, channelID)
}

// ListServer: os webhooks dos canais que a pessoa vê.
func (s *Service) ListServer(ctx context.Context, serverID, userID string) ([]Webhook, error) {
	if uuid.Validate(serverID) != nil {
		return nil, ErrNotFound
	}
	snap, err := s.Perms.Snapshot(ctx, serverID)
	switch {
	case err != nil:
		return nil, notFoundOr(err)
	case !snap.IsMember(userID):
		return nil, ErrNotFound
	case !permission.Has(snap.Server(userID), permission.ManageServer):
		return nil, ErrForbidden
	}
	all, err := s.Store.ListByServer(ctx, serverID)
	visible := make([]Webhook, 0, len(all))
	for _, w := range all {
		if canManage(snap, w.ChannelID, userID) == nil {
			visible = append(visible, w)
		}
	}
	return visible, err
}

// Create cria um webhook no canal. Sem nome, vale "Webhook".
func (s *Service) Create(ctx context.Context, channelID, userID, name string) (*Webhook, error) {
	if err := s.requireChannel(ctx, channelID, userID); err != nil {
		return nil, err
	}
	if _, err := s.postable(ctx, channelID); err != nil {
		return nil, err
	}
	if strings.TrimSpace(name) == "" {
		name = "Webhook"
	}
	name, err := cleanName(name)
	if err != nil {
		return nil, err
	}
	id := uuid.NewString()
	if err := s.Store.Create(ctx, Webhook{ID: id, ChannelID: channelID, Name: name, Token: newToken(), CreatedBy: &Creator{ID: userID}}); err != nil {
		return nil, err
	}
	w, err := s.Store.Find(ctx, id)
	if err != nil {
		return nil, err
	}
	s.record(ctx, audit.WebhookCreate, w, userID)
	return w, nil
}

// postable: canal de texto comum. Canal de sistema (música, avisos), de voz,
// fórum e tópico não têm webhook; no tópico, usa-se o do canal com ?thread_id=.
func (s *Service) postable(ctx context.Context, channelID string) (*channel.Channel, error) {
	ch, err := s.Channels.FindByID(ctx, channelID)
	if err != nil {
		return nil, ErrNotFound
	}
	if ch.Type != channel.TypeText || ch.IsSystem || ch.Managed {
		return nil, ErrChannel
	}
	return ch, nil
}

// cleanName: uma linha de 1 a 64 letras.
func cleanName(raw string) (string, error) {
	name := strings.Join(strings.Fields(strings.ReplaceAll(raw, "\x00", "")), " ")
	if n := utf8.RuneCountInString(name); n == 0 || n > MaxName {
		return "", ErrName
	}
	return name, nil
}

// newToken: 32 bytes aleatórios em base64url.
func newToken() string {
	raw := make([]byte, 32)
	_, _ = rand.Read(raw) // nunca falha (crypto/rand)
	return base64.RawURLEncoding.EncodeToString(raw)
}

// Change é o que mudar; nil deixa como está.
type Change struct {
	Name      *string `json:"name"`
	ChannelID *string `json:"channel_id"`
}

// Update troca o nome ou leva o webhook para outro canal do mesmo servidor.
func (s *Service) Update(ctx context.Context, id, userID string, in Change) (*Webhook, error) {
	before, err := s.managed(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	name, channelID, err := s.after(ctx, before, userID, in)
	if err != nil {
		return nil, err
	}
	if err := s.Store.Update(ctx, before, name, channelID); err != nil {
		return nil, err
	}
	w, err := s.Store.Find(ctx, id)
	if err != nil {
		return nil, err
	}
	changes := audit.Diff(nil, "name", before.Name, w.Name)
	if before.ChannelID != w.ChannelID {
		changes = audit.Diff(changes, "channel", s.channelName(ctx, before.ChannelID), s.channelName(ctx, w.ChannelID))
	}
	if len(changes) > 0 {
		s.record(ctx, audit.WebhookUpdate, w, userID, changes...)
	}
	return w, nil
}

func (s *Service) channelName(ctx context.Context, id string) string {
	ch, err := s.Channels.FindByID(ctx, id)
	if err != nil {
		return ""
	}
	return ch.Name
}

// after: o nome e o canal depois da mudança, já conferidos.
func (s *Service) after(ctx context.Context, before *Webhook, userID string, in Change) (name, channelID string, err error) {
	name, channelID = before.Name, before.ChannelID
	if in.Name != nil {
		if name, err = cleanName(*in.Name); err != nil {
			return "", "", err
		}
	}
	if in.ChannelID == nil || *in.ChannelID == before.ChannelID {
		return name, channelID, nil
	}
	if err := s.requireChannel(ctx, *in.ChannelID, userID); err != nil {
		return "", "", err
	}
	target, err := s.postable(ctx, *in.ChannelID)
	if err != nil {
		return "", "", err
	}
	if target.ServerID != before.ServerID {
		return "", "", ErrOtherServer
	}
	return name, target.ID, nil
}

// RotateToken troca o endereço: o antigo para de funcionar na hora.
func (s *Service) RotateToken(ctx context.Context, id, userID string) (*Webhook, error) {
	w, err := s.managed(ctx, id, userID)
	if err != nil {
		return nil, err
	}
	if err := s.Store.SetToken(ctx, id, newToken()); err != nil {
		return nil, err
	}
	s.record(ctx, audit.WebhookToken, w, userID)
	return s.Store.Find(ctx, id)
}

// SetAvatar troca a foto (nil tira) e devolve a antiga, para apagar o arquivo.
func (s *Service) SetAvatar(ctx context.Context, id, userID string, url *string) (*Webhook, *string, error) {
	before, err := s.managed(ctx, id, userID)
	if err != nil {
		return nil, nil, err
	}
	if err := s.Store.SetAvatar(ctx, id, url); err != nil {
		return nil, nil, err
	}
	s.record(ctx, audit.WebhookUpdate, before, userID, audit.Change{Field: "icon", Before: before.AvatarURL != nil, After: url != nil})
	w, err := s.Store.Find(ctx, id)
	return w, before.AvatarURL, err
}

// Delete apaga o webhook; as mensagens ficam.
func (s *Service) Delete(ctx context.Context, id, userID string) error {
	w, err := s.managed(ctx, id, userID)
	if err != nil {
		return err
	}
	if err := s.Store.Delete(ctx, id); err != nil {
		return fmt.Errorf("apagar webhook: %w", err)
	}
	s.record(ctx, audit.WebhookDelete, w, userID)
	return nil
}

func (s *Service) record(ctx context.Context, action audit.Action, w *Webhook, userID string, changes ...audit.Change) {
	s.Audit.Record(ctx, audit.Event{
		ServerID: w.ServerID, ActorID: userID, Action: action, TargetType: audit.TargetWebhook,
		TargetID: w.ID, TargetName: w.Name, ChannelID: w.ChannelID, Changes: changes,
	})
}
