package apicredential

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

// refusingStore falha em tudo com o mesmo erro.
type refusingStore struct {
	*fakeStore
	err error
}

func (r refusingStore) Insert(context.Context, New, []byte) (Credential, error) {
	return Credential{}, r.err
}
func (r refusingStore) List(context.Context, string, authctx.Kind) ([]Credential, error) {
	return nil, r.err
}
func (r refusingStore) Delete(context.Context, string, string) (bool, error) { return false, r.err }

func askTokens(s *Service, userID, method, path, body string) (int, http.Header, map[string]any) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(s), func(c *gin.Context) { c.Set(authctx.UserIDKey, userID) })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, "/api/tokens"+path, strings.NewReader(body)))
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, w.Header(), out
}

func TestTokensPorHTTP(t *testing.T) {
	const good = `{"name":"casa","scopes":["perfil.ler"],"expires_in_days":30}`
	s, _, now := newTestService()
	status, header, body := askTokens(s, "ana", http.MethodPost, "", good)
	cred, _ := body["credential"].(map[string]any)
	if token, _ := body["token"].(string); status != 201 || !strings.HasPrefix(token, "sp_") || header.Get("Cache-Control") != "no-store" {
		t.Fatalf("criar = %d %v", status, body)
	}
	if want := now.AddDate(0, 0, 30).Format("2006-01-02"); !strings.HasPrefix(cred["expires_at"].(string), want) {
		t.Errorf("vence em %v; quer %s", cred["expires_at"], want)
	}
	if _, _, body := askTokens(s, "ana", http.MethodPost, "", `{"name":"x","scopes":["perfil.ler"]}`); body["credential"].(map[string]any)["expires_at"] != nil {
		t.Errorf("sem prazo = %v", body)
	}
	if status, _, body := askTokens(s, "ana", http.MethodGet, "", ""); status != 200 || body["tokens"] == nil || body["max"] != float64(MaxPersonal) || len(body["scopes"].([]any)) != len(Scopes) {
		t.Errorf("listar = %d %v", status, body)
	}
	for name, tc := range map[string]struct {
		err                      error
		user, method, path, body string
		status                   int
	}{
		"sem login":             {nil, "", http.MethodPost, "", good, 401},
		"listar sem login":      {nil, "", http.MethodGet, "", "", 401},
		"apagar sem login":      {nil, "", http.MethodDelete, "/1", "", 401},
		"não é JSON":            {nil, "ana", http.MethodPost, "", "x", 400},
		"validade enorme":       {nil, "ana", http.MethodPost, "", `{"name":"x","scopes":["perfil.ler"],"expires_in_days":366}`, 400},
		"validade negativa":     {nil, "ana", http.MethodPost, "", `{"name":"x","scopes":["perfil.ler"],"expires_in_days":-1}`, 400},
		"sem permissão nenhuma": {nil, "ana", http.MethodPost, "", `{"name":"x"}`, 400},
		"no limite":             {ErrTooMany, "ana", http.MethodPost, "", good, 409},
		"apagar o que não tem":  {nil, "ana", http.MethodDelete, "/1", "", 404},
		"banco fora":            {errors.New("banco"), "ana", http.MethodPost, "", good, 500},
		"listar, banco fora":    {errors.New("banco"), "ana", http.MethodGet, "", "", 500},
	} {
		service := NewService(refusingStore{&fakeStore{creds: map[string]Credential{}}, tc.err})
		if status, _, body := askTokens(service, tc.user, tc.method, tc.path, tc.body); status != tc.status || strings.Contains(strings.ToLower(asText(body)), "banco") {
			t.Errorf("%s = %d %v; quer %d", name, status, body, tc.status)
		}
	}
}

func asText(v any) string { raw, _ := json.Marshal(v); return string(raw) }
