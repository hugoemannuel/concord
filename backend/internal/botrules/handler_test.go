package botrules

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// As rotas com o motor de verdade e o banco de mentira.

type memoryRules struct {
	*env
	saved   []Rule
	foreign []string
	err     error
}

func (m *memoryRules) List(context.Context, string) ([]Rule, error) { return m.saved, m.err }
func (m *memoryRules) ForeignIDs(context.Context, string, []string) ([]string, error) {
	return m.foreign, m.fail["foreign"]
}
func (m *memoryRules) Replace(_ context.Context, botID string, rules []Rule, next func(t Trigger) *time.Time) error {
	if err := m.fail["replace"]; err != nil {
		return err
	}
	for _, r := range rules {
		next(r.Trigger)
	}
	m.saved, m.rules[botID] = rules, rules
	return nil
}

type fakeOwners struct{ suspended bool }

func (o *fakeOwners) Owned(_ context.Context, userID, botID string) (botapp.Bot, error) {
	if userID != "bia" {
		return botapp.Bot{}, botapp.ErrNotFound
	}
	b := botapp.Bot{Suspended: o.suspended}
	b.ID = botID
	return b, nil
}

type api struct {
	*memoryRules
	owners   *fakeOwners
	router   *gin.Engine
	commands []botcommand.Command
}

func newAPI(t *testing.T) *api {
	t.Helper()
	gin.SetMode(gin.TestMode)
	a := &api{memoryRules: &memoryRules{env: newEnv(t)}, owners: &fakeOwners{}, router: gin.New()}
	service := NewService(a.memoryRules, a.engine, func(_ context.Context, _ string, commands []botcommand.Command) error {
		a.commands = commands
		return a.fail["commands"]
	})
	Routes(a.router.Group("/api"), NewHandler(service, a.owners), func(c *gin.Context) { c.Set(authctx.UserIDKey, c.GetHeader("X-User")) })
	return a
}

// call devolve o status e o corpo.
func (a *api) call(who, method, path, body string) (int, string) {
	req := httptest.NewRequest(method, "/api/bots/"+theBot+"/rules"+path, strings.NewReader(body))
	req.Header.Set("X-User", who)
	w := httptest.NewRecorder()
	a.router.ServeHTTP(w, req)
	return w.Code, w.Body.String()
}

func (a *api) expect(who, method, path, body string, status int, contains string) {
	a.t.Helper()
	if got, text := a.call(who, method, path, body); got != status || !strings.Contains(text, contains) {
		a.t.Errorf("%s %s %s = %d %s; quero %d com %q", who, method, path, got, text, status, contains)
	}
}

func TestRotasDasRegras(t *testing.T) {
	a := newAPI(t)
	list := `[` + ruleJSON(command, reply) + `,{"id":"` + aRole + `","trigger":` + join + `,"actions":[` + greet + `]}]`
	for _, r := range [][2]string{{"GET", ""}, {"PUT", ""}, {"POST", "/validate"}, {"POST", "/test"}} {
		a.expect("ana", r[0], r[1], `{}`, http.StatusNotFound, "bot_not_found")
	}
	a.expect("bia", "PUT", "", `[{}]`, http.StatusBadRequest, `"path":"rules[0].trigger"`)
	a.expect("bia", "PUT", "", `{"rules":`+list+`}`, http.StatusOK, `"rules":[`)
	if len(a.commands) != 1 || !a.engine.Wants(theBot) || !isID(a.saved[0].ID) || a.saved[1].ID != aRole {
		t.Errorf("depois de salvar: %+v, %+v", a.commands, a.saved)
	}
	a.expect("bia", "GET", "", "", http.StatusOK, aRole)
	// O id de uma regra de outro bot não passa.
	a.foreign = []string{aRole}
	a.expect("bia", "PUT", "", list, http.StatusOK, "")
	if slices.ContainsFunc(a.saved, func(r Rule) bool { return r.ID == aRole }) {
		t.Error("tomou o id da regra de outro bot")
	}
	a.expect("bia", "POST", "/validate", list, http.StatusOK, `"valid":true`)
	big := `[` + strings.Repeat(" ", maxBody) + `]`
	a.expect("bia", "PUT", "", big, http.StatusRequestEntityTooLarge, "too_large")
	a.expect("bia", "POST", "/validate", big, http.StatusRequestEntityTooLarge, "too_large")
	w := httptest.NewRecorder()
	a.router.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/bots/rules/schema", nil))
	if w.Code != http.StatusOK || w.Body.String() != string(Schema) {
		t.Errorf("esquema sem login = %d", w.Code)
	}
}

func TestSalvarQuandoOBancoFalha(t *testing.T) {
	list := `[` + ruleJSON(join, greet) + `]`
	for what, tt := range map[string]struct {
		err    error
		status int
	}{
		"foreign":  {errors.New("banco fora"), http.StatusInternalServerError},
		"replace":  {ErrBotGone, http.StatusNotFound},
		"commands": {errors.New("banco fora"), http.StatusInternalServerError},
	} {
		a := newAPI(t)
		a.fail[what] = tt.err
		a.expect("bia", "PUT", "", list, tt.status, "code")
	}
	a := newAPI(t)
	a.err = errors.New("senha do banco")
	if status, body := a.call("bia", "GET", "", ""); status != http.StatusInternalServerError || strings.Contains(body, "senha") {
		t.Errorf("GET = %d %s", status, body)
	}
}

func TestRotaDeTeste(t *testing.T) {
	a := newAPI(t)
	body := func(server string) string {
		raw, _ := json.Marshal(map[string]any{"rule": json.RawMessage(ruleJSON(join, say(general, "oi"))), "server_id": server})
		return string(raw)
	}
	a.expect("bia", "POST", "/test", body(sala), http.StatusOK, `"status":"ok"`)
	a.expect("bia", "POST", "/test", body(gone), http.StatusForbidden, "not_in_server")
	a.expect("bia", "POST", "/test", `x`, http.StatusBadRequest, "invalid_body")
	a.expect("bia", "POST", "/test", `{"rule":{}}`, http.StatusBadRequest, "invalid_rules")
	a.did()
	a.owners.suspended = true
	a.expect("bia", "POST", "/test", body(sala), http.StatusForbidden, "bot_suspended")
	if done := a.did(); done != "" {
		t.Errorf("o bot suspenso fez: %s", done)
	}
}
