package boasvindas

import (
	"context"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

const serverID = "0b6d1c9e-6c1a-4f53-9f7d-1a2b3c4d5e6f"

// fakeGuide responde sempre o mesmo e anota o que chegou.
type fakeGuide struct {
	err   error
	calls []string
}

func (f *fakeGuide) AdminConfig(context.Context, string) (AdminView, error) {
	f.calls = append(f.calls, "config")
	return AdminView{Config: emptyConfig()}, f.err
}
func (f *fakeGuide) Save(_ context.Context, _, actor string, in Input) (AdminView, error) {
	f.calls = append(f.calls, "save:"+actor+":"+in.Message)
	return AdminView{}, f.err
}
func (f *fakeGuide) View(_ context.Context, _, user string) (View, error) {
	f.calls = append(f.calls, "view:"+user)
	return emptyView(), f.err
}
func (f *fakeGuide) Accept(_ context.Context, _, user string, version int) (View, error) {
	if version == 7 {
		f.calls = append(f.calls, "accept:"+user)
	}
	return emptyView(), f.err
}
func (f *fakeGuide) Answer(_ context.Context, _, user string, a Answers, done bool) (View, error) {
	if done && len(a["q"]) == 1 {
		f.calls = append(f.calls, "answer:"+user)
	}
	return emptyView(), f.err
}

type fakeChecker struct{ err error }

func (f fakeChecker) Require(_ context.Context, _, _ string, want int64) error {
	if want != permission.ManageServer {
		return errors.New("devia pedir Gerenciar servidor")
	}
	return f.err
}

func do(guide Guide, perms error, user, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(guide, fakeChecker{perms}), func(c *gin.Context) { c.Set("userID", user) })
	req := httptest.NewRequest(method, "/api/servers/"+path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	return rec
}

func TestRotas(t *testing.T) {
	base := serverID + "/boas-vindas"
	cases := []struct {
		name, user, method, path, body string
		perms                          error
		status                         int
		call                           string
	}{
		{"ver", "ana", "GET", base, "", nil, 200, "view:ana"},
		{"aceitar", "ana", "POST", base + "/regras", `{"version":7}`, nil, 200, "accept:ana"},
		{"responder", "ana", "PUT", base + "/respostas", `{"answers":{"q":["a"]},"done":true}`, nil, 200, "answer:ana"},
		{"ler a configuração", "ana", "GET", base + "/config", "", nil, 200, "config"},
		{"salvar", "ana", "PUT", base + "/config", `{"message":"oi"}`, nil, 200, "save:ana:oi"},
		{"configurar sem Gerenciar servidor", "ana", "PUT", base + "/config", `{}`, permission.ErrMissingPermission, 403, ""},
		{"ler a configuração sem Gerenciar servidor", "ana", "GET", base + "/config", "", permission.ErrMissingPermission, 403, ""},
		{"id inválido", "ana", "GET", "x/boas-vindas", "", nil, 403, ""},
		{"JSON inválido", "ana", "POST", base + "/regras", `{`, nil, 400, ""},
		{"respostas inválidas", "ana", "PUT", base + "/respostas", `[]`, nil, 400, ""},
		{"configuração grande demais", "ana", "PUT", base + "/config", `{"message":"` + strings.Repeat("a", maxConfigBody) + `"}`, nil, 400, ""},
		{"sem usuário", "", "GET", base, "", nil, 401, ""},
		{"sem usuário, aceitar", "", "POST", base + "/regras", `{}`, nil, 401, ""},
		{"sem usuário, responder", "", "PUT", base + "/respostas", `{}`, nil, 401, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			guide := &fakeGuide{}
			rec := do(guide, tc.perms, tc.user, tc.method, tc.path, tc.body)
			if rec.Code != tc.status || strings.Join(guide.calls, ",") != tc.call {
				t.Errorf("status %d chamadas %v body %s; quer %d %q", rec.Code, guide.calls, rec.Body, tc.status, tc.call)
			}
		})
	}
}

func TestRespostaDeCadaRecusa(t *testing.T) {
	cases := map[error]string{
		ErrRolePower: `"welcome_role_power"`, ErrRulesChanged: `"rules_changed"`, ErrAnswerRequired: `"welcome_answer_required"`,
		permission.ErrRulesPending: `"rules_pending"`, ErrNotMember: `"not_member"`, errors.New("segredo do banco"): `"internal error"`,
	}
	for err, want := range cases {
		rec := do(&fakeGuide{err: err}, nil, "ana", "GET", serverID+"/boas-vindas", "")
		if rec.Code < 400 || !strings.Contains(rec.Body.String(), want) || strings.Contains(rec.Body.String(), "segredo") {
			t.Errorf("%v: status %d body %s; quer %s", err, rec.Code, rec.Body, want)
		}
	}
}
