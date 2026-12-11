package riot

import (
	"context"
	"errors"
	"net/http"
	"testing"
)

// previaService: a Riot ligada, em prévia do time (só u1); u2 está fora e
// já tinha conta informada antes da prévia.
func previaService(t *testing.T) (*Service, *fakeStore, *fakeRiot) {
	t.Helper()
	s, st, f := newTestService(t)
	s = s.WithVisible(func(id string) bool { return id == "u1" })
	st.accounts["u2"] = Account{UserID: "u2", RiotID: "Bia#BR1", PUUID: "p-2", Platform: "br1"}
	f.on("/americas/riot/account/v1/accounts/by-riot-id/mugis/br1", 200, `{"puuid":"p-1","gameName":"Mugis","tagLine":"BR1"}`)
	return s, st, f
}

func TestPreviaForaDoTimeNaoVeNemMexeNaContaDaRiot(t *testing.T) {
	s, st, _ := previaService(t)
	ctx := context.Background()
	v, err := s.View(ctx, "u2")
	if err != nil || v.Enabled || v.Linked || v.RiotID != "" {
		t.Fatalf("fora do time = %+v, %v", v, err)
	}
	if _, err := s.Link(ctx, "u2", LinkInput{RiotID: "mugis#br1"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("vincular fora do time = %v", err)
	}
	if _, err := s.Unlink(ctx, "u2"); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desvincular fora do time = %v", err)
	}
	if st.accounts["u2"].PUUID != "p-2" {
		t.Fatal("a conta de quem está fora não muda")
	}
}

func TestPreviaTimeUsaAContaDaRiotComoAntes(t *testing.T) {
	s, _, _ := previaService(t)
	ctx := context.Background()
	if v, err := s.View(ctx, "u1"); err != nil || !v.Enabled || v.Linked {
		t.Fatalf("time antes = %+v, %v", v, err)
	}
	if v, err := s.Link(ctx, "u1", LinkInput{RiotID: "mugis#br1"}); err != nil || !v.Linked || !v.Enabled {
		t.Fatalf("vincular no time = %+v, %v", v, err)
	}
	if v, err := s.Unlink(ctx, "u1"); err != nil || v.Linked {
		t.Fatalf("desvincular no time = %+v, %v", v, err)
	}
}

func TestSemPreviaContaDaRiotParaTodoMundo(t *testing.T) {
	s, _, _ := newTestService(t)
	s = s.WithVisible(nil)
	if v, err := s.View(context.Background(), "u2"); err != nil || !v.Enabled {
		t.Fatalf("sem prévia = %+v, %v", v, err)
	}
}

func TestPreviaRotasDaContaDaRiot(t *testing.T) {
	s, _, _ := previaService(t)
	r := newRouterAs(s, "u2")
	if code, v := do(r, http.MethodGet, "/api/riot/conta", ""); code != 200 || v["enabled"] != false || v["linked"] != false {
		t.Fatalf("GET fora do time = %d %v", code, v)
	}
	if code, out := do(r, http.MethodPut, "/api/riot/conta", `{"riot_id":"Mugis#BR1"}`); code != 503 || out["code"] != "disabled" {
		t.Fatalf("PUT fora do time = %d %v", code, out)
	}
	if code, out := do(r, http.MethodDelete, "/api/riot/conta", ""); code != 503 || out["code"] != "disabled" {
		t.Fatalf("DELETE fora do time = %d %v", code, out)
	}
	if code, v := do(newRouterAs(s, "u1"), http.MethodGet, "/api/riot/conta", ""); code != 200 || v["enabled"] != true {
		t.Fatalf("GET do time = %d %v", code, v)
	}
}
