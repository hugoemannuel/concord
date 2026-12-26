package usageobs

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type fakeReports struct {
	day  time.Time
	got  *Report
	user string
	err  error
}

func (f *fakeReports) SaveReport(_ context.Context, userID string, day time.Time, r Report) error {
	f.user, f.day, f.got = userID, day, &r
	return f.err
}

func post(store reportStore, userID, body string) (*httptest.ResponseRecorder, *Handler) {
	gin.SetMode(gin.TestMode)
	h := NewHandler(store)
	h.now = func() time.Time { return at("2026-12-26T03:10:00Z") } // 26/12, 0h10 em Brasília
	e := gin.New()
	Routes(e.Group("/api"), h, nil, func(c *gin.Context) { c.Set(authctx.UserIDKey, userID) })
	w := httptest.NewRecorder()
	e.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/obs/usage", strings.NewReader(body)))
	return w, h
}

func TestIngestGuardaSoAListaFechadaNoDiaEmQueFoiUsado(t *testing.T) {
	store := &fakeReports{}
	w, _ := post(store, "ana", `{"platform":"web","app_version":"0.8.0","minutes":4,"age_s":900,
		"uses":{"camera":2,"tema":5000,"overlay":0,"busca":3,"servidor do joão":1}}`)
	if w.Code != http.StatusNoContent {
		t.Fatalf("status = %d: %s", w.Code, w.Body)
	}
	// "busca" é contada pelo servidor: o app não pode somar de novo.
	if want := map[string]int{"camera": 2, "tema": maxTimes}; !reflect.DeepEqual(store.got.Uses, want) {
		t.Errorf("usos = %v, quer %v", store.got.Uses, want)
	}
	if !store.day.Equal(date("2026-12-25")) || store.user != "ana" {
		t.Errorf("dia = %v, pessoa = %q", store.day, store.user)
	}
}

func TestIngestEnvioVelhoEntraNoDiaMaisAntigoAceito(t *testing.T) {
	store := &fakeReports{}
	post(store, "ana", `{"platform":"windows","app_version":"0.8.0","minutes":4,"age_s":99999999}`)
	if !store.day.Equal(date("2026-12-24")) {
		t.Errorf("dia = %v, quer 24/12", store.day)
	}
}

func TestIngestRecusa(t *testing.T) {
	ok := `{"platform":"web","app_version":"0.8.0","minutes":1}`
	cases := map[string]struct {
		user, body string
		err        error
		want       int
	}{
		"sem conta":          {"", ok, nil, 401},
		"corpo inválido":     {"ana", `{`, nil, 400},
		"corpo grande":       {"ana", `{"platform":"` + strings.Repeat("x", maxBodyBytes) + `"}`, nil, 400},
		"plataforma de fora": {"ana", `{"platform":"geladeira","app_version":"0.8.0"}`, nil, 400},
		"versão com texto":   {"ana", `{"platform":"web","app_version":"oi mãe"}`, nil, 400},
		"minutos demais":     {"ana", `{"platform":"web","app_version":"0.8.0","minutes":1441}`, nil, 400},
		"idade negativa":     {"ana", `{"platform":"web","app_version":"0.8.0","age_s":-1}`, nil, 400},
		"banco fora":         {"ana", ok, errors.New("x"), 500},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			if w, _ := post(&fakeReports{err: tc.err}, tc.user, tc.body); w.Code != tc.want {
				t.Errorf("status = %d, quer %d", w.Code, tc.want)
			}
		})
	}
}

func TestIngestLimitaPorPessoa(t *testing.T) {
	_, h := post(&fakeReports{}, "ana", `{}`)
	for range perWindow - 1 {
		h.limiter.Allow("ana")
	}
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodPost, "/", strings.NewReader(`{}`))
	c.Set(authctx.UserIDKey, "ana")
	h.Ingest(c)
	if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Errorf("status = %d, Retry-After = %q", w.Code, w.Header().Get("Retry-After"))
	}
}
