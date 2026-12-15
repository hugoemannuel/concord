package palpite

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// router: as rotas com o userID do cabeçalho X-User.
func router(src source) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src), func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")); c.Next() })
	return r
}

func hit(r *gin.Engine, user, method, path, body string) (int, map[string]any) {
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("X-User", user)
	r.ServeHTTP(w, req)
	var out map[string]any
	json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

// Pelo serviço de verdade (com fakes): o fluxo inteiro e o contrato.
func TestHandlerFluxoManual(t *testing.T) {
	e := newEnv(t)
	e.real("mugis", "ana", "bia")
	e.live("mugis", "ana", "bia")
	r := router(e.svc)

	code, pts := hit(r, "bia", http.MethodGet, "/api/palpites/pontos", "")
	if code != 200 || pts["points"] != float64(InitialPoints) || pts["can_play"] != true {
		t.Fatalf("pontos = %d %v", code, pts)
	}
	if code, out := hit(r, "fora", http.MethodGet, "/api/calls/call-1/palpites", ""); code != 403 || out["code"] != "not_participant" {
		t.Fatalf("lista de fora = %d %v", code, out)
	}
	// Lista vazia: arrays (nunca null) e o can_moderate de quem pede.
	code, empty := hit(r, "ana", http.MethodGet, "/api/calls/call-1/palpites", "")
	if lol, ok := empty["lol_sharers"].([]any); code != 200 || !ok || len(lol) != 0 || empty["can_moderate"] != false {
		t.Fatalf("lista vazia = %d %v", code, empty)
	}
	if items, ok := empty["palpites"].([]any); !ok || len(items) != 0 {
		t.Fatalf("palpites vazia = %v", empty)
	}
	code, p := hit(r, "ana", http.MethodPost, "/api/calls/call-1/palpites", `{"sharer_id":"mugis","question":"Mugis ganha?","option_a":"Ganha","option_b":"Perde","mode":"manual","window_seconds":60}`)
	if code != 201 || p["status"] != "open" || p["auto"] != nil || p["my"] != nil {
		t.Fatalf("abrir = %d %v", code, p)
	}
	for _, k := range []string{"id", "call_id", "sharer_id", "opener_id", "question", "option_a", "option_b", "mode", "status", "winner", "closes_at", "created_at", "total_a", "total_b", "count_a", "count_b", "auto", "my",
		"projected_a", "projected_b", "stakes", "cancel_request", "cancel_refused"} {
		if _, ok := p[k]; !ok {
			t.Fatalf("palpite sem %q: %v", k, p)
		}
	}
	id := p["id"].(string)
	code, p = hit(r, "bia", http.MethodPost, "/api/palpites/"+id+"/apostas", `{"option":"a","points":100}`)
	my := p["my"].(map[string]any)
	// Sem a escolha: aceitou a diferença. Sozinha no palpite, nada voltaria.
	if code != 200 || p["total_a"] != float64(100) || my["points"] != float64(100) || my["excess"] != "keep" ||
		my["staked"] != float64(100) || my["kept"] != float64(100) || my["returned"] != float64(0) || p["projected_a"] != float64(100) {
		t.Fatalf("apostar = %d %v", code, p)
	}
	if code, out := hit(r, "bia", http.MethodPost, "/api/palpites/"+id+"/excedente", `{"excess":"tudo"}`); code != 400 || out["code"] != "invalid" {
		t.Fatalf("escolha torta = %d %v", code, out)
	}
	// Sozinha no palpite não é um 1 contra 1: não há o que retirar.
	if code, out := hit(r, "bia", http.MethodPost, "/api/palpites/"+id+"/excedente", `{"excess":"withdraw"}`); code != 403 || out["code"] != "forbidden" {
		t.Fatalf("retirar fora do 1 contra 1 = %d %v", code, out)
	}
	code, p = hit(r, "bia", http.MethodPost, "/api/palpites/"+id+"/excedente", `{"excess":"keep"}`)
	if my := p["my"].(map[string]any); code != 200 || my["excess"] != "keep" || my["kept"] != float64(100) || p["projected_a"] != float64(100) {
		t.Fatalf("aceitar = %d %v", code, p)
	}
	stakes := p["stakes"].([]any)
	if len(stakes) != 1 || len(stakes[0].(map[string]any)) != 3 || stakes[0].(map[string]any)["excess"] != "keep" {
		t.Fatalf("apostas sem dono = %v", stakes)
	}
	if code, out := hit(r, "ana", http.MethodPost, "/api/palpites/"+id+"/excedente", `{"excess":"keep"}`); code != 409 || out["code"] != "no_bet" {
		t.Fatalf("sem aposta = %d %v", code, out)
	}
	if code, p = hit(r, "mugis", http.MethodPost, "/api/palpites/"+id+"/travar", ""); code != 200 || p["status"] != "locked" {
		t.Fatalf("travar = %d %v", code, p)
	}
	if code, p = hit(r, "mugis", http.MethodPost, "/api/palpites/"+id+"/resolver", `{"winner":"a"}`); code != 200 || p["winner"] != "a" {
		t.Fatalf("resolver = %d %v", code, p)
	}
	code, list := hit(r, "bia", http.MethodGet, "/api/calls/call-1/palpites", "")
	items := list["palpites"].([]any)
	if code != 200 || len(items) != 1 || items[0].(map[string]any)["my"].(map[string]any)["payout"] != float64(100) {
		t.Fatalf("lista = %d %v", code, list)
	}
	if code, out := hit(r, "ana", http.MethodPost, "/api/palpites/"+id+"/cancelar", ""); code != 409 || out["code"] != "closed" {
		t.Fatalf("cancelar resolvido = %d %v", code, out)
	}
}

type errSource struct{ err error }

func (s errSource) Points(context.Context, string) (PointsView, error) { return PointsView{}, s.err }
func (s errSource) List(context.Context, string, string) (ListView, error) {
	return ListView{}, s.err
}
func (s errSource) Open(context.Context, string, string, OpenInput) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) Stake(context.Context, string, string, StakeInput) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) Lock(context.Context, string, string) (Palpite, error) { return Palpite{}, s.err }
func (s errSource) Resolve(context.Context, string, string, ResolveInput) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) Cancel(context.Context, string, string) (Palpite, error) { return Palpite{}, s.err }
func (s errSource) SetExcess(context.Context, string, string, ExcessInput) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) AcceptCancel(context.Context, string, string) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) RefuseCancel(context.Context, string, string) (Palpite, error) {
	return Palpite{}, s.err
}
func (s errSource) Visible(string) bool { return true }

func TestHandlerTabelaDeErros(t *testing.T) {
	cases := []struct {
		err    error
		status int
		code   string
	}{
		{ErrNotFound, 404, "not_found"},
		{ErrNotParticipant, 403, "not_participant"},
		{&NotEligibleError{Reason: BlockedGuest}, 403, "not_eligible"},
		{ErrForbidden, 403, "forbidden"},
		{ErrInvalid, 400, "invalid"},
		{ErrNoLive, 409, "no_live"},
		{ErrAlreadyActive, 409, "already_active"},
		{ErrClosed, 409, "closed"},
		{ErrStale, 409, "closed"},
		{ErrWrongSide, 409, "wrong_side"},
		{ErrStakeLimit, 400, "stake_limit"},
		{ErrInsufficientPoints, 409, "insufficient_points"},
		{ErrAutoUnavailable, 409, "auto_unavailable"},
		{ErrGameTooOld, 409, "game_too_old"},
		{ErrNoBet, 409, "no_bet"},
		{ErrNoRequest, 404, "not_found"},
		{ErrCancelWait, 429, "cancel_wait"},
		{errors.New("banco fora"), 500, ""},
	}
	for _, c := range cases {
		r := router(errSource{c.err})
		code, out := hit(r, "u", http.MethodPost, "/api/palpites/x/apostas", `{"option":"a","points":10}`)
		if code != c.status || (c.code != "" && out["code"] != c.code) {
			t.Errorf("%v = %d %v", c.err, code, out)
		}
		if c.code == "not_eligible" && out["blocked"] != BlockedGuest {
			t.Errorf("sem blocked: %v", out)
		}
		if c.status == 500 && strings.Contains(out["error"].(string), "banco") {
			t.Errorf("500 vazou o detalhe: %v", out)
		}
	}
	r := router(errSource{})
	for _, path := range []string{"/api/calls/c/palpites", "/api/palpites/x/apostas", "/api/palpites/x/resolver", "/api/palpites/x/excedente"} {
		if code, out := hit(r, "u", http.MethodPost, path, `{nada`); code != 400 || out["code"] != "invalid" {
			t.Errorf("%s com JSON ruim = %d %v", path, code, out)
		}
	}
	for _, path := range []string{"/api/palpites/x/travar", "/api/palpites/x/cancelar", "/api/palpites/x/cancelar/aceitar", "/api/palpites/x/cancelar/recusar"} {
		if code, _ := hit(r, "u", http.MethodPost, path, ""); code != 200 {
			t.Errorf("%s = %d", path, code)
		}
	}
	if code, _ := hit(r, "u", http.MethodGet, "/api/palpites/pontos", ""); code != 200 {
		t.Errorf("pontos = %d", code)
	}
}
