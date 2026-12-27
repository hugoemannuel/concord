package serverranking

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

const testServer = "6f1c1b7e-8a5e-4a51-9f2a-111111111111"

type fakePerms struct {
	member  bool
	require error
}

func (f fakePerms) IsMember(context.Context, string, string) (bool, error) { return f.member, nil }
func (f fakePerms) Require(context.Context, string, string, int64) error   { return f.require }

type fakeVisStore struct {
	show bool
	err  error
}

func (f *fakeVisStore) ShowInRanking(context.Context, string) (bool, error) { return f.show, f.err }
func (f *fakeVisStore) SetShowInRanking(_ context.Context, _ string, show bool) (bool, string, error) {
	before := f.show
	f.show = show
	return before, "Salinha", f.err
}

type fakeAudit struct{ events []audit.Event }

func (f *fakeAudit) Record(_ context.Context, e audit.Event) { f.events = append(f.events, e) }

type handlerKit struct {
	store *fakeStore
	vis   *fakeVisStore
	audit *fakeAudit
	perms fakePerms
}

func (k *handlerKit) do(t *testing.T, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	if k.store == nil {
		k.store = &fakeStore{}
	}
	if k.vis == nil {
		k.vis = &fakeVisStore{show: true}
	}
	if k.audit == nil {
		k.audit = &fakeAudit{}
	}
	h := NewHandler(NewService(k.store, k.store), NewVisibility(k.vis, k.audit), k.perms)
	r := gin.New()
	Routes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", "ana") })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, "/api"+path, strings.NewReader(body)))
	return w
}

// Review Focus 1: nada do servidor oculto chega a quem não é membro.
func TestRankingJSONSemDadosDoOculto(t *testing.T) {
	k := &handlerKit{store: &fakeStore{top: []Entry{{ServerID: testServer, Name: "Clube Secreto", IconURL: icon(), XP: 9}}}}
	w := k.do(t, http.MethodGet, "/server-ranking", "")
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d", w.Code)
	}
	body := w.Body.String()
	if strings.Contains(body, "Clube Secreto") || strings.Contains(body, testServer) || strings.Contains(body, "/i.png") {
		t.Fatalf("vazou dado do oculto: %s", body)
	}
	if !strings.Contains(body, `"hidden":true`) {
		t.Errorf("linha sem hidden: %s", body)
	}
}

func TestRankingListasNuncaNull(t *testing.T) {
	w := (&handlerKit{}).do(t, http.MethodGet, "/server-ranking", "")
	if !strings.Contains(w.Body.String(), `"entries":[]`) || !strings.Contains(w.Body.String(), `"mine":[]`) {
		t.Fatalf("body = %s", w.Body.String())
	}
}

func TestGetVisibilityNaoMembro403(t *testing.T) {
	w := (&handlerKit{}).do(t, http.MethodGet, "/servers/"+testServer+"/ranking-visibility", "")
	if w.Code != http.StatusForbidden {
		t.Fatalf("status = %d, quer 403", w.Code)
	}
}

func TestGetVisibilityMembro200(t *testing.T) {
	k := &handlerKit{perms: fakePerms{member: true}, vis: &fakeVisStore{show: false}}
	w := k.do(t, http.MethodGet, "/servers/"+testServer+"/ranking-visibility", "")
	if w.Code != http.StatusOK || w.Body.String() != `{"show":false}` {
		t.Fatalf("status = %d body = %s", w.Code, w.Body.String())
	}
}

func TestVisibilityIDInvalido400(t *testing.T) {
	w := (&handlerKit{perms: fakePerms{member: true}}).do(t, http.MethodGet, "/servers/nao-e-uuid/ranking-visibility", "")
	if w.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, quer 400", w.Code)
	}
}

func TestSetVisibilitySemPermissao403(t *testing.T) {
	k := &handlerKit{perms: fakePerms{member: true, require: permission.ErrMissingPermission}}
	w := k.do(t, http.MethodPut, "/servers/"+testServer+"/ranking-visibility", `{"show":false}`)
	if w.Code != http.StatusForbidden || k.vis.show != true {
		t.Fatalf("status = %d, show = %v", w.Code, k.vis.show)
	}
}

func TestSetVisibilityBodyInvalido400(t *testing.T) {
	for _, body := range []string{``, `{}`, `{"show":"não"}`} {
		k := &handlerKit{}
		if w := k.do(t, http.MethodPut, "/servers/"+testServer+"/ranking-visibility", body); w.Code != http.StatusBadRequest {
			t.Errorf("body %q: status = %d, quer 400", body, w.Code)
		}
	}
}

func TestSetVisibilityGravaAuditoriaSoQuandoMuda(t *testing.T) {
	k := &handlerKit{}
	w := k.do(t, http.MethodPut, "/servers/"+testServer+"/ranking-visibility", `{"show":false}`)
	if w.Code != http.StatusOK || w.Body.String() != `{"show":false}` {
		t.Fatalf("status = %d body = %s", w.Code, w.Body.String())
	}
	if len(k.audit.events) != 1 {
		t.Fatalf("eventos = %d, quer 1", len(k.audit.events))
	}
	e := k.audit.events[0]
	if e.Action != audit.ServerUpdate || e.TargetType != audit.TargetServer || e.TargetID != testServer ||
		e.TargetName != "Salinha" || e.ActorID != "ana" || len(e.Changes) != 1 || e.Changes[0].Field != "show_in_ranking" {
		t.Errorf("evento = %+v", e)
	}

	k.do(t, http.MethodPut, "/servers/"+testServer+"/ranking-visibility", `{"show":false}`)
	if len(k.audit.events) != 1 {
		t.Errorf("sem mudança gravou de novo: %d eventos", len(k.audit.events))
	}
}

// Quem oculta o servidor vê o efeito na hora: trocar a opção esquece o cache do top.
func TestSetVisibilityEsqueceOCacheDoRank(t *testing.T) {
	gin.SetMode(gin.TestMode)
	id := "11111111-1111-1111-1111-111111111111"
	store := &fakeStore{top: []Entry{{ServerID: id, Name: "Salinha", XP: 10, show: true}}}
	h := NewHandler(NewService(store, store), NewVisibility(&fakeVisStore{show: true}, &fakeAudit{}), fakePerms{})
	r := gin.New()
	Routes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", "ana") })
	get := func() string {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/server-ranking", nil))
		return w.Body.String()
	}
	if !strings.Contains(get(), "Salinha") {
		t.Fatal("antes de ocultar o nome aparece")
	}
	store.top = []Entry{{ServerID: id, Name: "Salinha", XP: 10, show: false}}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPut, "/api/servers/"+id+"/ranking-visibility", strings.NewReader(`{"show":false}`)))
	if w.Code != http.StatusOK {
		t.Fatalf("PUT: %d", w.Code)
	}
	if body := get(); strings.Contains(body, "Salinha") {
		t.Fatalf("depois de ocultar o nome ainda aparece (cache): %s", body)
	}
}
