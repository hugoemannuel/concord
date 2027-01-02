package liveobs

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var errBanco = errors.New("banco caiu")

// fakeStatsTx anota os comandos e falha no que tiver o texto failOn.
type fakeStatsTx struct {
	failOn string
	since  time.Time
	ran    []string
	args   []any
}

func (f *fakeStatsTx) fail(sql string) error {
	if f.failOn != "" && strings.Contains(sql, f.failOn) {
		return errBanco
	}
	return nil
}

func (f *fakeStatsTx) QueryRow(_ context.Context, sql string, _ ...any) pgx.Row {
	return fakeSince{f.since, f.fail(sql)}
}

func (f *fakeStatsTx) Exec(_ context.Context, sql string, args ...any) (pgconn.CommandTag, error) {
	f.ran, f.args = append(f.ran, strings.Fields(sql)[0]), append(f.args, args...)
	return pgconn.CommandTag{}, f.fail(sql)
}

type fakeSince struct {
	at  time.Time
	err error
}

func (r fakeSince) Scan(dest ...any) error {
	*dest[0].(*time.Time) = r.at
	return r.err
}

// Apaga e refaz a partir do mesmo instante: com instantes diferentes, sobraria sessão
// sem resumo ou com o resumo velho.
func TestRebuildStatsApagaERefazDoMesmoInstante(t *testing.T) {
	since := time.Date(2026, 12, 31, 12, 0, 0, 0, time.UTC)
	tx := &fakeStatsTx{since: since}
	if err := rebuildStats(context.Background(), tx); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(tx.ran, " "); got != "DELETE INSERT" {
		t.Errorf("comandos = %q, quer DELETE INSERT", got)
	}
	if len(tx.args) != 2 || tx.args[0] != since || tx.args[1] != since {
		t.Errorf("instantes = %v, quer %v nos dois", tx.args, since)
	}
}

// O erro sobe (é ele que desfaz a transação) e nada roda depois da falha.
func TestRebuildStatsParaNaPrimeiraFalha(t *testing.T) {
	for failOn, want := range map[string]string{
		"MAX(seen_at)":                   "",
		"DELETE FROM live_session_stats": "DELETE",
		"INSERT INTO live_session_stats": "DELETE INSERT",
	} {
		tx := &fakeStatsTx{failOn: failOn}
		if err := rebuildStats(context.Background(), tx); !errors.Is(err, errBanco) {
			t.Errorf("falha em %q: erro = %v, quer %v", failOn, err, errBanco)
		}
		if got := strings.Join(tx.ran, " "); got != want {
			t.Errorf("falha em %q: rodou %q, quer %q", failOn, got, want)
		}
	}
}
