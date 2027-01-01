package report

import (
	"encoding/json"
	"time"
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
	NoteMusic   *NoteMusic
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
	NoteMusic   *NoteMusic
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
		NoteMusic:   u.NoteMusic,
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
			NoteMusic:   member.NoteMusic,
			Links:       member.Links,
		}
	}
	return json.Marshal(Snapshot{Profile: p})
}

func nonEmptyPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
