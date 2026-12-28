package report

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/permission"
)

type MessageLookup interface {
	FindByID(ctx context.Context, id string) (*MessageData, error)
}

type ChannelLookup interface {
	FindChannelInfo(ctx context.Context, channelID string) (serverID, name string, err error)
}

type ConversationLookup interface {
	IsMember(ctx context.Context, conversationID, userID string) (bool, error)
}

type UserLookup interface {
	FindActivePublic(ctx context.Context, userID string) (*UserData, error)
}

type MemberProfileLookup interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	ServerName(ctx context.Context, serverID string) (string, error)
	FindMemberSnapshot(ctx context.Context, serverID, userID string) (*MemberSnapshotData, error)
}

// evidence confere se a pessoa pode ver o que denuncia e congela a prova.
type evidence struct {
	messages       MessageLookup
	channels       ChannelLookup
	conversations  ConversationLookup
	users          UserLookup
	memberProfiles MemberProfileLookup
	servers        ServerLookup
	perms          PermissionChecker
}

// prepare monta a denúncia, já com o retrato do alvo.
func (e *evidence) prepare(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	switch in.TargetType {
	case TargetMessage:
		return e.prepareMessage(ctx, reporterID, in)
	case TargetServer:
		return e.prepareServer(ctx, reporterID, in)
	default:
		return e.prepareProfile(ctx, reporterID, in)
	}
}

func (e *evidence) prepareMessage(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	msg, err := e.messages.FindByID(ctx, *in.MessageID)
	if err != nil {
		return Report{}, err
	}
	if msg.SystemKind != nil || bot.IsBot(msg.AuthorID) {
		return Report{}, ErrCannotReportTarget
	}
	if msg.AuthorID == reporterID {
		return Report{}, ErrCannotReportSelf
	}
	srvID, srvName, chName, err := e.checkMessageScope(ctx, reporterID, in.Destination, msg)
	if err != nil {
		return Report{}, err
	}
	snap, err := buildMessageSnapshot(msg, srvID, srvName, chName)
	if err != nil {
		return Report{}, err
	}
	author := msg.AuthorID
	return Report{
		TargetType:       TargetMessage,
		Destination:      in.Destination,
		Category:         in.Category,
		Details:          in.Details,
		ReporterID:       reporterID,
		ReportedUserID:   &author,
		ServerID:         srvID,
		ChannelID:        msg.ChannelID,
		ConversationID:   msg.ConversationID,
		MessageID:        &msg.ID,
		EvidenceSnapshot: snap,
	}, nil
}

func (e *evidence) checkMessageScope(ctx context.Context, reporterID string, dest Destination, msg *MessageData) (*string, *string, *string, error) {
	if msg.ChannelID != nil {
		srvID, chName, err := e.channels.FindChannelInfo(ctx, *msg.ChannelID)
		if err != nil {
			return nil, nil, nil, err
		}
		ok, err := e.perms.CanInChannel(ctx, srvID, *msg.ChannelID, reporterID, permission.ViewChannel)
		if err != nil {
			return nil, nil, nil, err
		}
		if !ok {
			return nil, nil, nil, ErrForbidden
		}
		srvName, _ := e.memberProfiles.ServerName(ctx, srvID)
		return &srvID, nonEmptyPtr(srvName), nonEmptyPtr(chName), nil
	}
	if msg.ConversationID == nil {
		return nil, nil, nil, ErrNotFound
	}
	if dest == DestServer {
		return nil, nil, nil, ErrInvalidDestination
	}
	ok, err := e.conversations.IsMember(ctx, *msg.ConversationID, reporterID)
	if err != nil {
		return nil, nil, nil, err
	}
	if !ok {
		return nil, nil, nil, ErrForbidden
	}
	return nil, nil, nil, nil
}

func (e *evidence) prepareProfile(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	targetID := strings.TrimSpace(*in.ReportedUserID)
	if targetID == reporterID {
		return Report{}, ErrCannotReportSelf
	}
	if bot.IsBot(targetID) {
		return Report{}, ErrCannotReportTarget
	}
	user, err := e.users.FindActivePublic(ctx, targetID)
	if err != nil {
		return Report{}, err
	}
	srvID, memberSnap, err := e.profileServerContext(ctx, reporterID, targetID, in)
	if err != nil {
		return Report{}, err
	}
	snap, err := buildProfileSnapshot(user, memberSnap)
	if err != nil {
		return Report{}, err
	}
	return Report{
		TargetType:       TargetProfile,
		Destination:      in.Destination,
		Category:         in.Category,
		Details:          in.Details,
		ReporterID:       reporterID,
		ReportedUserID:   &targetID,
		ServerID:         srvID,
		EvidenceSnapshot: snap,
	}, nil
}

func (e *evidence) profileServerContext(ctx context.Context, reporterID, targetID string, in CreateInput) (*string, *MemberSnapshotData, error) {
	hasSrv := in.ServerID != nil && strings.TrimSpace(*in.ServerID) != ""
	if in.Destination == DestServer && !hasSrv {
		return nil, nil, ErrInvalidDestination
	}
	if !hasSrv {
		return nil, nil, nil
	}
	srvID := strings.TrimSpace(*in.ServerID)
	repMember, err := e.memberProfiles.IsMember(ctx, srvID, reporterID)
	if err != nil {
		return nil, nil, err
	}
	tgtMember, err := e.memberProfiles.IsMember(ctx, srvID, targetID)
	if err != nil {
		return nil, nil, err
	}
	if !repMember || !tgtMember {
		if in.Destination == DestServer {
			return nil, nil, ErrForbidden
		}
		return nil, nil, nil
	}
	memberSnap, err := e.memberProfiles.FindMemberSnapshot(ctx, srvID, targetID)
	if err != nil {
		return nil, nil, err
	}
	if memberSnap != nil {
		memberSnap.ServerID = srvID
		if memberSnap.ServerName == "" {
			memberSnap.ServerName, _ = e.memberProfiles.ServerName(ctx, srvID)
		}
	}
	return &srvID, memberSnap, nil
}
