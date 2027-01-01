// Package admin é o painel do time em /admin (docs/adr/0097-painel-do-time-em-admin.md):
// só o time tech (TECH_TEAM_USER_IDS) entra. Lê as tabelas dos outros domínios
// só para consulta e manda cada ação ao domínio dono da regra, gravando tudo na
// auditoria do painel (admin_audit_log).
package admin

import (
	"errors"
	"time"
)

var (
	// ErrNotFound: a conta ou o servidor não existe.
	ErrNotFound = errors.New("não encontrado")
	// ErrBot: nenhuma ação do painel vale para conta de bot.
	ErrBot = errors.New("contas de bot não entram nas ações do painel")
	// ErrRemoved: o "Usuário removido" (ADR 0038) não é uma conta de verdade.
	ErrRemoved = errors.New("esta conta foi apagada")
	// ErrSelf: ação destrutiva na própria conta.
	ErrSelf = errors.New("você não pode fazer isso na sua própria conta")
	// ErrTeamTarget: a senha provisória é conhecida do time inteiro; numa
	// conta do time ela abriria o próprio painel.
	ErrTeamTarget = errors.New("não dá para resetar a senha de uma conta do time: use o \"esqueci a senha\"")
	// ErrTeamEmailTarget: trocar o e-mail de alguém do time abriria o fluxo de
	// "esqueci a senha" sobre a conta do painel.
	ErrTeamEmailTarget = errors.New("não dá para alterar o e-mail de uma conta do time pelo painel")
	// ErrInvalid: pedido com campo fora do limite.
	ErrInvalid = errors.New("pedido inválido")
	// ErrConflict: valor já usado por outra conta (@ ou e-mail).
	ErrConflict = errors.New("já está em uso")
	// ErrOfficialServer: o servidor oficial da Salinha não pode ser suspenso,
	// apagado nem ter a posse transferida pelo painel (ADR 0144).
	ErrOfficialServer = errors.New("o servidor oficial da Salinha não pode sofrer esta ação")
)

// clientError carrega um erro sentinela (para status HTTP e errors.Is)
// preservando a mensagem de domínio que o cliente precisa ver.
type clientError struct {
	sentinel error
	cause    error
}

func (e *clientError) Error() string   { return e.cause.Error() }
func (e *clientError) Unwrap() []error { return []error{e.sentinel, e.cause} }

func validationError(err error) error {
	return &clientError{sentinel: ErrInvalid, cause: err}
}

func conflictError(err error) error {
	return &clientError{sentinel: ErrConflict, cause: err}
}

// PageSize: linhas por página nas buscas de contas e de servidores.
const PageSize = 25

// Person: o mínimo para mostrar alguém numa lista.
type Person struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	AvatarURL   string `json:"avatar_url"`
}

// Overview: os números da visão geral.
type Overview struct {
	Accounts       AccountCounts `json:"accounts"`
	OnlineNow      int           `json:"online_now"`
	InCall         CallCounts    `json:"in_call"`
	Servers        ServerCounts  `json:"servers"`
	Messages24h    int64         `json:"messages_24h"`
	BackendVersion string        `json:"backend_version"`
	GeneratedAt    time.Time     `json:"generated_at"`
}

type AccountCounts struct {
	Total  int64 `json:"total"`
	New24h int64 `json:"new_24h"`
	New7d  int64 `json:"new_7d"`
	// Unverified: com o e-mail por confirmar.
	Unverified int64 `json:"unverified"`
	Suspended  int64 `json:"suspended"`
}

type CallCounts struct {
	Calls  int `json:"calls"`
	People int `json:"people"`
}

type ServerCounts struct {
	Total  int64 `json:"total"`
	New24h int64 `json:"new_24h"`
	New7d  int64 `json:"new_7d"`
}

// UserRow: uma conta na busca (sem e-mail: ele só aparece no detalhe).
type UserRow struct {
	Person
	CreatedAt time.Time `json:"created_at"`
	Verified  bool      `json:"verified"`
	Suspended bool      `json:"suspended"`
	IsBot     bool      `json:"is_bot"`
	Team      bool      `json:"team"`
	// Moderator: moderador global (ADR 0160).
	Moderator bool `json:"moderator"`
}

// UserPage: uma página da busca de contas.
type UserPage struct {
	Users   []UserRow `json:"users"`
	HasMore bool      `json:"has_more"`
}

// UserProfileSummary: resumo do perfil global para conferência antes de limpar.
type UserProfileSummary struct {
	HasAvatar  bool   `json:"has_avatar"`
	HasBanner  bool   `json:"has_banner"`
	Bio        string `json:"bio"`
	StatusText string `json:"status_text"`
	// NoteMusic: o nome da música da nota ("" = sem música).
	NoteMusic    string `json:"note_music"`
	TypingPhrase string `json:"typing_phrase"`
}

// UserDetail: o detalhe da conta (o único lugar com o e-mail).
type UserDetail struct {
	Person
	Email           string     `json:"email"`
	EmailVerifiedAt *time.Time `json:"email_verified_at"`
	CreatedAt       time.Time  `json:"created_at"`
	SuspendedAt     *time.Time `json:"suspended_at"`
	Removed         bool       `json:"removed"`
	IsBot           bool       `json:"is_bot"`
	// CommunityBot: bot de alguém, que o time pode suspender.
	CommunityBot bool               `json:"community_bot"`
	Team         bool               `json:"team"`
	Founder      bool               `json:"founder"`
	Moderator    bool               `json:"moderator"`
	Online       bool               `json:"online"`
	Profile      UserProfileSummary `json:"profile"`
	Servers      []UserServer       `json:"servers"`
	ServersTotal int                `json:"servers_total"`
	Badges       []UserBadge        `json:"badges"`
	LastDevice   *DeviceAccess      `json:"last_device"`
}

type UserServer struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Owner bool   `json:"owner"`
}

// UserBadge: o maior tier conquistado em cada categoria.
type UserBadge struct {
	Category string `json:"category"`
	Tier     int    `json:"tier"`
	Name     string `json:"name"`
}

// DeviceAccess: a última abertura do app registrada pela observabilidade dos
// aparelhos (device_sessions, guardada por 14 dias).
type DeviceAccess struct {
	AppVersion string    `json:"app_version"`
	OS         string    `json:"os"`
	Target     string    `json:"target"`
	LastSeenAt time.Time `json:"last_seen_at"`
}

// ServerRow: um servidor na busca.
type ServerRow struct {
	ID          string     `json:"id"`
	Name        string     `json:"name"`
	IconURL     string     `json:"icon_url"`
	Owner       Person     `json:"owner"`
	Members     int64      `json:"members"`
	Level       *int       `json:"level"`
	Official    bool       `json:"official"`
	SuspendedAt *time.Time `json:"suspended_at"`
	CreatedAt   time.Time  `json:"created_at"`
}

type ServerPage struct {
	Servers []ServerRow `json:"servers"`
	HasMore bool        `json:"has_more"`
}

// ServerProfileSummary: resumo do visual e cartão do servidor para conferência antes de limpar.
type ServerProfileSummary struct {
	HasIcon     bool   `json:"has_icon"`
	Description string `json:"description"`
	HasBanner   bool   `json:"has_banner"`
	HasStrip    bool   `json:"has_strip"`
	TagName     string `json:"tag_name"`
}

// ServerDetail: canais, membros (até MembersLimit), perfil e convites ativos.
type ServerDetail struct {
	ServerRow
	SuspendedReason   string               `json:"suspended_reason"`
	Channels          []ServerChannel      `json:"channels"`
	MembersList       []ServerMember       `json:"members_list"`
	InvitesPending    int64                `json:"invites_pending"`
	HasInviteLink     bool                 `json:"has_invite_link"`
	ActiveInviteLinks int64                `json:"active_invite_links"`
	HasInviteName     bool                 `json:"has_invite_name"`
	Profile           ServerProfileSummary `json:"profile"`
}

type ServerChannel struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Type string `json:"type"`
}

type ServerMember struct {
	Person
	IsBot    bool      `json:"is_bot"`
	JoinedAt time.Time `json:"joined_at"`
}

// ServerTarget: o que as travas e a auditoria precisam saber do servidor-alvo.
type ServerTarget struct {
	ID            string
	Name          string
	OwnerID       string
	OwnerUsername string
	Official      bool
	Suspended     bool
	IconURL       string
}

// MembersLimit: membros listados no detalhe do servidor.
const MembersLimit = 100

// ActionResult: a ação mudou algo (false = já estava assim; nada gravado).
type ActionResult struct {
	Changed bool `json:"changed"`
}
