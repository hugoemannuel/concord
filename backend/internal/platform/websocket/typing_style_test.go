package websocket

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/typingstyle"
)

// styleSource é o banco dos estilos; conta as consultas.
type styleSource struct {
	stored map[string]typingstyle.Stored
	err    error
	loads  int
}

func (s *styleSource) Load(_ context.Context, userID string) (typingstyle.Stored, error) {
	s.loads++
	return s.stored[userID], s.err
}

func withStyles(f *typingFixture, src *styleSource) *typingstyle.Live {
	live := typingstyle.NewLive(src)
	f.typing.WithStyles(live)
	return live
}

func TestTypingLevaOEstiloSalvo(t *testing.T) {
	f := newTypingFixture()
	src := &styleSource{stored: map[string]typingstyle.Stored{
		"ana": {Style: typingstyle.Style{Animation: "foguete", Text: "já vai"}},
	}}
	withStyles(f, src)
	canal, dm := f.join("bia", "channel:c1"), f.join("bia", "user:bia")

	// O app não escolhe nada no evento: o que ele mandar além da sala é ignorado.
	f.typing.Handle(context.Background(), "ana", "typing",
		[]byte(`{"room":"channel:c1","style":{"animation":"cafe","phrase":"burlei"}}`))
	f.typing.wait()
	f.send("ana", "typing", "conversation:d1")

	for name, c := range map[string]*Client{"canal": canal, "dm": dm} {
		got := typingEvents(t, c)
		if len(got) != 1 || got[0].Payload.DisplayName != "Ana" {
			t.Fatalf("%s: %+v", name, got)
		}
		if s := got[0].Payload.Style; s == nil || s.Animation != "foguete" || s.Phrase != "já vai" {
			t.Fatalf("%s: estilo = %+v", name, s)
		}
	}
	if src.loads != 1 {
		t.Fatalf("%d consultas para 2 eventos, quer 1", src.loads)
	}
}

func TestTypingSemEstiloFicaComoAntes(t *testing.T) {
	f := newTypingFixture()
	withStyles(f, &styleSource{stored: map[string]typingstyle.Stored{
		"caio": {Style: typingstyle.Style{Animation: typingstyle.DefaultAnimation}},
	}})
	bia := f.join("bia", "channel:c1")
	f.send("ana", "typing", "channel:c1")
	f.send("caio", "typing", "channel:c1")
	f.send("ana", "typing:stop", "channel:c1")
	got := typingEvents(t, bia)
	if len(got) != 3 {
		t.Fatalf("eventos = %+v", got)
	}
	for _, ev := range got {
		if ev.Payload.Style != nil {
			t.Fatalf("o padrão não leva estilo: %+v", ev)
		}
	}
}

func TestTypingQuemBloqueouNaoVeOEstilo(t *testing.T) {
	f := newTypingFixture()
	src := &styleSource{stored: map[string]typingstyle.Stored{
		"ana": {Style: typingstyle.Style{Animation: "onda", Text: "oi"}, BlockedBy: []string{"bia"}},
	}}
	live := withStyles(f, src)
	bia, caio := f.join("bia", "channel:c1"), f.join("caio", "channel:c1")

	f.send("ana", "typing", "channel:c1")
	if got := typingEvents(t, bia); len(got) != 1 || got[0].Payload.Style != nil {
		t.Fatalf("quem bloqueou recebe só o comum: %+v", got)
	}
	if got := typingEvents(t, caio); len(got) != 1 || got[0].Payload.Style == nil {
		t.Fatalf("os outros veem: %+v", got)
	}

	// Desbloqueou: vale já no próximo evento.
	src.stored["ana"] = typingstyle.Stored{Style: typingstyle.Style{Animation: "onda", Text: "oi"}}
	live.Forget("ana")
	f.clock.Add(3 * time.Second)
	f.send("ana", "typing", "channel:c1")
	if got := typingEvents(t, bia); len(got) != 1 || got[0].Payload.Style == nil {
		t.Fatalf("desbloqueou: %+v", got)
	}
}

func TestTypingErroNoEstiloNaoSeguraOAviso(t *testing.T) {
	f := newTypingFixture()
	withStyles(f, &styleSource{err: errors.New("caiu")})
	bia := f.join("bia", "channel:c1")
	f.send("ana", "typing", "channel:c1")
	if got := typingEvents(t, bia); len(got) != 1 || got[0].Payload.Style != nil {
		t.Fatalf("eventos = %+v", got)
	}
}
