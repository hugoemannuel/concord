// Package report implementa denúncias de mensagens, perfis e servidores com
// snapshot imutável da evidência (issues #792 e #939, ADRs 0102 e 0147).
package report

import (
	"encoding/json"
	"errors"
	"time"
)

type TargetType string

const (
	TargetMessage TargetType = "message"
	TargetProfile TargetType = "profile"
	TargetServer  TargetType = "server"
)

type Destination string

const (
	DestServer  Destination = "server"
	DestSalinha Destination = "salinha"
)

type Status string

const (
	StatusOpen      Status = "open"
	StatusResolved  Status = "resolved"
	StatusDismissed Status = "dismissed"
	// StatusWaiting só existe no filtro: aberta, avisada e dentro do prazo.
	StatusWaiting Status = "waiting"
)

const MaxTextLength = 500

var (
	ErrNotFound           = errors.New("denúncia não encontrada")
	ErrForbidden          = errors.New("sem permissão para acessar denúncias")
	ErrInvalidInput       = errors.New("dados da denúncia inválidos")
	ErrInvalidDestination = errors.New("destino inválido para esta denúncia")
	ErrAlreadyReported    = errors.New("você já enviou uma denúncia em aberto para isso")
	ErrAlreadyResolved    = errors.New("esta denúncia já foi finalizada")
	ErrCannotReportSelf   = errors.New("você não pode denunciar a si mesmo")
	ErrCannotReportTarget = errors.New("este alvo não pode ser denunciado")
)

type CreateInput struct {
	TargetType     TargetType  `json:"target_type"`
	Destination    Destination `json:"destination"`
	Category       string      `json:"category"`
	Details        string      `json:"details"`
	MessageID      *string     `json:"message_id,omitempty"`
	ReportedUserID *string     `json:"reported_user_id,omitempty"`
	ServerID       *string     `json:"server_id,omitempty"`
}

type ResolveInput struct {
	Action Status `json:"action"`
	Note   string `json:"note"`
}

type ListFilter struct {
	Status     Status
	TargetType TargetType
	Limit      int
}

type AttachmentSnapshot struct {
	ID          string `json:"id"`
	Kind        string `json:"kind"`
	ContentType string `json:"content_type"`
	Filename    string `json:"filename"`
	SizeBytes   int64  `json:"size_bytes"`
}

type MessageSnapshot struct {
	Content      string               `json:"content"`
	Attachments  []AttachmentSnapshot `json:"attachments,omitempty"`
	GifURL       *string              `json:"gif_url,omitempty"`
	StickerName  *string              `json:"sticker_name,omitempty"`
	PollQuestion *string              `json:"poll_question,omitempty"`
	Forwarded    bool                 `json:"forwarded,omitempty"`
	AuthorID     string               `json:"author_id"`
	AuthorName   string               `json:"author_name"`
	AuthorUser   string               `json:"author_username"`
	AuthorAvatar *string              `json:"author_avatar_url,omitempty"`
	ChannelID    *string              `json:"channel_id,omitempty"`
	ChannelName  *string              `json:"channel_name,omitempty"`
	ServerID     *string              `json:"server_id,omitempty"`
	ServerName   *string              `json:"server_name,omitempty"`
	Conversation *string              `json:"conversation_id,omitempty"`
	CreatedAt    time.Time            `json:"created_at"`
}

// NoteMusic é a música da nota congelada na prova (os campos de user.NoteMusic).
type NoteMusic struct {
	URL        string `json:"url"`
	Title      string `json:"title"`
	DurationMs int    `json:"duration_ms"`
}

type ServerProfileSnapshot struct {
	ServerID    string     `json:"server_id"`
	ServerName  string     `json:"server_name,omitempty"`
	Nickname    *string    `json:"nickname,omitempty"`
	AvatarURL   *string    `json:"avatar_url,omitempty"`
	BannerURL   *string    `json:"banner_url,omitempty"`
	BannerColor *string    `json:"banner_color,omitempty"`
	Pronouns    *string    `json:"pronouns,omitempty"`
	Bio         *string    `json:"bio,omitempty"`
	StatusText  *string    `json:"status_text,omitempty"`
	NoteMusic   *NoteMusic `json:"note_music,omitempty"`
	Links       []string   `json:"links,omitempty"`
}

type ProfileSnapshot struct {
	UserID        string                 `json:"user_id"`
	Username      string                 `json:"username"`
	DisplayName   string                 `json:"display_name"`
	AvatarURL     *string                `json:"avatar_url,omitempty"`
	BannerURL     *string                `json:"banner_url,omitempty"`
	BannerColor   *string                `json:"banner_color,omitempty"`
	Pronouns      string                 `json:"pronouns,omitempty"`
	Bio           string                 `json:"bio,omitempty"`
	StatusText    string                 `json:"status_text,omitempty"`
	NoteMusic     *NoteMusic             `json:"note_music,omitempty"`
	Links         []string               `json:"links,omitempty"`
	TypingText    string                 `json:"typing_text,omitempty"`
	ServerProfile *ServerProfileSnapshot `json:"server_profile,omitempty"`
}

type Snapshot struct {
	Message *MessageSnapshot `json:"message,omitempty"`
	Profile *ProfileSnapshot `json:"profile,omitempty"`
	Server  *ServerSnapshot  `json:"server,omitempty"`
}

type Report struct {
	ID               string          `json:"id"`
	TargetType       TargetType      `json:"target_type"`
	Destination      Destination     `json:"destination"`
	Status           Status          `json:"status"`
	Category         string          `json:"category"`
	Details          string          `json:"details"`
	ReporterID       string          `json:"reporter_id"`
	ReporterUsername string          `json:"reporter_username,omitempty"`
	ReporterName     string          `json:"reporter_name,omitempty"`
	ReportedUserID   *string         `json:"reported_user_id,omitempty"`
	ReportedUsername *string         `json:"reported_username,omitempty"`
	ReportedName     *string         `json:"reported_name,omitempty"`
	ServerID         *string         `json:"server_id,omitempty"`
	ServerName       *string         `json:"server_name,omitempty"`
	ChannelID        *string         `json:"channel_id,omitempty"`
	ChannelName      *string         `json:"channel_name,omitempty"`
	ConversationID   *string         `json:"conversation_id,omitempty"`
	MessageID        *string         `json:"message_id,omitempty"`
	EvidenceSnapshot json.RawMessage `json:"evidence_snapshot"`
	ResolutionNote   string          `json:"resolution_note"`
	ResolvedBy       *string         `json:"resolved_by,omitempty"`
	ResolverName     *string         `json:"resolver_name,omitempty"`
	ResolvedAt       *time.Time      `json:"resolved_at,omitempty"`
	CreatedAt        time.Time       `json:"created_at"`
	// NoticeState: "", waiting, replied ou expired. Punishment: "", suspensao ou banimento.
	NoticeState string `json:"notice_state,omitempty"`
	Punishment  string `json:"punishment,omitempty"`
	// HasHistory: o time já agiu nela (a tela busca o histórico).
	HasHistory bool `json:"has_history,omitempty"`
}

type SalinhaSummary struct {
	CanManage bool `json:"can_manage"`
	OpenCount int  `json:"open_count"`
}
