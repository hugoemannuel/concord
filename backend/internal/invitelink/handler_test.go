package invitelink

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

const (
	serverID = "0b6d1c9e-6c1a-4f53-9f7d-1a2b3c4d5e6f"
	linkID   = "7f0d2f5a-0d43-4b2c-9a57-3a1f5b6c7d8e"
)

type fakeDesk struct {
	err   error
	calls []string
	name  Name
}

func (f *fakeDesk) call(parts ...any) { f.calls = append(f.calls, fmt.Sprint(parts...)) }

func (f *fakeDesk) Name(context.Context, string) (Name, error) { f.call("name"); return f.name, f.err }
func (f *fakeDesk) CheckName(_ context.Context, _, raw string) (Check, error) {
	f.call("check:", raw)
	return Check{Name: raw, Available: true}, f.err
}
func (f *fakeDesk) SetName(_ context.Context, _, actor, raw string) (Name, error) {
	f.call("set:", actor, ":", raw)
	return f.name, f.err
}
func (f *fakeDesk) ClearName(_ context.Context, _, actor string) (Name, error) {
	f.call("clear:", actor)
	return Name{}, f.err
}
func (f *fakeDesk) CreateLink(_ context.Context, _, actor string, o Options) (*Link, error) {
	f.call("create:", actor, ":", o.ExpiresIn, "/", o.MaxUses)
	return &Link{Code: "ABCDEFGH23"}, f.err
}
func (f *fakeDesk) ActiveLinks(_ context.Context, _, creator string) ([]Link, error) {
	f.call("list:", creator)
	return []Link{}, f.err
}
func (f *fakeDesk) DeleteLink(_ context.Context, _, link, actor, creator string) error {
	f.call("delete:", link == linkID, ":", actor, ":", creator)
	return f.err
}

// bits: as permissões da ana; err troca a resposta (não membro, banco fora).
type bits struct {
	perms int64
	err   error
}

func (b bits) Require(_ context.Context, _, _ string, want int64) error {
	if b.err != nil {
		return b.err
	}
	if !permission.Has(b.perms, want) {
		return permission.ErrMissingPermission
	}
	return nil
}

func pede(desk *fakeDesk, perms bits, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "ana") }
	Routes(router.Group("/api"), NewHandler(desk, perms), auth)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(method, "/api/servers/"+path, strings.NewReader(body)))
	return rec
}

const (
	convida  = permission.CreateInvite
	gerencia = permission.ManageServer
)

func TestQuemPodeOQue(t *testing.T) {
	casos := []struct {
		nome, method, path, body string
		perms                    int64
		status                   int
		call                     string
	}{
		{"ver o nome: convida", "GET", "/invite-name", "", convida, 200, "name"},
		{"ver o nome: gerencia", "GET", "/invite-name", "", gerencia, 200, "name"},
		{"ver o nome: nenhum", "GET", "/invite-name", "", 0, 403, ""},
		{"conferir: gerencia", "GET", "/invite-name/check?name=turma-da-bia", "", gerencia, 200, "check:turma-da-bia"},
		{"conferir: só convida", "GET", "/invite-name/check?name=x", "", convida, 403, ""},
		{"trocar: gerencia", "PUT", "/invite-name", `{"name":"turma"}`, gerencia, 200, "set:ana:turma"},
		{"trocar: só convida", "PUT", "/invite-name", `{"name":"turma"}`, convida, 403, ""},
		{"trocar: corpo ruim", "PUT", "/invite-name", `{`, gerencia, 400, ""},
		{"tirar: gerencia", "DELETE", "/invite-name", "", gerencia, 200, "clear:ana"},
		{"tirar: só convida", "DELETE", "/invite-name", "", convida, 403, ""},
		{"criar: convida", "POST", "/invite-links", `{"expires_in":1800,"max_uses":5}`, convida, 201, "create:ana:1800/5"},
		{"criar: gerencia sem convidar", "POST", "/invite-links", `{}`, gerencia, 403, ""},
		{"criar: corpo ruim", "POST", "/invite-links", `{"max_uses":"x"}`, convida, 400, ""},
		{"listar: gerencia vê todos", "GET", "/invite-links", "", gerencia, 200, "list:"},
		{"listar: gerencia pede os seus", "GET", "/invite-links?mine=1", "", gerencia, 200, "list:ana"},
		{"listar: convida vê os seus", "GET", "/invite-links", "", convida, 200, "list:ana"},
		{"listar: nenhum", "GET", "/invite-links", "", 0, 403, ""},
		{"revogar: gerencia, qualquer um", "DELETE", "/invite-links/" + linkID, "", gerencia, 204, "delete:true:ana:"},
		{"revogar: quem perdeu o convidar, os seus", "DELETE", "/invite-links/" + linkID, "", 0, 204, "delete:true:ana:ana"},
		{"revogar: id ruim", "DELETE", "/invite-links/x", "", gerencia, 404, ""},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			desk := &fakeDesk{}
			rec := pede(desk, bits{perms: c.perms}, c.method, serverID+c.path, c.body)
			if rec.Code != c.status || strings.Join(desk.calls, ",") != c.call {
				t.Errorf("%d %s, chamadas %v; quer %d e %q", rec.Code, rec.Body, desk.calls, c.status, c.call)
			}
		})
	}
}

func TestQuemNaoEDoServidor(t *testing.T) {
	rotas := [][2]string{
		{"GET", "/invite-name"}, {"GET", "/invite-name/check"}, {"PUT", "/invite-name"}, {"DELETE", "/invite-name"},
		{"GET", "/invite-links"}, {"POST", "/invite-links"}, {"DELETE", "/invite-links/" + linkID},
	}
	for _, r := range rotas {
		desk := &fakeDesk{}
		if rec := pede(desk, bits{err: permission.ErrNotMember}, r[0], serverID+r[1], "{}"); rec.Code != http.StatusForbidden || len(desk.calls) > 0 {
			t.Errorf("%s %s de fora = %d, chamadas %v", r[0], r[1], rec.Code, desk.calls)
		}
		if rec := pede(desk, bits{perms: gerencia | convida}, r[0], "nao-e-uuid"+r[1], "{}"); rec.Code != http.StatusForbidden {
			t.Errorf("%s %s com id ruim = %d", r[0], r[1], rec.Code)
		}
		if rec := pede(desk, bits{err: errors.New("banco fora")}, r[0], serverID+r[1], "{}"); rec.Code != http.StatusInternalServerError {
			t.Errorf("%s %s com o banco fora = %d", r[0], r[1], rec.Code)
		}
	}
}

func TestRecusasTemCodigo(t *testing.T) {
	retry := time.Date(2026, 12, 22, 3, 0, 0, 0, time.UTC)
	casos := []struct {
		err    error
		status int
		quer   string
	}{
		{ErrInvalidName, 400, `"code":"invite_name_invalid"`},
		{ErrReservedName, 400, `"code":"invite_name_reserved"`},
		{ErrNameTaken, 409, `"code":"invite_name_taken"`},
		{ErrTooManyChanges, 429, `"retry_at":"2026-12-22T03:00:00Z"`},
		{errors.New("banco fora"), 500, `"internal error"`},
	}
	for _, c := range casos {
		rec := pede(&fakeDesk{err: c.err, name: Name{RetryAt: &retry}}, bits{perms: gerencia}, "PUT", serverID+"/invite-name", `{"name":"x"}`)
		if rec.Code != c.status || !strings.Contains(rec.Body.String(), c.quer) {
			t.Errorf("%v: %d %s", c.err, rec.Code, rec.Body)
		}
	}
	for err, status := range map[error]int{ErrTooManyLinks: 409, ErrInvalidOptions: 400} {
		if rec := pede(&fakeDesk{err: err}, bits{perms: convida}, "POST", serverID+"/invite-links", `{}`); rec.Code != status {
			t.Errorf("%v: %d", err, rec.Code)
		}
	}
	if rec := pede(&fakeDesk{err: fmt.Errorf("x: %w", ErrLinkNotFound)}, bits{}, "DELETE", serverID+"/invite-links/"+linkID, ""); rec.Code != 404 {
		t.Errorf("convite de outra pessoa: %d", rec.Code)
	}
}
