// Package personalnote guarda o que uma pessoa anota sobre outra só para si: o
// apelido que dá a um amigo e uma nota sobre qualquer pessoa. O dono vem sempre
// da sessão; nada aqui chega à pessoa anotada, nem em evento, log ou auditoria.
package personalnote

import (
	"errors"

	"gin-quickstart/backend/internal/user"
)

const (
	// MaxNickname: as mesmas regras do nome de exibição.
	MaxNickname = user.MaxDisplayName
	MaxNote     = 500
	// MaxPerOwner: teto de pessoas anotadas por dono (apelido ou nota).
	MaxPerOwner = 1000
)

var (
	ErrSelf            = errors.New("não dá para anotar sobre si")
	ErrUserNotFound    = errors.New("pessoa não encontrada")
	ErrNotFriends      = errors.New("o apelido é só para amigos")
	ErrInvalidNickname = errors.New("apelido inválido")
	ErrInvalidNote     = errors.New("nota inválida")
	ErrLimit           = errors.New("limite de pessoas anotadas")
)

// Nickname é o apelido que o dono deu a um amigo.
type Nickname struct {
	UserID   string `json:"user_id"`
	Nickname string `json:"nickname"`
}
