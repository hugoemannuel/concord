package forum

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// UploadAccess deixa anexar no fórum quem pode criar post lá. No resto do app o
// fórum não aceita escrita (permission.Snapshot.Channel).
type UploadAccess struct {
	message.RoomAccess
	Topics Topics
}

func (a UploadAccess) CanWrite(ctx context.Context, room message.Room, userID string) error {
	_, err := a.Topics.Parent(ctx, userID, room.ChannelID, channel.TypeForum, permission.SendMessages|permission.AttachFiles)
	switch {
	case err == nil:
		return nil
	case errors.Is(err, permission.ErrRulesPending):
		return err // a resposta diz o que falta
	case errors.Is(err, permission.ErrMissingPermission):
		return message.ErrNoRoomAccess
	}
	return message.ErrRoomNotFound
}
