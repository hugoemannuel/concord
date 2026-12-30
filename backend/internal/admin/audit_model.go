package admin

import (
	"encoding/json"
	"time"
)

// Ações do painel gravadas na auditoria. Outras áreas usam as próprias
// (texto curto, "<assunto>.<verbo>", até MaxActionLen).
const (
	ActionConfirmEmail        = "usuario.confirmar_email"
	ActionEndSessions         = "usuario.encerrar_sessoes"
	ActionSuspend             = "usuario.suspender"
	ActionReactivate          = "usuario.reativar"
	ActionFounderGrant        = "usuario.fundador_dar"
	ActionFounderRevoke       = "usuario.fundador_tirar"
	ActionModeratorGrant      = "usuario.moderador_dar"
	ActionModeratorRevoke     = "usuario.moderador_tirar"
	ActionResetPassword       = "usuario.resetar_senha"
	ActionClearTyping         = "usuario.limpar_digitando"
	ActionRemoveCastigo       = "usuario.remover_castigo"
	ActionChangeUsername      = "usuario.alterar_username"
	ActionChangeDisplayName   = "usuario.alterar_nome"
	ActionChangeEmail         = "usuario.alterar_email"
	ActionCleanProfile        = "usuario.limpar_perfil"
	ActionServerSuspend       = "servidor.suspender"
	ActionServerReactivate    = "servidor.reativar"
	ActionServerDelete        = "servidor.apagar"
	ActionServerRename        = "servidor.renomear"
	ActionServerClean         = "servidor.limpar"
	ActionServerTransfer      = "servidor.transferir_posse"
	ActionServerRevokeInvites = "servidor.revogar_convites"
)

// Tipos de alvo.
const (
	TargetUser   = "usuario"
	TargetServer = "servidor"
)

const (
	// MaxActionLen e MaxDetailBytes: o mesmo limite que a tabela confere.
	MaxActionLen   = 64
	MaxDetailBytes = 4096
	// AuditPageSize: entradas por vez na aba Auditoria.
	AuditPageSize = 50
)

// Entry: uma ação do time a gravar. Detail é um mapa pequeno (motivo, se o
// alvo é do time...); nunca conteúdo de mensagem.
type Entry struct {
	ActorID    string
	Action     string
	TargetType string
	TargetID   string
	Detail     map[string]any
}

// AuditEntry: uma linha da aba Auditoria. Actor é nulo se a conta de quem fez
// foi apagada; TargetLabel é o @ da conta-alvo ou o nome do servidor (vazio
// se não existe mais).
type AuditEntry struct {
	ID          int64           `json:"id"`
	Actor       *Person         `json:"actor"`
	Action      string          `json:"action"`
	TargetType  string          `json:"target_type"`
	TargetID    string          `json:"target_id"`
	TargetLabel string          `json:"target_label"`
	Detail      json.RawMessage `json:"detail"`
	CreatedAt   time.Time       `json:"created_at"`
}

type AuditPage struct {
	Entries []AuditEntry `json:"entries"`
	HasMore bool         `json:"has_more"`
}

// AuditFilter: filtros da aba (vazio = todos). Before = id da última entrada
// da página anterior (0 = do começo).
type AuditFilter struct {
	ActorID string
	Action  string
	Before  int64
}

// AuditFilters: quem do time já agiu e que ações existem, para os seletores.
type AuditFilters struct {
	Actors  []Person `json:"actors"`
	Actions []string `json:"actions"`
}
