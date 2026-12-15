package faceit

import (
	"errors"
	"fmt"
	"time"
)

// Player: o jogador na FACEIT (player_id e nickname).
type Player struct {
	ID       string
	Nickname string
}

// Match: uma partida do histórico do jogador. Winner é a chave do time
// vencedor em Teams (results.winner); Teams, o player_id de quem jogou em
// cada time. FinishedAt zero: ainda não terminou.
type Match struct {
	ID         string
	Status     string
	StartedAt  time.Time
	FinishedAt time.Time
	Winner     string
	Teams      map[string][]string
}

var (
	ErrNotFound     = errors.New("faceit: não encontrado")
	ErrRateLimited  = errors.New("faceit: limite de pedidos")
	ErrUnauthorized = errors.New("faceit: chave recusada")
	// ErrUnavailable: a FACEIT respondeu 5xx ou não respondeu.
	ErrUnavailable = errors.New("faceit: fora do ar")
)

// RateLimitError: a FACEIT (ou o limitador local) pediu para esperar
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

// Formatos das respostas (swagger oficial: Player, MatchHistoryList).
type playerJSON struct {
	PlayerID string `json:"player_id"`
	Nickname string `json:"nickname"`
}

type historyJSON struct {
	Items []struct {
		MatchID    string `json:"match_id"`
		Status     string `json:"status"`
		StartedAt  int64  `json:"started_at"`
		FinishedAt int64  `json:"finished_at"`
		Results    struct {
			Winner string `json:"winner"`
		} `json:"results"`
		Teams map[string]struct {
			Players []struct {
				PlayerID string `json:"player_id"`
			} `json:"players"`
		} `json:"teams"`
	} `json:"items"`
}

// msThreshold: a documentação não diz se started_at e finished_at vêm em
// segundos ou milissegundos; acima disso (ano 2286 em segundos) é ms.
const msThreshold = 1e10

// unixOf: o instante de um horário em segundos ou milissegundos (0 = zero).
func unixOf(v int64) time.Time {
	switch {
	case v <= 0:
		return time.Time{}
	case v > msThreshold:
		return time.UnixMilli(v)
	}
	return time.Unix(v, 0)
}

func (h historyJSON) matches() []Match {
	out := make([]Match, len(h.Items))
	for i, it := range h.Items {
		teams := make(map[string][]string, len(it.Teams))
		for key, t := range it.Teams {
			for _, p := range t.Players {
				teams[key] = append(teams[key], p.PlayerID)
			}
		}
		out[i] = Match{ID: it.MatchID, Status: it.Status, StartedAt: unixOf(it.StartedAt), FinishedAt: unixOf(it.FinishedAt),
			Winner: it.Results.Winner, Teams: teams}
	}
	return out
}
