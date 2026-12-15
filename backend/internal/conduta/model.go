// Package conduta é o registro de má conduta (#788, ADR 0100): quem bane ou
// expulsa alguém por má conduta registra o motivo e as provas. Outros
// servidores só veem o registro ao analisar um pedido de entrada pendente da
// pessoa; o servidor que registrou vê os próprios e pode retirá-los.
package conduta

import (
	"errors"
	"time"
)

// Ação que gerou o registro.
const (
	ActionBan  = "ban"
	ActionKick = "kick"
)

const (
	// MaxReason: o motivo tem até 512 caracteres (o mesmo do banimento).
	MaxReason = 512
	// MaxProofs: de 1 a 4 imagens de prova por registro.
	MaxProofs = 4
	// MaxProofBytes: cada imagem tem até 5 MB (4 × 5 MB cabe no teto de upload da API).
	MaxProofBytes int64 = 5 << 20
	// ProofsDir: subpasta de UPLOADS_DIR que a limpeza dos anexos não varre.
	ProofsDir = "conduta"
	// HistoryLimit: quantos registros da pessoa a análise do pedido mostra.
	HistoryLimit = 20
	// ServerListLimit: quantos registros o servidor vê na lista dele.
	ServerListLimit = 100
)

var (
	ErrInvalidAction = errors.New("ação inválida")
	ErrReasonMissing = errors.New("escreva o motivo")
	ErrReasonTooLong = errors.New("o motivo pode ter até 512 caracteres")
	ErrNoProof       = errors.New("anexe pelo menos uma imagem de prova")
	ErrTooManyProofs = errors.New("são até 4 imagens de prova")
	ErrNotFound      = errors.New("registro não encontrado")
	// ErrTargetNotMember: só se registra quem é membro agora (nem quem nunca
	// esteve no servidor, nem quem já foi banido de novo).
	ErrTargetNotMember = errors.New("essa pessoa não é membro do servidor")
	// ErrRecordNotSaved: a pessoa saiu do servidor, mas o registro não foi gravado.
	ErrRecordNotSaved = errors.New("a pessoa saiu do servidor, mas o registro não foi gravado")
)

// Report é o pedido de banir ou expulsar por má conduta.
type Report struct {
	ServerID string
	ActorID  string
	TargetID string
	Action   string
	Reason   string
	ProofIDs []string
}

// NewRecord é o que o repositório grava.
type NewRecord struct {
	UserID    string
	ServerID  string
	Action    string
	Reason    string
	CreatedBy string
	ProofIDs  []string
}

// Record é um registro como o serviço confere (dono, ação, provas).
type Record struct {
	ID       string
	UserID   string
	ServerID string
	Action   string
	Hidden   bool
	ProofIDs []string
}

// HistoryEntry é um registro como a moderação de outro servidor vê ao
// analisar o pedido de entrada: de que servidor veio, quando, o motivo e as provas.
type HistoryEntry struct {
	ID         string    `json:"id"`
	Action     string    `json:"action"`
	Reason     string    `json:"reason"`
	CreatedAt  time.Time `json:"created_at"`
	ServerID   string    `json:"server_id"`
	ServerName string    `json:"server_name"`
	ServerIcon *string   `json:"server_icon_url,omitempty"`
	ProofIDs   []string  `json:"proof_ids"`
}

// ServerRecord é um registro como o servidor que registrou vê na lista dele.
type ServerRecord struct {
	ID          string    `json:"id"`
	UserID      string    `json:"user_id"`
	Username    string    `json:"username"`
	DisplayName string    `json:"display_name"`
	AvatarURL   *string   `json:"avatar_url,omitempty"`
	Action      string    `json:"action"`
	Reason      string    `json:"reason"`
	CreatedAt   time.Time `json:"created_at"`
	// Hidden: o time ocultou o registro; os outros servidores não o veem mais.
	Hidden   bool     `json:"hidden"`
	ProofIDs []string `json:"proof_ids"`
}

// ProofOwner diz de que registro é uma prova (para conferir quem pode vê-la).
type ProofOwner struct {
	RecordID string
	UserID   string
	ServerID string
	Hidden   bool
}
