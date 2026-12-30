package joinrequest

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

const srvID = "6f1c1b7e-8a5e-4a51-9f2a-111111111111"

type fakePerms struct {
	require error
	perms   int64
}

func (f fakePerms) Require(_ context.Context, _, _ string, want int64) error {
	if f.require != nil {
		return f.require
	}
	if f.perms != 0 && !permission.Has(f.perms, want) {
		return permission.ErrMissingPermission
	}
	return nil
}

// do faz a chamada como "ana", com o servidor srvID listado no rank.
func do(t *testing.T, f fixture, perms fakePerms, method, path string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(f.svc, perms), func(c *gin.Context) { c.Set("userID", "ana") })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, "/api"+path, strings.NewReader("")))
	return w
}

func wantCode(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if w.Code != status {
		t.Fatalf("status = %d, quer %d (body %s)", w.Code, status, w.Body.String())
	}
	if code == "" {
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	json.Unmarshal(w.Body.Bytes(), &body)
	if body.Code != code {
		t.Fatalf("code = %q, quer %q (body %s)", body.Code, code, w.Body.String())
	}
}

const mine = "/servers/" + srvID + "/join-request"
const list = "/servers/" + srvID + "/join-requests"

func TestHandlerPedirEVerEstado(t *testing.T) {
	f := setup()
	w := do(t, f, fakePerms{}, http.MethodPost, mine)
	wantCode(t, w, http.StatusCreated, "")
	if !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("body = %s", w.Body.String())
	}
	w = do(t, f, fakePerms{}, http.MethodGet, mine)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"state":"pending"`) {
		t.Fatalf("GET = %d %s", w.Code, w.Body.String())
	}
	wantCode(t, do(t, f, fakePerms{}, http.MethodDelete, mine), http.StatusNoContent, "")
	wantCode(t, do(t, f, fakePerms{}, http.MethodDelete, mine), http.StatusNotFound, "")
}

func TestHandlerRecusasDoPedido(t *testing.T) {
	cases := []struct {
		name   string
		arrume func(f fixture)
		status int
		code   string
	}{
		{"membro", func(f fixture) { f.servers.members["ana"] = true }, http.StatusConflict, "already_member"},
		{"banido", func(f fixture) { f.servers.banned["ana"] = true }, http.StatusForbidden, "banned"},
		{"recusado há pouco", func(f fixture) { f.store.declinedAt[srvID+"ana"] = now0 }, http.StatusTooManyRequests, "cooldown"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			f := setup()
			c.arrume(f)
			wantCode(t, do(t, f, fakePerms{}, http.MethodPost, mine), c.status, c.code)
		})
	}
}

// Não há limite de pedidos por pessoa: dá para pedir em quantos servidores quiser.
func TestHandlerPedeEmQuantosServidoresQuiser(t *testing.T) {
	f := setup()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(f.svc, fakePerms{}), func(c *gin.Context) { c.Set("userID", "ana") })
	for i := range 50 {
		id := fmt.Sprintf("6f1c1b7e-8a5e-4a51-9f2a-%012d", i)
		f.listing.listed[id] = true
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/api/servers/"+id+"/join-request", nil))
		if w.Code != http.StatusCreated {
			t.Fatalf("pedido %d: status = %d (body %s)", i+1, w.Code, w.Body.String())
		}
	}
}

// Review Focus 5: servidor fora do rank (ou que nem existe) não diz se existe.
func TestHandlerServidorForaDoRank(t *testing.T) {
	f := setup()
	other := "/servers/6f1c1b7e-8a5e-4a51-9f2a-222222222222/join-request"
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, other), http.StatusForbidden, "not_listed")
}

func TestHandlerCooldownTemRetryAt(t *testing.T) {
	f := setup()
	f.store.declinedAt[srvID+"ana"] = now0
	w := do(t, f, fakePerms{}, http.MethodPost, mine)
	var body struct {
		RetryAt time.Time `json:"retry_at"`
	}
	json.Unmarshal(w.Body.Bytes(), &body)
	if !body.RetryAt.Equal(now0.Add(DeclineCooldown)) {
		t.Fatalf("retry_at = %v (body %s)", body.RetryAt, w.Body.String())
	}
}

func TestHandlerIDInvalido(t *testing.T) {
	f := setup()
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, "/servers/xx/join-request"), http.StatusBadRequest, "")
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, list+"/xx/approve"), http.StatusBadRequest, "")
}

func TestHandlerAdministracaoSemPermissao(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, srvID, "bia")
	reqPath := list + "/6f1c1b7e-8a5e-4a51-9f2a-333333333333"
	for _, tc := range []struct {
		name  string
		perms fakePerms
	}{
		{"sem permissão", fakePerms{require: permission.ErrMissingPermission}},
		{"só gerenciar servidor", fakePerms{perms: permission.ManageServer}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			for _, c := range []struct{ method, path string }{
				{http.MethodGet, list},
				{http.MethodPost, reqPath + "/approve"},
				{http.MethodPost, reqPath + "/decline"},
			} {
				wantCode(t, do(t, f, tc.perms, c.method, c.path), http.StatusForbidden, "missing_permission")
			}
		})
	}
	if len(f.servers.admitted) != 0 {
		t.Fatalf("admitiu sem permissão: %v", f.servers.admitted)
	}
}

func TestHandlerListarAprovarRecusar(t *testing.T) {
	f := setup()
	f.store.next = 0
	f.svc.Request(ctx, srvID, "bia")
	f.svc.Request(ctx, srvID, "caio")
	// Os ids do fake não são UUID: troca pelos de verdade.
	ids := map[string]string{"bia": "6f1c1b7e-8a5e-4a51-9f2a-aaaaaaaaaaaa", "caio": "6f1c1b7e-8a5e-4a51-9f2a-bbbbbbbbbbbb"}
	renamed := map[string]*Request{}
	for _, r := range f.store.reqs {
		r.ID = ids[r.UserID]
		renamed[r.ID] = r
	}
	f.store.reqs = renamed

	w := do(t, f, fakePerms{}, http.MethodGet, list)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"user_id":"bia"`) {
		t.Fatalf("lista = %d %s", w.Code, w.Body.String())
	}
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, list+"/"+ids["bia"]+"/approve"), http.StatusNoContent, "")
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, list+"/"+ids["bia"]+"/approve"), http.StatusConflict, "not_pending")
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, list+"/"+ids["caio"]+"/decline"), http.StatusNoContent, "")
	wantCode(t, do(t, f, fakePerms{}, http.MethodPost, list+"/6f1c1b7e-8a5e-4a51-9f2a-cccccccccccc/decline"), http.StatusNotFound, "")
	if len(f.servers.admitted) != 1 || f.servers.admitted[0] != "bia" {
		t.Fatalf("admitidos = %v", f.servers.admitted)
	}
}

func TestHandlerListaVaziaNaoENull(t *testing.T) {
	w := do(t, setup(), fakePerms{}, http.MethodGet, list)
	if w.Body.String() != "[]" {
		t.Fatalf("body = %s, quer []", w.Body.String())
	}
}
