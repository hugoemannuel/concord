package oficial

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

func do(t *testing.T, w *world, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	router := gin.New()
	Routes(router.Group("/"), NewHandler(NewService(w, w, w)), func(c *gin.Context) { c.Set("userID", "u") })
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func TestRespostas(t *testing.T) {
	inside := func(fail map[string]error) *world { return &world{id: "s", member: true, fail: fail} }
	for name, c := range map[string]struct {
		world        *world
		method, path string
		body         string
		status       int
		want         string
	}{
		"servidor próprio": {&world{}, "GET", "", "", http.StatusOK, `{"server":null}`},
		"dentro":           {inside(nil), "GET", "", "", http.StatusOK, `"intro_pending":true`},
		"voltar sem haver": {&world{}, "POST", "/join", "", http.StatusNotFound, "no_official_server"},
		"sem escolha":      {inside(nil), "POST", "/intro", `{}`, http.StatusBadRequest, "stay is required"},
		"ficar de fora":    {&world{id: "s"}, "POST", "/intro", `{"stay":true}`, http.StatusForbidden, "not_member"},
		"dono não sai":     {inside(map[string]error{"sair": server.ErrOwnerCannotLeave}), "POST", "/intro", `{"stay":false}`, http.StatusBadRequest, "owner_cannot_leave"},
		"erro sem detalhe": {inside(map[string]error{"ver": errors.New("segredo do banco")}), "GET", "", "", http.StatusInternalServerError, "internal error"},
	} {
		rec := do(t, c.world, c.method, "/official-server"+c.path, c.body)
		if rec.Code != c.status || !strings.Contains(rec.Body.String(), c.want) || strings.Contains(rec.Body.String(), "segredo") {
			t.Errorf("%s: %d %s; quer %d com %q", name, rec.Code, rec.Body, c.status, c.want)
		}
	}
}
