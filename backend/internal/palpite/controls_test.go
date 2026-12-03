package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// No LoL, depois que a partida foi achada, só quem modera a call cancela:
// quem abriu ou transmite não pode desfazer o palpite ao ver a derrota.
// Antes da partida (esperando), os dois ainda cancelam.
func TestCancelLoLComPartidaSoQuemModera(t *testing.T) {
	e, r := newAutoEnv(t)
	ctx := context.Background()
	e.real("mod")
	e.calls.join("call-1", "mod")
	e.calls.moderators["call-1|mod"] = true
	r.set(func(r *fakeResolver) {
		r.match["mugis"] = LiveMatch{Ref: "BR1_7", StartedAt: e.now.Add(-time.Minute), LengthSeconds: 60}
	})
	p := openWaiting(t, e, r)
	for _, who := range []string{"ana", "mugis"} {
		if _, err := e.svc.Cancel(ctx, p.ID, who); !errors.Is(err, ErrForbidden) {
			t.Fatalf("%s cancelou com a partida achada: %v", who, err)
		}
	}
	if got, err := e.svc.Cancel(ctx, p.ID, "mod"); err != nil || got.Status != StatusCancelled {
		t.Fatalf("moderador = %+v, %v", got, err)
	}
}

func TestCancelLoLEsperandoAPartida(t *testing.T) {
	for _, who := range []string{"ana", "mugis"} {
		e, r := newAutoEnv(t)
		p := openWaiting(t, e, r)
		if got, err := e.svc.Cancel(context.Background(), p.ID, who); err != nil || got.Status != StatusCancelled {
			t.Fatalf("%s esperando = %+v, %v", who, got, err)
		}
	}
}

// action: travar, marcar resultado ou cancelar, por quem pede.
type action func(e *env, id, userID string) error

var controlActions = map[string]action{
	"trava": func(e *env, id, userID string) error {
		_, err := e.svc.Lock(context.Background(), id, userID)
		return err
	},
	"marca": func(e *env, id, userID string) error {
		_, err := e.svc.Resolve(context.Background(), id, userID, ResolveInput{Winner: OptionA})
		return err
	},
	"cancela": func(e *env, id, userID string) error {
		_, err := e.svc.Cancel(context.Background(), id, userID)
		return err
	},
}

// Quem abriu ou transmite precisa ser conta real (nem convidado, nem bot,
// com e-mail confirmado) para travar, marcar e cancelar.
func TestControlsSoContaReal(t *testing.T) {
	blocked := map[string]Account{
		"convidado":            {IsGuest: true, EmailVerified: true},
		"bot":                  {IsBot: true, EmailVerified: true},
		"e-mail sem confirmar": {},
	}
	for name, acc := range blocked {
		for act, do := range controlActions {
			for _, who := range []string{"ana", "mugis"} {
				e := newEnv(t)
				e.real("mugis", "ana")
				e.live("mugis", "ana")
				p := e.open(t, "ana")
				e.st.accounts[who] = acc
				if err := do(e, p.ID, who); !errors.Is(err, ErrForbidden) {
					t.Errorf("%s %s (%s): %v", who, act, name, err)
				}
			}
		}
	}
}

// Fora da call, quem abriu ou transmite só controla se ainda pertence ao
// lugar dela (o canal do servidor ou a DM); quem só saiu da call ou parou
// de transmitir segue podendo marcar (os 30 min depois do fim da live).
func TestControlsForaDaCallPrecisaDoLugar(t *testing.T) {
	for act, do := range controlActions {
		for _, who := range []string{"ana", "mugis"} {
			e := newEnv(t)
			e.real("mugis", "ana")
			e.live("mugis", "ana")
			p := e.open(t, "ana")
			e.calls.share("call-1", "mugis", false)
			e.calls.leave("call-1", who)
			if err := do(e, p.ID, who); !errors.Is(err, ErrForbidden) {
				t.Errorf("%s %s sem acesso ao lugar: %v", who, act, err)
			}
			e.calls.place["call-1|"+who] = true
			if err := do(e, p.ID, who); err != nil {
				t.Errorf("%s %s ainda no lugar: %v", who, act, err)
			}
		}
	}
}

// Erro ao ler a conta não vira "proibido": volta como erro.
func TestControlsErroNaContaVolta(t *testing.T) {
	e := newEnv(t)
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	p := e.open(t, "ana")
	e.st.accountErr = errors.New("banco fora")
	if _, err := e.svc.Lock(context.Background(), p.ID, "ana"); err == nil || errors.Is(err, ErrForbidden) {
		t.Fatalf("erro do banco = %v", err)
	}
}
