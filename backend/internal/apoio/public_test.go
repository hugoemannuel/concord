package apoio

import (
	"encoding/json"
	"strings"
	"testing"
)

func hideBia(e *env) {
	u := e.store.users["bia"]
	u.hidden = true
	e.store.users["bia"] = u
}

// Quem desligou "aparecer nos ranks" fica na posição como Pessoa oculta.
func TestViewMascaraPessoaOculta(t *testing.T) {
	e := newEnv()
	hideBia(e)
	e.store.add("x", "bia", 5000, StatusApproved, ptr(t0))
	e.store.add("y", "ana", 1000, StatusApproved, ptr(t0))
	for _, viewer := range []string{"ana", "bia"} {
		v, err := e.svc.View(ctx, viewer)
		if err != nil {
			t.Fatal(err)
		}
		if o := v.Top[0]; !o.Hidden || o.UserID != "" || o.Username != "" || o.DisplayName != "" || o.AvatarURL != "" || o.Position != 1 {
			t.Fatalf("%s viu a oculta: %+v", viewer, o)
		}
		if v.Top[1].UserID != "ana" || v.Top[1].Hidden {
			t.Fatalf("visível mascarada: %+v", v.Top[1])
		}
	}
	if v, _ := e.svc.View(ctx, "bia"); v.MyPosition != 1 {
		t.Fatalf("a oculta perdeu a própria posição: %d", v.MyPosition)
	}
}

func TestViewFechadaMascaraEMantemPosicaoDaOculta(t *testing.T) {
	e := newEnv()
	closed := t0
	e.store.closedAt = &closed
	e.store.winners = []RankEntry{{UserID: "bia", Username: "bia", Position: 1, Hidden: true}, {UserID: "ana", Username: "ana", Position: 2}}
	v, err := e.svc.View(ctx, "bia")
	if err != nil {
		t.Fatal(err)
	}
	if v.MyPosition != 1 || v.Top[0].UserID != "" || !v.Top[0].Hidden {
		t.Fatalf("view = %+v", v)
	}
}

func TestEventoAoVivoMascaraPessoaOculta(t *testing.T) {
	e := newEnv()
	raw := e.svc.updateEvent([]RankEntry{{UserID: "bia", Username: "bia_x", DisplayName: "Bia", Position: 1, Hidden: true}})
	if strings.Contains(string(raw), "bia") || strings.Contains(string(raw), "Bia") || !strings.Contains(string(raw), `"hidden":true`) {
		t.Fatalf("evento = %s", raw)
	}
}

// Trocar a opção com a campanha aberta reenvia o top para todo mundo.
func TestRefreshTopReenviaORanking(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 5000, StatusApproved, ptr(t0))
	hideBia(e)
	e.svc.RefreshTop(ctx)
	if e.pub.count(EventUpdate) != 1 {
		t.Fatalf("eventos = %d", e.pub.count(EventUpdate))
	}
	var payload struct{ Top []RankEntry }
	_ = json.Unmarshal(e.pub.events[0].payload, &payload)
	if len(payload.Top) != 1 || !payload.Top[0].Hidden {
		t.Fatalf("top = %+v", payload.Top)
	}
}

func TestRefreshTopSemCampanhaNaoAvisa(t *testing.T) {
	e := newEnv()
	e.svc.endsAt = nil
	e.svc.RefreshTop(ctx)
	if len(e.pub.events) != 0 {
		t.Fatalf("eventos = %+v", e.pub.events)
	}
}
