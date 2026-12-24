package oauth

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// fakeStore: só o que os handlers precisam; o resto é testado no Postgres.
type fakeStore struct {
	store
	err     error
	deleted bool
}

func (f *fakeStore) DeleteGrant(context.Context, string, string) (bool, error) {
	return f.deleted, f.err
}
func (f *fakeStore) SaveCode(context.Context, []byte, Code) error { return f.err }
func (f *fakeStore) RedeemCode(context.Context, []byte, func(Code) error, Refresh) (Issued, error) {
	return Issued{}, f.err
}
func (f *fakeStore) FindGrantByToken(context.Context, []byte) (Issued, error) {
	return Issued{}, f.err
}
func (f *fakeStore) Connections(context.Context, string) ([]connectionRow, error) {
	return nil, f.err
}

type forgetful struct{ credentials }

func (forgetful) Forget(string) {}

func handlerRouter(st *fakeStore, userID string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	fetch := &fakeFetch{bodies: map[string]string{claudeID: document(claudeID, "Claude", "https://claude.ai/cb")}}
	h := NewHandler(NewService(Config{Issuer: "https://app.ex.com", AppURL: "https://app.ex.com"}, st, forgetful{}, fetch))
	r := gin.New()
	PublicRoutes(r, h)
	PersonRoutes(r.Group("/api"), h, func(c *gin.Context) { c.Set(authctx.UserIDKey, userID) })
	return r
}

func send(r *gin.Engine, method, path, contentType, body string) (int, map[string]any) {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

const formType = "application/x-www-form-urlencoded"

func TestTrocaSoLeOCorpo(t *testing.T) {
	good := "grant_type=authorization_code&client_id=x&code=y"
	for name, tc := range map[string]struct {
		path, kind, body string
		err              error
		status           int
		code             string
	}{
		"na URL":         {"/oauth/token?" + good, formType, "", nil, 400, "invalid_request"},
		"JSON":           {"/oauth/token", "application/json", "{}", nil, 400, "invalid_request"},
		"campo repetido": {"/oauth/token", formType, good + "&code=z", nil, 400, "invalid_request"},
		"ilegível":       {"/oauth/token", formType, "a=%zz", nil, 400, "invalid_request"},
		"gigante":        {"/oauth/token", formType, "code=" + strings.Repeat("a", maxBody+1), nil, 400, "invalid_request"},
		"não vale":       {"/oauth/token", formType, good, ErrInvalidGrant, 400, "invalid_grant"},
		// Falha nossa não pode parecer autorização perdida.
		"banco fora":           {"/oauth/token", formType, good, errors.New("banco"), 503, "temporarily_unavailable"},
		"revogar, banco fora":  {"/oauth/revoke", formType, "token=a", errors.New("banco"), 503, "temporarily_unavailable"},
		"revogar na URL":       {"/oauth/revoke?token=a", "text/plain", "", nil, 400, "invalid_request"},
		"revogar desconhecido": {"/oauth/revoke", formType, "token=a", ErrNotFound, 200, ""},
		"registro sem JSON":    {"/oauth/register", "application/json", "x", nil, 400, "invalid_client_metadata"},
	} {
		status, body := send(handlerRouter(&fakeStore{err: tc.err}, "ana"), http.MethodPost, tc.path, tc.kind, tc.body)
		if got, _ := body["error"].(string); status != tc.status || got != tc.code {
			t.Errorf("%s = %d %v", name, status, body)
		}
	}
}

func TestDecidir(t *testing.T) {
	ask := func(extra string) string {
		raw, _ := json.Marshal(goodRequest())
		return strings.TrimSuffix(string(raw), "}") + extra + "}"
	}
	for name, tc := range map[string]struct {
		user, body string
		err        error
		status     int
		want       string
	}{
		"sim":        {"ana", ask(`,"approve":true,"granted":["perfil.ler"]`), nil, 200, "code=oc_"},
		"não":        {"ana", ask(`,"approve":false`), nil, 200, "error=access_denied"},
		"sem marcar": {"ana", ask(`,"approve":true`), nil, 400, ""},
		"sem JSON":   {"ana", "x", nil, 400, ""},
		"sem login":  {"", ask(""), nil, 401, ""},
		"banco fora": {"ana", ask(`,"approve":true,"granted":["perfil.ler"]`), errors.New("banco"), 500, ""},
	} {
		status, body := send(handlerRouter(&fakeStore{err: tc.err}, tc.user), http.MethodPost, "/api/oauth/authorization/decision", "application/json", tc.body)
		if to, _ := body["redirect_to"].(string); status != tc.status || !strings.Contains(to, tc.want) {
			t.Errorf("%s = %d %v", name, status, body)
		}
	}
	if status, body := send(handlerRouter(&fakeStore{}, "ana"), http.MethodPost, "/api/oauth/authorization", "application/json", ask("")); status != 200 || body["redirect"] == nil {
		t.Errorf("mostrar = %d %v", status, body)
	}
	if status, _ := send(handlerRouter(&fakeStore{}, "ana"), http.MethodPost, "/api/oauth/authorization", "application/json", "x"); status != 400 {
		t.Errorf("mostrar sem JSON = %d", status)
	}
}

func TestLigacoesPorHTTP(t *testing.T) {
	for name, tc := range map[string]struct {
		store        fakeStore
		user, method string
		path         string
		status       int
	}{
		"desligar":             {fakeStore{deleted: true}, "ana", http.MethodDelete, "/1", 204},
		"de outra pessoa":      {fakeStore{}, "ana", http.MethodDelete, "/1", 404},
		"desligar, banco fora": {fakeStore{err: errors.New("banco")}, "ana", http.MethodDelete, "/1", 500},
		"desligar sem login":   {fakeStore{}, "", http.MethodDelete, "/1", 401},
		"listar":               {fakeStore{}, "ana", http.MethodGet, "", 200},
		"listar, banco fora":   {fakeStore{err: errors.New("banco")}, "ana", http.MethodGet, "", 500},
		"listar sem login":     {fakeStore{}, "", http.MethodGet, "", 401},
	} {
		if status, body := send(handlerRouter(&tc.store, tc.user), tc.method, "/api/oauth/connections"+tc.path, "", ""); status != tc.status {
			t.Errorf("%s = %d %v", name, status, body)
		}
	}
}
