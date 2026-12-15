package apilimit

import (
	"context"
	"errors"
	"testing"
	"time"
)

func TestLimiterJanelas(t *testing.T) {
	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	l := New(Limit{N: 2, Per: time.Second}, Limit{N: 3, Per: time.Minute})
	var slept []time.Duration
	l.WithClock(func() time.Time { return now }, func(_ context.Context, d time.Duration) error {
		slept = append(slept, d)
		now = now.Add(d)
		return nil
	})
	ctx := context.Background()
	for i := 0; i < 3; i++ {
		if d, err := l.Wait(ctx); err != nil || d != 0 {
			t.Fatal(i, d, err)
		}
	}
	// O 3º esperou o segundo virar (vaga em até 2 s).
	if len(slept) != 1 || slept[0] != time.Second {
		t.Fatalf("esperas = %v", slept)
	}
	// O 4º só cabe daqui a quase um minuto: não espera, devolve quanto falta.
	if d, err := l.Wait(ctx); err != nil || d < 50*time.Second {
		t.Fatalf("4º: %s, %v", d, err)
	}
}

func TestLimiterRespeitaOContexto(t *testing.T) {
	l := New(Limit{N: 1, Per: time.Second})
	ctx, cancel := context.WithCancel(context.Background())
	l.Wait(ctx)
	cancel()
	if _, err := l.Wait(ctx); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelado: %v", err)
	}
}

// Block segura todo mundo pelo Retry-After.
func TestLimiterBlock(t *testing.T) {
	now := time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)
	l := New(Limit{N: 10, Per: time.Second}).WithClock(func() time.Time { return now }, nil)
	l.Block(30 * time.Second)
	if d, err := l.Wait(context.Background()); err != nil || d != 30*time.Second {
		t.Fatalf("bloqueado: %s, %v", d, err)
	}
	now = now.Add(30 * time.Second)
	if d, err := l.Wait(context.Background()); err != nil || d != 0 {
		t.Fatalf("depois: %s, %v", d, err)
	}
}
