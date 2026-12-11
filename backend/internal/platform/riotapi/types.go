package riotapi

import (
	"errors"
	"fmt"
	"time"
)

// Account: a conta da Riot (account-v1).
type Account struct {
	PUUID    string
	GameName string
	TagLine  string
}

// Game: a partida em andamento de alguém (spectator-v5). StartedAt fica
// zero enquanto a partida carrega (a Riot manda gameStartTime 0). QueueID
// é a fila (gameQueueConfigId; 0 na personalizada) e GameType o tipo
// (MATCHED_GAME, CUSTOM_GAME...).
type Game struct {
	ID            int64
	PlatformID    string
	QueueID       int
	GameType      string
	StartedAt     time.Time
	LengthSeconds int
}

// Participant: o que importa de cada jogador numa partida terminada.
type Participant struct {
	PUUID          string
	Win            bool
	EarlySurrender bool
}

// Match: a partida terminada (match-v5).
type Match struct {
	Participants    []Participant
	DurationSeconds int
}

var (
	ErrNotFound     = errors.New("riot: não encontrado")
	ErrRateLimited  = errors.New("riot: limite de pedidos")
	ErrUnauthorized = errors.New("riot: chave recusada")
	// ErrUnavailable: a Riot respondeu 5xx ou não respondeu (rede, tempo
	// esgotado).
	ErrUnavailable = errors.New("riot: fora do ar")
)

// RateLimitError: a Riot (ou o limitador local) pediu para esperar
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
type accountJSON struct {
	PUUID    string `json:"puuid"`
	GameName string `json:"gameName"`
	TagLine  string `json:"tagLine"`
}

type gameJSON struct {
	GameID        int64  `json:"gameId"`
	PlatformID    string `json:"platformId"`
	GameType      string `json:"gameType"`
	QueueID       int    `json:"gameQueueConfigId"`
	GameStartTime int64  `json:"gameStartTime"`
	GameLength    int    `json:"gameLength"`
}

type matchJSON struct {
	Info struct {
		GameDuration int `json:"gameDuration"`
		Participants []struct {
			PUUID                     string `json:"puuid"`
			Win                       bool   `json:"win"`
			GameEndedInEarlySurrender bool   `json:"gameEndedInEarlySurrender"`
		} `json:"participants"`
	} `json:"info"`
}
