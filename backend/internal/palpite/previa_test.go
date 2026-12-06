package palpite

import (
	"context"
	"net/http"
	"testing"
)

// previaEnv: palpites em prévia do time (mugis e ana); bia, conta real na
// mesma call, está fora. mugis transmite e ana já abriu um palpite.
func previaEnv(t *testing.T) (*env, Palpite) {
	t.Helper()
	e := newEnv(t)
	team := map[string]bool{"mugis": true, "ana": true}
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, InitialGrantIDs: []string{"mugis", "ana", "bia"},
		Visible: func(id string) bool { return team[id] }})
	e.st.accounts["bia"] = Account{EmailVerified: true}
	e.real("mugis", "ana")
	e.live("mugis", "ana", "bia")
	return e, e.open(t, "ana")
}

func TestPreviaForaDoTimeNaoVeOsPalpites(t *testing.T) {
	e, _ := previaEnv(t)
	ctx := context.Background()
	e.st.balances["bia"] = 5000 // pontos comprados: o saldo único não vaza
	v, err := e.svc.Points(ctx, "bia")
	if err != nil || v.Enabled || v.Points != 0 || v.BalanceCents != 0 || v.CanPlay || e.st.granted["bia"] {
		t.Fatalf("pontos fora do time = %+v, %v (sem os iniciais)", v, err)
	}
	list, err := e.svc.List(ctx, "call-1", "bia")
	if err != nil || list.Enabled || list.Palpites == nil || len(list.Palpites) != 0 || list.LoLSharers == nil {
		t.Fatalf("lista fora do time = %+v, %v", list, err)
	}
	if list, err := e.svc.List(ctx, "outra-call", "bia"); err != nil || list.Enabled {
		t.Fatalf("fora da call também 200 vazio: %+v, %v", list, err)
	}
	if e.svc.Visible("bia") {
		t.Fatal("fora do time não vê")
	}
}

func TestPreviaTimeVeOsPalpitesComoAntes(t *testing.T) {
	e, p := previaEnv(t)
	ctx := context.Background()
	v, err := e.svc.Points(ctx, "ana")
	if err != nil || !v.Enabled || v.Points != InitialPoints || !v.CanPlay {
		t.Fatalf("pontos do time = %+v, %v", v, err)
	}
	list, err := e.svc.List(ctx, "call-1", "ana")
	if err != nil || !list.Enabled || len(list.Palpites) != 1 || list.Palpites[0].ID != p.ID {
		t.Fatalf("lista do time = %+v, %v", list, err)
	}
	if _, err := e.svc.Stake(ctx, p.ID, "mugis", StakeInput{Option: OptionA, Points: 10}); err != nil {
		t.Fatalf("palpitar no time: %v", err)
	}
}

// Com a prévia, o palpite:update não vai para a sala da call (lá está quem é
// de fora do time): vai para a sala de cada participante do time.
func TestPreviaUpdateSoParaQuemEDoTimeNaCall(t *testing.T) {
	e, p := previaEnv(t)
	if _, err := e.svc.Stake(context.Background(), p.ID, "mugis", StakeInput{Option: OptionA, Points: 10}); err != nil {
		t.Fatal(err)
	}
	rooms := map[string]bool{}
	for _, ev := range eventsOf(e.pub.take(), EventUpdate) {
		rooms[ev.room] = true
	}
	if !rooms["user:mugis"] || !rooms["user:ana"] || rooms["user:bia"] || rooms["call:call-1"] || len(rooms) != 2 {
		t.Fatalf("palpite:update foi para %v; quer só user:mugis e user:ana", rooms)
	}
}

func TestSemPreviaEnabledParaTodoMundo(t *testing.T) {
	e := newEnv(t)
	e.st.accounts["bia"] = Account{EmailVerified: true}
	e.live("mugis", "bia")
	ctx := context.Background()
	v, err := e.svc.Points(ctx, "bia")
	list, lerr := e.svc.List(ctx, "call-1", "bia")
	if err != nil || lerr != nil || !v.Enabled || !list.Enabled || !e.svc.Visible("bia") {
		t.Fatalf("sem prévia = %+v %+v, %v %v", v, list, err, lerr)
	}
	if _, err := e.svc.List(ctx, "outra-call", "bia"); err != ErrNotParticipant {
		t.Fatalf("sem prévia, fora da call segue 403: %v", err)
	}
}

// As rotas com o serviço de verdade: fora do time, as leituras respondem
// enabled:false e as ações 404 disabled (nada muda no palpite).
func TestPreviaRotasDosPalpites(t *testing.T) {
	e, p := previaEnv(t)
	r := router(e.svc)
	if code, v := hit(r, "bia", http.MethodGet, "/api/palpites/pontos", ""); code != 200 || v["enabled"] != false || v["points"] != float64(0) {
		t.Fatalf("pontos fora do time = %d %v", code, v)
	}
	if code, v := hit(r, "bia", http.MethodGet, "/api/calls/call-1/palpites", ""); code != 200 || v["enabled"] != false || len(v["palpites"].([]any)) != 0 {
		t.Fatalf("lista fora do time = %d %v", code, v)
	}
	if code, v := hit(r, "ana", http.MethodGet, "/api/palpites/pontos", ""); code != 200 || v["enabled"] != true {
		t.Fatalf("pontos do time = %d %v", code, v)
	}
	if code, v := hit(r, "ana", http.MethodGet, "/api/calls/call-1/palpites", ""); code != 200 || v["enabled"] != true {
		t.Fatalf("lista do time = %d %v", code, v)
	}
	actions := []struct{ path, body string }{
		{"/api/calls/call-1/palpites", `{"sharer_id":"mugis","question":"Ganha?","option_a":"Sim","option_b":"Não","mode":"manual","window_seconds":60}`},
		{"/api/palpites/" + p.ID + "/apostas", `{"option":"a","points":10}`},
		{"/api/palpites/" + p.ID + "/travar", ""},
		{"/api/palpites/" + p.ID + "/resolver", `{"winner":"a"}`},
		{"/api/palpites/" + p.ID + "/cancelar", ""},
		{"/api/palpites/" + p.ID + "/excedente", `{"excess":"keep"}`},
		{"/api/palpites/" + p.ID + "/cancelar/aceitar", ""},
		{"/api/palpites/" + p.ID + "/cancelar/recusar", ""},
	}
	for _, a := range actions {
		if code, out := hit(r, "bia", http.MethodPost, a.path, a.body); code != 404 || out["code"] != "disabled" {
			t.Errorf("%s fora do time = %d %v", a.path, code, out)
		}
	}
	if code, out := hit(r, "mugis", http.MethodPost, "/api/palpites/"+p.ID+"/travar", ""); code != 200 || out["status"] != "locked" {
		t.Fatalf("travar no time = %d %v", code, out)
	}
}
