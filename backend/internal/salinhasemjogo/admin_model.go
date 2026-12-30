package salinhasemjogo

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/admin"
)

// Ações do painel do time gravadas em admin_audit_log.
const (
	ActionAdminCancel   = "salinhas.cancelar"
	ActionAdminDelete   = "salinhas.apagar"
	TargetMatch         = "partida"
	AdminPageSize       = 25
	maxAdminPage        = 200
	maxAdminSearchLen   = 100
	MaxModerationReason = 200
)

var ErrInvalidReason = errors.New("informe o motivo (de 1 a 200 caracteres)")

// AdminFilter: filtros da listagem no painel do time.
type AdminFilter struct {
	Query  string
	Status string
	Kind   string
	Page   int
}

// CreatorRef: quem publicou a partida.
type CreatorRef struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
}

// AdminMatchRow: uma linha da lista de partidas no painel do time.
type AdminMatchRow struct {
	ID               string     `json:"id"`
	Kind             Kind       `json:"kind"`
	Status           string     `json:"status"`
	Game             string     `json:"game"`
	Note             string     `json:"note"`
	TeamSize         int        `json:"team_size"`
	StartsAt         time.Time  `json:"starts_at"`
	CreatedAt        time.Time  `json:"created_at"`
	Server           ServerRef  `json:"server"`
	Challenger       *ServerRef `json:"challenger"`
	ChannelName      string     `json:"channel_name"`
	Creator          CreatorRef `json:"creator"`
	SeatsTaken       int        `json:"seats_taken"`
	SeatsPlaceholder int        `json:"seats_placeholder"`
}

// AdminMatchDetail: a partida completa para moderação.
type AdminMatchDetail struct {
	AdminMatchRow
	Seats     []SeatView `json:"seats"`
	PostCount int        `json:"post_count"`
}

// AdminMatchPage: uma página da listagem do painel.
type AdminMatchPage struct {
	Items   []AdminMatchRow `json:"items"`
	HasMore bool            `json:"has_more"`
}

// AdminActionResult: resposta de cancelar ou apagar uma partida.
type AdminActionResult struct {
	Changed      bool `json:"changed"`
	PostsDeleted int  `json:"posts_deleted"`
}

type adminStore interface {
	Get(ctx context.Context, id string) (*Match, []Seat, error)
	ServerName(ctx context.Context, serverID string) (string, error)
	AdminList(ctx context.Context, f AdminFilter) (AdminMatchPage, error)
	AdminDetail(ctx context.Context, id string) (AdminMatchDetail, error)
	DeleteMatch(ctx context.Context, id string) error
}

// MatchCanceller cancela uma partida aberta (encerra acessos, avisa por DM e por WS).
type MatchCanceller interface {
	CancelMatch(ctx context.Context, m *Match, actorID string) error
}

// PostRemover conta e apaga os posts do Salinha Bot nos canais referentes a uma partida.
type PostRemover interface {
	CountPosts(ctx context.Context, matchID string) (int, error)
	DeletePosts(ctx context.Context, matchID string) (int, error)
}

// AuditRecorder grava a ação no admin_audit_log.
type AuditRecorder interface {
	Record(ctx context.Context, e admin.Entry) error
}
