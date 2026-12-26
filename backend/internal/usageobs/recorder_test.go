package usageobs

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type fakeCounts struct {
	saved []map[Use]int
	err   error
}

func (f *fakeCounts) AddUses(_ context.Context, uses map[Use]int) error {
	if f.err != nil {
		return f.err
	}
	f.saved = append(f.saved, uses)
	return nil
}

func at(iso string) time.Time {
	t, err := time.Parse(time.RFC3339, iso)
	if err != nil {
		panic(err)
	}
	return t
}

func date(iso string) time.Time {
	t, err := time.Parse(time.DateOnly, iso)
	if err != nil {
		panic(err)
	}
	return t
}

func TestRecorderSomaPorPessoaDiaEFuncaoEGuardaOQueNaoGravou(t *testing.T) {
	store := &fakeCounts{err: errors.New("banco fora")}
	r := NewRecorder(store)
	r.now = func() time.Time { return at("2026-12-26T02:59:00Z") } // 25/12, 23:59 em Brasília
	r.Count("ana", "busca")
	r.Count("ana", "busca")
	r.Count("bia", "busca")
	r.Count("ana", "nome_inventado")
	r.Count("", "busca")
	r.flush(context.Background())
	r.now = func() time.Time { return at("2026-12-26T03:00:00Z") }
	r.Count("ana", "busca")
	store.err = nil
	r.flush(context.Background())
	r.flush(context.Background()) // sem nada novo, não grava
	want := []map[Use]int{{
		{UserID: "ana", Day: date("2026-12-25"), Feature: "busca"}: 2,
		{UserID: "bia", Day: date("2026-12-25"), Feature: "busca"}: 1,
		{UserID: "ana", Day: date("2026-12-26"), Feature: "busca"}: 1,
	}}
	if !reflect.DeepEqual(store.saved, want) {
		t.Errorf("gravado = %v, quer %v", store.saved, want)
	}
}

func TestRecorderTemTeto(t *testing.T) {
	r := NewRecorder(&fakeCounts{})
	r.limit = 2
	for _, id := range []string{"a", "b", "c"} {
		r.Count(id, "busca")
	}
	r.Count("a", "busca") // já está na conta: soma
	if len(r.pending) != 2 {
		t.Errorf("guardou %d, quer 2", len(r.pending))
	}
}

func TestRecorderGravaNoDesligamento(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeCounts{}
		r := NewRecorder(store)
		ctx, cancel := context.WithCancel(context.Background())
		done := make(chan struct{})
		go func() { defer close(done); r.Run(ctx) }()
		r.Count("ana", "busca")
		time.Sleep(flushEvery + time.Second)
		r.Count("ana", "busca")
		cancel()
		<-done
		if len(store.saved) != 2 {
			t.Errorf("gravou %d vezes, quer 2 (o minuto e o desligamento)", len(store.saved))
		}
	})
}

func TestMiddlewareSoContaPedidoDoAppQueDeuCerto(t *testing.T) {
	cases := map[string]struct {
		status int
		cred   authctx.Credential
		path   string
		want   int
	}{
		"deu certo":            {200, authctx.Credential{Kind: authctx.Session}, "/api/servers/s1/messages/search", 1},
		"recusado":             {403, authctx.Credential{Kind: authctx.Session}, "/api/servers/s1/messages/search", 0},
		"bot":                  {200, authctx.Credential{Kind: authctx.Bot}, "/api/servers/s1/messages/search", 0},
		"rota que não é sinal": {200, authctx.Credential{Kind: authctx.Session}, "/api/friends", 0},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			gin.SetMode(gin.TestMode)
			r := NewRecorder(&fakeCounts{})
			e := gin.New()
			e.Use(r.Middleware())
			h := func(c *gin.Context) {
				c.Set(authctx.UserIDKey, "ana")
				authctx.SetCredential(c, tc.cred)
				c.Status(tc.status)
			}
			e.GET("/api/servers/:id/messages/search", h)
			e.GET("/api/friends", h)
			e.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, tc.path, nil))
			if len(r.pending) != tc.want {
				t.Errorf("contou %d, quer %d", len(r.pending), tc.want)
			}
		})
	}
}

type fakeRouter struct{ got []string }

func (f *fakeRouter) HandleCallMessage(userID, evType string, _ json.RawMessage) {
	f.got = append(f.got, userID+" "+evType)
}

func (f *fakeRouter) IsParticipant(string, string) bool { return true }

func TestCallRouterContaEPassaTudoAdiante(t *testing.T) {
	next := &fakeRouter{}
	r := NewRecorder(&fakeCounts{})
	calls := r.CallRouter(next)
	calls.HandleCallMessage("ana", "call:soundboard", nil)
	calls.HandleCallMessage("ana", "call:speaking", nil)
	if !reflect.DeepEqual(next.got, []string{"ana call:soundboard", "ana call:speaking"}) || len(r.pending) != 1 {
		t.Errorf("adiante = %v, contados = %d", next.got, len(r.pending))
	}
}
