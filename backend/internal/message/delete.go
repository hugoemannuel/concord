package message

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/audit"
)

// Apagar uma mensagem (com os arquivos) e avisar a sala.

func (s *Service) DeleteChannelMessage(ctx context.Context, channelID string, messageID string, userID string) error {
	if s.isSystemChannel(ctx, channelID) {
		return ErrSystemChannelDelete
	}
	msg, err := s.messageInRoom(ctx, Room{ChannelID: channelID}, messageID)
	if err != nil {
		return err
	}
	if err := s.canModerate(ctx, channelID, msg.AuthorID, userID); err != nil {
		return err
	}
	serverID, err := s.deleteFromChannel(ctx, msg)
	if err != nil {
		return err
	}
	s.recordModeration(ctx, audit.MessageDelete, serverID, channelID, msg.AuthorID, userID)
	return nil
}

// deleteOwn apaga a mensagem da sala se ela é do autor, sem olhar as permissões
// dele (o webhook não é membro do servidor).
func (s *Service) deleteOwn(ctx context.Context, room Room, messageID, authorID string) error {
	msg, err := s.messageInRoom(ctx, room, messageID)
	if err != nil {
		return err
	}
	if msg.AuthorID != authorID {
		return ErrMessageNotFound
	}
	if msg.ChannelID == nil {
		return s.deleteFromConversation(ctx, msg)
	}
	_, err = s.deleteFromChannel(ctx, msg)
	return err
}

func (s *Service) messageInRoom(ctx context.Context, room Room, messageID string) (*Message, error) {
	msg, err := s.repository.FindByID(ctx, messageID)
	if err != nil || !SameRoomTarget(msg, room.ChannelID, room.ConversationID) {
		return nil, ErrMessageNotFound
	}
	return msg, nil
}

func (s *Service) deleteFromChannel(ctx context.Context, msg *Message) (serverID string, err error) {
	if err := s.deleteWithFiles(ctx, msg.ID); err != nil {
		return "", err
	}
	if s.channelResolver != nil {
		serverID, _ = s.channelResolver.ChannelServerID(ctx, *msg.ChannelID)
	}
	s.publisher.PublishMessageDelete(DeleteEvent{ChannelID: msg.ChannelID, ServerID: serverID, MessageID: msg.ID})
	return serverID, nil
}

func (s *Service) DeleteConversationMessage(ctx context.Context, conversationID string, messageID string, userID string) error {
	msg, err := s.messageInRoom(ctx, Room{ConversationID: conversationID}, messageID)
	if err != nil {
		return err
	}
	if msg.AuthorID != userID {
		return ErrNotAuthor
	}
	return s.deleteFromConversation(ctx, msg)
}

func (s *Service) deleteFromConversation(ctx context.Context, msg *Message) error {
	if err := s.deleteWithFiles(ctx, msg.ID); err != nil {
		return err
	}
	var userIDs []string
	if s.convResolver != nil {
		userIDs, _ = s.convResolver.ConversationParticipantIDs(ctx, *msg.ConversationID)
	}
	s.publisher.PublishMessageDelete(DeleteEvent{ConversationID: msg.ConversationID, UserIDs: userIDs, MessageID: msg.ID})
	return nil
}

// deleteWithFiles apaga a mensagem (a cascata leva as linhas dos anexos) e
// depois os arquivos dela no disco.
func (s *Service) deleteWithFiles(ctx context.Context, messageID string) error {
	ids, err := s.repository.MessageAttachmentIDs(ctx, messageID)
	if err != nil {
		return err
	}

	if err := s.repository.Delete(ctx, messageID); err != nil {
		return err
	}

	if s.files != nil {
		for _, id := range ids {
			if err := s.files.Remove(id); err != nil {
				log.Printf("failed to remove attachment file %s: %v", id, err)
			}
		}
	}
	return nil
}
