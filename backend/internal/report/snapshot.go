package report

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/permission"
)

// MessageData é o recorte da mensagem lido do repositório para validar acesso e congelar o snapshot.
type MessageData struct {
	ID             string
	AuthorID       string
	AuthorName     string
	AuthorUser     string
	AuthorAvatar   *string
	ChannelID      *string
	ConversationID *string
	Content        string
	SystemKind     *string
	Attachments    []AttachmentSnapshot
	GifURL         *string
	StickerName    *string
	PollQuestion   *string
	Forwarded      bool
	CreatedAt      time.Time
}

// UserData é o recorte do perfil público lido do repositório.
type UserData struct {
	ID          string
	Username    string
	DisplayName string
	AvatarURL   *string
	BannerURL   *string
	BannerColor *string
	Pronouns    string
	Bio         string
	StatusText  string
	Links       []string
	// TypingText: a frase do "digitando" personalizado ("" = a padrão).
	TypingText string
}

// MemberSnapshotData é o recorte do perfil do usuário dentro de um servidor.
type MemberSnapshotData struct {
	ServerID    string
	ServerName  string
	Nickname    *string
	AvatarURL   *string
	BannerURL   *string
	BannerColor *string
	Pronouns    *string
	Bio         *string
	StatusText  *string
	Links       []string
}

func buildMessageSnapshot(m *MessageData, serverID, serverName, channelName *string) (json.RawMessage, error) {
	snap := Snapshot{
		Message: &MessageSnapshot{
			Content:      m.Content,
			Attachments:  m.Attachments,
			GifURL:       m.GifURL,
			StickerName:  m.StickerName,
			PollQuestion: m.PollQuestion,
			Forwarded:    m.Forwarded,
			AuthorID:     m.AuthorID,
			AuthorName:   m.AuthorName,
			AuthorUser:   m.AuthorUser,
			AuthorAvatar: m.AuthorAvatar,
			ChannelID:    m.ChannelID,
			ChannelName:  channelName,
			ServerID:     serverID,
			ServerName:   serverName,
			Conversation: m.ConversationID,
			CreatedAt:    m.CreatedAt,
		},
	}
	return json.Marshal(snap)
}

func buildProfileSnapshot(u *UserData, member *MemberSnapshotData) (json.RawMessage, error) {
	p := &ProfileSnapshot{
		UserID:      u.ID,
		Username:    u.Username,
		DisplayName: u.DisplayName,
		AvatarURL:   u.AvatarURL,
		BannerURL:   u.BannerURL,
		BannerColor: u.BannerColor,
		Pronouns:    u.Pronouns,
		Bio:         u.Bio,
		StatusText:  u.StatusText,
		Links:       u.Links,
		TypingText:  u.TypingText,
	}
	if member != nil {
		p.ServerProfile = &ServerProfileSnapshot{
			ServerID:    member.ServerID,
			ServerName:  member.ServerName,
			Nickname:    member.Nickname,
			AvatarURL:   member.AvatarURL,
			BannerURL:   member.BannerURL,
			BannerColor: member.BannerColor,
			Pronouns:    member.Pronouns,
			Bio:         member.Bio,
			StatusText:  member.StatusText,
			Links:       member.Links,
		}
	}
	return json.Marshal(Snapshot{Profile: p})
}

func (s *Service) prepareMessageReport(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	msg, err := s.messages.FindByID(ctx, *in.MessageID)
	if err != nil {
		return Report{}, err
	}
	if msg.SystemKind != nil || bot.IsBot(msg.AuthorID) {
		return Report{}, ErrCannotReportTarget
	}
	if msg.AuthorID == reporterID {
		return Report{}, ErrCannotReportSelf
	}
	srvID, srvName, chName, err := s.checkMessageScope(ctx, reporterID, in.Destination, msg)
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

func (s *Service) checkMessageScope(ctx context.Context, reporterID string, dest Destination, msg *MessageData) (*string, *string, *string, error) {
	if msg.ChannelID != nil {
		srvID, chName, err := s.channels.FindChannelInfo(ctx, *msg.ChannelID)
		if err != nil {
			return nil, nil, nil, err
		}
		ok, err := s.perms.CanInChannel(ctx, srvID, *msg.ChannelID, reporterID, permission.ViewChannel)
		if err != nil {
			return nil, nil, nil, err
		}
		if !ok {
			return nil, nil, nil, ErrForbidden
		}
		srvName, _ := s.memberProfiles.ServerName(ctx, srvID)
		return &srvID, nonEmptyPtr(srvName), nonEmptyPtr(chName), nil
	}
	if msg.ConversationID == nil {
		return nil, nil, nil, ErrNotFound
	}
	if dest == DestServer {
		return nil, nil, nil, ErrInvalidDestination
	}
	ok, err := s.conversations.IsMember(ctx, *msg.ConversationID, reporterID)
	if err != nil {
		return nil, nil, nil, err
	}
	if !ok {
		return nil, nil, nil, ErrForbidden
	}
	return nil, nil, nil, nil
}

func (s *Service) prepareProfileReport(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	targetID := strings.TrimSpace(*in.ReportedUserID)
	if targetID == reporterID {
		return Report{}, ErrCannotReportSelf
	}
	if bot.IsBot(targetID) {
		return Report{}, ErrCannotReportTarget
	}
	user, err := s.users.FindActivePublic(ctx, targetID)
	if err != nil {
		return Report{}, err
	}
	srvID, memberSnap, err := s.profileServerContext(ctx, reporterID, targetID, in)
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

func (s *Service) profileServerContext(ctx context.Context, reporterID, targetID string, in CreateInput) (*string, *MemberSnapshotData, error) {
	hasSrv := in.ServerID != nil && strings.TrimSpace(*in.ServerID) != ""
	if in.Destination == DestServer && !hasSrv {
		return nil, nil, ErrInvalidDestination
	}
	if !hasSrv {
		return nil, nil, nil
	}
	srvID := strings.TrimSpace(*in.ServerID)
	repMember, err := s.memberProfiles.IsMember(ctx, srvID, reporterID)
	if err != nil {
		return nil, nil, err
	}
	tgtMember, err := s.memberProfiles.IsMember(ctx, srvID, targetID)
	if err != nil {
		return nil, nil, err
	}
	if !repMember || !tgtMember {
		if in.Destination == DestServer {
			return nil, nil, ErrForbidden
		}
		return nil, nil, nil
	}
	memberSnap, err := s.memberProfiles.FindMemberSnapshot(ctx, srvID, targetID)
	if err != nil {
		return nil, nil, err
	}
	if memberSnap != nil {
		memberSnap.ServerID = srvID
		if memberSnap.ServerName == "" {
			memberSnap.ServerName, _ = s.memberProfiles.ServerName(ctx, srvID)
		}
	}
	return &srvID, memberSnap, nil
}

func nonEmptyPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
