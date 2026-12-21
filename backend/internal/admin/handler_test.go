package admin

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

const (
	euID     = "1111aaaa-1111-1111-1111-111111111111"
	anaID    = "22222222-2222-2222-2222-222222222222"
	serverID = "33333333-3333-3333-3333-333333333333"
)

type fakeServers struct{ err error }

func (f fakeServers) Search(_ context.Context, s search, page int) ([]ServerRow, bool, error) {
	return []ServerRow{{ID: serverID, Name: s.arg}}, false, f.err
}
func (f fakeServers) Detail(context.Context, string) (ServerDetail, error) {
	return ServerDetail{}, f.err
}

type fakeAudit struct{ got AuditFilter }

func (f *fakeAudit) List(_ context.Context, af AuditFilter) (AuditPage, error) {
	f.got = af
	return AuditPage{Entries: []AuditEntry{}}, nil
}
func (f *fakeAudit) Filters(context.Context) (AuditFilters, error) { return AuditFilters{}, nil }

type testServer struct {
	router *gin.Engine
	owners *fakeOwners
	rec    *fakeRecorder
	audit  *fakeAudit
}

func newTestServer(t *testing.T, accounts *fakeAccounts, servers fakeServers) *testServer {
	t.Helper()
	gin.SetMode(gin.TestMode)
	team := NewTeam([]string{euID})
	owners, rec, audit := &fakeOwners{changed: true}, &fakeRecorder{}, &fakeAudit{}
	live := fakeLive{}
	h := NewHandler(
		NewDashboard(&fakeCounts{}, live, "v1"),
		NewAccounts(accounts, live, team, func(c string, _ int) string { return c }),
		NewActions(accounts, ActionOwners{Emails: owners, Sessions: owners, Suspensions: owners, Founders: owners, Passwords: owners, TypingPhrases: owners}, rec, team),
		servers, audit,
	)
	r := gin.New()
	auth := func(c *gin.Context) {
		c.Set(authctx.UserIDKey, c.GetHeader("X-User"))
		c.Next()
	}
	Routes(r.Group("/api"), h, auth, team)
	return &testServer{router: r, owners: owners, rec: rec, audit: audit}
}

func (s *testServer) do(user, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("X-User", user)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	s.router.ServeHTTP(w, req)
	return w
}

func TestRotasDoPainelSo404ParaQuemNaoEDoTime(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	for _, path := range []string{"/api/admin/acesso", "/api/admin/visao-geral", "/api/admin/usuarios", "/api/admin/auditoria"} {
		if w := s.do(anaID, http.MethodGet, path, ""); w.Code != http.StatusNotFound {
			t.Errorf("%s para quem não é do time: %d, quer 404", path, w.Code)
		}
		if w := s.do(euID, http.MethodGet, path, ""); w.Code != http.StatusOK {
			t.Errorf("%s para o time: %d (%s)", path, w.Code, w.Body.String())
		}
	}
	if w := s.do(anaID, http.MethodPost, "/api/admin/usuarios/"+euID+"/suspender", ""); w.Code != http.StatusNotFound {
		t.Fatalf("ação por quem não é do time: %d", w.Code)
	}
	if len(s.owners.calls) != 0 {
		t.Fatal("ação rodou para quem não é do time")
	}
}

func TestVisaoGeralRespondeOsNumeros(t *testing.T) {
	w := newTestServer(t, &fakeAccounts{}, fakeServers{}).do(euID, http.MethodGet, "/api/admin/visao-geral", "")
	var o Overview
	if err := json.Unmarshal(w.Body.Bytes(), &o); err != nil || o.BackendVersion != "v1" || o.InCall.People != 3 {
		t.Fatalf("overview = %s, %v", w.Body.String(), err)
	}
}

func TestDetalheComIdInvalidoOuInexistenteE404(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{err: ErrNotFound}, fakeServers{err: ErrNotFound})
	for _, path := range []string{"/api/admin/usuarios/nao-e-uuid", "/api/admin/usuarios/" + anaID, "/api/admin/servidores/" + serverID, "/api/admin/servidores/x"} {
		if w := s.do(euID, http.MethodGet, path, ""); w.Code != http.StatusNotFound {
			t.Errorf("%s: %d, quer 404", path, w.Code)
		}
	}
}

func TestAcoesPelasRotas(t *testing.T) {
	routes := []struct{ method, path, call string }{
		{http.MethodPost, "confirmar-email", "email"},
		{http.MethodPost, "encerrar-sessoes", "sessoes"},
		{http.MethodPost, "resetar-senha", "senha"},
		{http.MethodPost, "limpar-digitando", "digitando"},
		{http.MethodPost, "suspender", "suspender"},
		{http.MethodPost, "reativar", "reativar"},
		{http.MethodPut, "fundador", "dar"},
		{http.MethodDelete, "fundador", "tirar"},
	}
	for _, r := range routes {
		s := newTestServer(t, &fakeAccounts{}, fakeServers{})
		w := s.do(euID, r.method, "/api/admin/usuarios/"+anaID+"/"+r.path, "")
		if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"changed":true`) {
			t.Errorf("%s %s: %d %s", r.method, r.path, w.Code, w.Body.String())
		}
		if len(s.owners.calls) != 1 || s.owners.calls[0] != r.call {
			t.Errorf("%s %s chamou %v", r.method, r.path, s.owners.calls)
		}
	}
}

func TestSuspenderComMotivoESemCorpo(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	if w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+anaID+"/suspender", `{"motivo":"spam"}`); w.Code != http.StatusOK {
		t.Fatalf("com motivo: %d", w.Code)
	}
	if s.rec.entries[0].Detail["motivo"] != "spam" {
		t.Fatalf("detalhe = %v", s.rec.entries[0].Detail)
	}
	if w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+anaID+"/suspender", `{"motivo":`); w.Code != http.StatusBadRequest {
		t.Fatalf("JSON quebrado: %d", w.Code)
	}
}

func TestTravaViraStatus403ComMensagem(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+euID+"/suspender", "")
	if w.Code != http.StatusForbidden || !strings.Contains(w.Body.String(), ErrSelf.Error()) {
		t.Fatalf("suspender a si mesmo: %d %s", w.Code, w.Body.String())
	}
	if w := newTestServer(t, &fakeAccounts{err: errBanco}, fakeServers{}).do(euID, http.MethodGet, "/api/admin/usuarios/"+anaID, ""); w.Code != http.StatusInternalServerError {
		t.Fatalf("erro do banco: %d", w.Code)
	}
}

func TestBuscaDeServidores(t *testing.T) {
	w := newTestServer(t, &fakeAccounts{}, fakeServers{}).do(euID, http.MethodGet, "/api/admin/servidores?q=sala&pagina=2", "")
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"name":"%sala%"`) {
		t.Fatalf("busca: %d %s", w.Code, w.Body.String())
	}
}

func TestFiltrosDaAuditoria(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	if w := s.do(euID, http.MethodGet, "/api/admin/auditoria?ator="+anaID+"&acao=usuario.suspender&antes=10", ""); w.Code != http.StatusOK {
		t.Fatalf("filtros válidos: %d", w.Code)
	}
	if s.audit.got != (AuditFilter{ActorID: anaID, Action: "usuario.suspender", Before: 10}) {
		t.Fatalf("filtro = %+v", s.audit.got)
	}
	for _, q := range []string{"ator=x", "antes=-1", "antes=abc", "acao=" + strings.Repeat("a", 65)} {
		if w := s.do(euID, http.MethodGet, "/api/admin/auditoria?"+q, ""); w.Code != http.StatusBadRequest {
			t.Errorf("%s: %d, quer 400", q, w.Code)
		}
	}
	if w := s.do(euID, http.MethodGet, "/api/admin/auditoria/filtros", ""); w.Code != http.StatusOK {
		t.Fatalf("filtros: %d", w.Code)
	}
}

// O id da URL em maiúsculas é a mesma conta: as travas e a marca de "alvo do
// time" não podem ser puladas trocando a caixa.
func TestIdEmMaiusculasNaoPulaAsTravas(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	upper := strings.ToUpper(euID[:8]) + euID[8:]
	w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+upper+"/suspender", "")
	if w.Code != http.StatusForbidden || len(s.owners.calls) != 0 {
		t.Fatalf("suspender a si mesmo com o id em outra caixa: %d, donos %v", w.Code, s.owners.calls)
	}
	alvo := "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA"
	if w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+alvo+"/suspender", ""); w.Code != http.StatusOK {
		t.Fatalf("suspender: %d", w.Code)
	}
	if got := s.rec.entries[0].TargetID; got != strings.ToLower(alvo) {
		t.Fatalf("alvo na auditoria = %q, quer em minúsculas", got)
	}
}

func TestSuspenderSemCorpo(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	if w := s.do(euID, http.MethodPost, "/api/admin/usuarios/"+anaID+"/suspender", ""); w.Code != http.StatusOK {
		t.Fatalf("sem corpo: %d %s", w.Code, w.Body.String())
	}
	if _, has := s.rec.entries[0].Detail["motivo"]; has {
		t.Fatalf("motivo inventado: %v", s.rec.entries[0].Detail)
	}
}

func TestFiltroDaAuditoriaPorPessoaEmOutraCaixa(t *testing.T) {
	s := newTestServer(t, &fakeAccounts{}, fakeServers{})
	s.do(euID, http.MethodGet, "/api/admin/auditoria?ator=AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA", "")
	if s.audit.got.ActorID != "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" {
		t.Fatalf("ator = %q", s.audit.got.ActorID)
	}
}
