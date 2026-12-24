package botcommand

import (
	"context"
	"encoding/json"
	"slices"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// Store guarda as listas (Repository).
type Store interface {
	Set(ctx context.Context, botID string, from Source, commands []Command) error
	Get(ctx context.Context, botID string, from Source) ([]Command, error)
	InServer(ctx context.Context, serverID string) ([]Bot, error)
	Among(ctx context.Context, userIDs []string) ([]Bot, error)
}

// Rooms: quem lê e quem escreve numa sala (message.ForwardRooms).
type Rooms interface {
	CanRead(ctx context.Context, room message.Room, userID string) error
	CanSend(ctx context.Context, room message.Room, userID string, withFiles bool) error
}

// Permissions: de que servidor é o canal e quem o vê (permission.Service).
type Permissions interface {
	ChannelServerID(ctx context.Context, channelID string) (string, error)
	ChannelPerms(ctx context.Context, channelID, userID string) (int64, error)
}

// Conversations: quem está numa DM ou grupo.
type Conversations interface {
	ConversationParticipantIDs(ctx context.Context, conversationID string) ([]string, error)
}

type Service struct {
	store Store
	rooms Rooms
	perms Permissions
	convs Conversations
}

func NewService(store Store, rooms Rooms, perms Permissions, convs Conversations) *Service {
	return &Service{store: store, rooms: rooms, perms: perms, convs: convs}
}

// Replace valida e troca a lista que o bot registrou pela API.
func (s *Service) Replace(ctx context.Context, botID string, raw json.RawMessage) ([]Command, error) {
	commands, err := Parse(raw)
	if err != nil {
		return nil, err
	}
	return commands, s.store.Set(ctx, botID, FromAPI, commands)
}

// SetRules troca os comandos que vêm das regras do bot sem código (já validados).
func (s *Service) SetRules(ctx context.Context, botID string, commands []Command) error {
	return s.store.Set(ctx, botID, FromRules, commands)
}

// Own é a lista que o bot registrou pela API.
func (s *Service) Own(ctx context.Context, botID string) ([]Command, error) {
	return s.store.Get(ctx, botID, FromAPI)
}

// ForRoom são os comandos que a pessoa pode usar na sala: os dos bots que a
// enxergam. Quem lê mas não escreve ali não usa nenhum.
func (s *Service) ForRoom(ctx context.Context, room message.Room, userID string) ([]Bot, error) {
	if err := s.rooms.CanRead(ctx, room, userID); err != nil {
		return nil, err
	}
	if s.rooms.CanSend(ctx, room, userID, false) != nil {
		return []Bot{}, nil
	}
	if room.ChannelID == "" {
		ids, err := s.convs.ConversationParticipantIDs(ctx, room.ConversationID)
		if err != nil {
			return nil, err
		}
		return s.store.Among(ctx, ids)
	}
	serverID, err := s.perms.ChannelServerID(ctx, room.ChannelID)
	if err != nil {
		return nil, err
	}
	bots, err := s.store.InServer(ctx, serverID)
	if err != nil {
		return nil, err
	}
	return slices.DeleteFunc(bots, func(b Bot) bool { return !s.Sees(ctx, room, b.ID) }), nil
}

// Sees: o bot está na sala (vê o canal ou é da conversa). Na dúvida, não.
func (s *Service) Sees(ctx context.Context, room message.Room, botID string) bool {
	if room.ChannelID != "" {
		perms, err := s.perms.ChannelPerms(ctx, room.ChannelID, botID)
		return err == nil && permission.Has(perms, permission.ViewChannel)
	}
	ids, err := s.convs.ConversationParticipantIDs(ctx, room.ConversationID)
	return err == nil && slices.Contains(ids, botID)
}

// Find é o comando de um bot que está na sala.
func (s *Service) Find(ctx context.Context, room message.Room, botID, name string) (Command, error) {
	if !s.Sees(ctx, room, botID) {
		return Command{}, ErrNotFound
	}
	bots, err := s.store.Among(ctx, []string{botID})
	if err != nil {
		return Command{}, err
	}
	for _, b := range bots {
		if at := slices.IndexFunc(b.Commands, func(c Command) bool { return c.Name == name }); at >= 0 {
			return b.Commands[at], nil
		}
	}
	return Command{}, ErrNotFound
}
