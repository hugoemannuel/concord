package typingstyle

import (
	"context"
	"errors"
	"strconv"
	"testing"
	"time"
)

type fakeSource struct {
	stored map[string]Stored
	err    error
	loads  int
	during func()
}

func (f *fakeSource) Load(_ context.Context, userID string) (Stored, error) {
	f.loads++
	out := f.stored[userID]
	if f.during != nil {
		f.during()
	}
	return out, f.err
}

func newTestLive(src *fakeSource) (*Live, *time.Time) {
	now := time.Unix(1_700_000_000, 0)
	l := NewLive(src)
	l.now = func() time.Time { return now }
	return l, &now
}

func TestLiveConsultaUmaVezEDepoisSoDeMemoria(t *testing.T) {
	src := &fakeSource{stored: map[string]Stored{"ana": {Style: Style{Animation: "foguete", Text: "já vai"}, BlockedBy: []string{"bia"}}}}
	l, now := newTestLive(src)
	for i := 0; i < 5; i++ {
		look, err := l.Look(context.Background(), "ana")
		if err != nil || look.Animation != "foguete" || look.Phrase != "já vai" {
			t.Fatalf("look = %+v, %v", look, err)
		}
		if !look.HiddenFrom("bia") || look.HiddenFrom("caio") {
			t.Fatalf("só quem bloqueou não vê: %+v", look)
		}
	}
	// Quem não tem estilo também fica guardado (é o caso da maioria).
	l.Look(context.Background(), "caio")
	if look, _ := l.Look(context.Background(), "caio"); look.Custom() {
		t.Fatalf("sem linha é o padrão: %+v", look)
	}
	if src.loads != 2 {
		t.Fatalf("%d consultas, quer 2 (uma por pessoa)", src.loads)
	}
	*now = now.Add(liveTTL)
	l.Look(context.Background(), "ana")
	if src.loads != 3 {
		t.Fatalf("depois do prazo confere de novo: %d", src.loads)
	}
}

func TestLiveEsqueceNaTroca(t *testing.T) {
	src := &fakeSource{stored: map[string]Stored{"ana": {Style: Style{Animation: "onda"}}}}
	l, _ := newTestLive(src)
	l.Look(context.Background(), "ana")
	src.stored["ana"] = Stored{Style: Style{Animation: "cafe"}}
	l.Forget("ana")
	if look, _ := l.Look(context.Background(), "ana"); look.Animation != "cafe" {
		t.Fatalf("look = %+v", look)
	}
}

func TestLiveNaoGuardaOQueMudouDuranteAConsulta(t *testing.T) {
	src := &fakeSource{stored: map[string]Stored{"ana": {Style: Style{Animation: "onda"}}}}
	l, _ := newTestLive(src)
	src.during = func() {
		src.during = nil
		src.stored["ana"] = Stored{Style: Style{Animation: "cafe"}}
		l.Forget("ana")
	}
	// Leu o antigo, viu que mudou e leu de novo: nem usa nem guarda o velho.
	for i := 0; i < 2; i++ {
		if look, _ := l.Look(context.Background(), "ana"); look.Animation != "cafe" {
			t.Fatalf("ficou com o estilo velho: %+v", look)
		}
	}
	if src.loads != 2 {
		t.Fatalf("%d consultas, quer 2", src.loads)
	}
}

func TestLiveErroNaoFicaGuardado(t *testing.T) {
	src := &fakeSource{err: errors.New("caiu")}
	l, _ := newTestLive(src)
	if _, err := l.Look(context.Background(), "ana"); err == nil {
		t.Fatal("o erro precisa chegar a quem chamou")
	}
	src.err = nil
	if _, err := l.Look(context.Background(), "ana"); err != nil || src.loads != 2 {
		t.Fatalf("err = %v, consultas = %d", err, src.loads)
	}
}

func TestLiveBloqueiosDemaisEscondeAFraseDeTodos(t *testing.T) {
	src := &fakeSource{stored: map[string]Stored{"ana": {Style: Style{Animation: "onda", Text: "oi"}, BlockedBy: make([]string, maxBlockers+1)}}}
	l, _ := newTestLive(src)
	if look, _ := l.Look(context.Background(), "ana"); look.Custom() {
		t.Fatalf("lista cortada não pode vazar a frase: %+v", look)
	}
}

func TestLiveTemLimiteDeContas(t *testing.T) {
	l, _ := newTestLive(&fakeSource{})
	for i := 0; i < liveMax+10; i++ {
		l.Look(context.Background(), strconv.Itoa(i))
	}
	if n := len(l.entries); n > liveMax {
		t.Fatalf("guardou %d contas, limite %d", n, liveMax)
	}
}
