// Package dota guarda a conta do Dota 2 que a pessoa informa (Friend ID ou
// SteamID64, sem login da Steam) e implementa palpite.HistoryResolver: o
// resultado do palpite vem das partidas recentes da conta na OpenDota,
// depois que a partida termina (resolver.go). Só o resultado de quem
// transmite. ADR 0104.
package dota

import (
	"errors"
	"strconv"
	"strings"
	"time"
)

// Account: a conta informada (dota_contas): o account_id de 32 bits (o
// Friend ID do Dota) e o nome na Steam quando vinculou.
type Account struct {
	UserID    string
	AccountID int64
	Name      string
	CreatedAt time.Time
}

// View é o que GET/PUT/DELETE /dota/conta devolvem.
type View struct {
	Enabled   bool   `json:"enabled"`
	Linked    bool   `json:"linked"`
	AccountID int64  `json:"account_id"`
	Name      string `json:"name"`
}

// LinkInput: PUT /dota/conta. ID é o Friend ID ou o SteamID64.
type LinkInput struct {
	ID string `json:"id"`
}

// steamBase: SteamID64 = steamBase + account_id.
const steamBase = 76561197960265728

// maxAccountID: o account_id cabe em 32 bits.
const maxAccountID = 1<<32 - 1

var (
	ErrInvalidID    = errors.New("use o Friend ID do Dota ou o SteamID64 (só números)")
	ErrDotaNotFound = errors.New("a OpenDota não conhece essa conta")
	ErrDisabled     = errors.New("integração com o Dota 2 desligada")
	ErrRateLimited  = errors.New("a OpenDota pediu para esperar; tente de novo em instantes")
	// ErrUnavailable: a OpenDota respondeu 5xx ou não respondeu. O texto é o
	// mesmo que o app já mostra para código desconhecido.
	ErrUnavailable = errors.New("Não deu para salvar agora. Tente de novo em instantes.")
)

// ParseID: o Friend ID (account_id, até 10 dígitos) ou o SteamID64 (17
// dígitos, steamBase + account_id) → account_id de 1 a 2³²−1.
func ParseID(raw string) (int64, error) {
	s := strings.TrimSpace(raw)
	if s == "" || len(s) > 17 || strings.IndexFunc(s, notDigit) >= 0 {
		return 0, ErrInvalidID
	}
	v, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return 0, ErrInvalidID
	}
	if v >= steamBase {
		v -= steamBase
	}
	if v < 1 || v > maxAccountID {
		return 0, ErrInvalidID
	}
	return v, nil
}

func notDigit(r rune) bool { return r < '0' || r > '9' }
