package opendota

import (
	"errors"
	"fmt"
	"time"
)

// Player: o perfil de um jogador (account_id de 32 bits e o nome na Steam).
type Player struct {
	AccountID int64
	Name      string
}

// Match: uma partida recente do jogador. PlayerSlot < 128 é Radiant;
// RadiantWin nil é partida sem resultado. LobbyType e GameMode seguem as
// constantes da OpenDota (odota/dotaconstants, lobby_type.json e
// game_mode.json).
type Match struct {
	ID              int64
	PlayerSlot      int
	RadiantWin      *bool
	StartedAt       time.Time
	DurationSeconds int
	GameMode        int
	LobbyType       int
	LeaverStatus    int
}

var (
	ErrNotFound     = errors.New("opendota: não encontrado")
	ErrRateLimited  = errors.New("opendota: limite de pedidos")
	ErrUnauthorized = errors.New("opendota: chave recusada")
	// ErrUnavailable: a OpenDota respondeu 5xx ou não respondeu (rede,
	// tempo esgotado).
	ErrUnavailable = errors.New("opendota: fora do ar")
)

// RateLimitError: a OpenDota (ou o limitador local) pediu para esperar
// RetryAfter. errors.Is(err, ErrRateLimited) vale.
type RateLimitError struct{ RetryAfter time.Duration }

func (e *RateLimitError) Error() string {
	return fmt.Sprintf("%v (espere %s)", ErrRateLimited, e.RetryAfter.Round(time.Second))
}

func (e *RateLimitError) Is(target error) bool { return target == ErrRateLimited }

// RetryAfter: quanto esperar, se err for limite de taxa (0 se não for).
func RetryAfter(err error) time.Duration {
	var rl *RateLimitError
	if errors.As(err, &rl) {
		return rl.RetryAfter
	}
	return 0
}

// Formatos das respostas.
type playerJSON struct {
	Profile *struct {
		AccountID   int64   `json:"account_id"`
		PersonaName *string `json:"personaname"`
	} `json:"profile"`
}

type matchJSON struct {
	MatchID      int64 `json:"match_id"`
	PlayerSlot   int   `json:"player_slot"`
	RadiantWin   *bool `json:"radiant_win"`
	StartTime    int64 `json:"start_time"`
	Duration     int   `json:"duration"`
	GameMode     int   `json:"game_mode"`
	LobbyType    int   `json:"lobby_type"`
	LeaverStatus int   `json:"leaver_status"`
}

func (m matchJSON) match() Match {
	return Match{
		ID: m.MatchID, PlayerSlot: m.PlayerSlot, RadiantWin: m.RadiantWin, StartedAt: time.Unix(m.StartTime, 0),
		DurationSeconds: m.Duration, GameMode: m.GameMode, LobbyType: m.LobbyType, LeaverStatus: m.LeaverStatus,
	}
}
