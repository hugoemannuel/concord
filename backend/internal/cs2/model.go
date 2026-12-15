// Package cs2 guarda a conta de Counter-Strike 2 que a pessoa informa (o
// nickname da FACEIT, sem login) e implementa palpite.HistoryResolver: o
// resultado do palpite vem do histórico de partidas da conta na FACEIT
// Data API, depois que a partida termina (resolver.go). Só partidas
// jogadas na FACEIT; o matchmaking da Valve (Premier, Competitivo) não tem
// API com o horário de início da partida. ADR 0104.
package cs2

import (
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Account: a conta informada (cs2_contas): o nickname e o player_id na
// FACEIT quando vinculou.
type Account struct {
	UserID    string
	Nickname  string
	PlayerID  string
	CreatedAt time.Time
}

// View é o que GET/PUT/DELETE /cs2/conta devolvem.
type View struct {
	Enabled  bool   `json:"enabled"`
	Linked   bool   `json:"linked"`
	Nickname string `json:"nickname"`
}

// LinkInput: PUT /cs2/conta.
type LinkInput struct {
	Nickname string `json:"nickname"`
}

var (
	ErrInvalidNickname = errors.New("nickname da FACEIT inválido")
	ErrFaceitNotFound  = errors.New("a FACEIT não conhece esse nickname")
	ErrDisabled        = errors.New("integração com o CS2 desligada")
	ErrRateLimited     = errors.New("a FACEIT pediu para esperar; tente de novo em instantes")
	// ErrUnavailable: a FACEIT respondeu 5xx ou não respondeu. O texto é o
	// mesmo que o app já mostra para código desconhecido.
	ErrUnavailable = errors.New("Não deu para salvar agora. Tente de novo em instantes.")
)

// ParseNickname: o nickname aparado, de 2 a 32 letras, números, - ou _ (a
// FACEIT não documenta o formato; isso só barra lixo antes da consulta).
func ParseNickname(raw string) (string, error) {
	s := strings.TrimSpace(raw)
	n := utf8.RuneCountInString(s)
	if n < 2 || n > 32 || strings.IndexFunc(s, invalidRune) >= 0 {
		return "", ErrInvalidNickname
	}
	return s, nil
}

func invalidRune(r rune) bool {
	return !unicode.IsLetter(r) && !unicode.IsDigit(r) && r != '-' && r != '_'
}
