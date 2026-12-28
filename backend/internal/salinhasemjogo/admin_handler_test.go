package salinhasemjogo

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func newAdminTestRouter(adm *AdminService) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	api := r.Group("/api")
	auth := func(c *gin.Context) {
		c.Set(authctx.UserIDKey, "staff")
		c.Next()
	}
	requireTeam := func(c *gin.Context) { c.Next() }
	AdminRoutes(api, NewAdminHandler(adm), auth, requireTeam)
	return r
}

func TestAdminHandlerEndpoints(t *testing.T) {
	w := newWorld()
	m := w.publish(KindVagas, 5, 0)
	store := &fakeAdminStore{memStore: w.store}
	posts := &fakePostRemover{counts: map[string]int{m.ID: 2}}
	audit := &fakeAudit{}
	r := newAdminTestRouter(NewAdminService(store, w.svc, posts, audit))

	// GET lista
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/admin/salinhas?status=open", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET list: status %d: %s", rec.Code, rec.Body.String())
	}

	// GET id inválido
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/admin/salinhas/nao-uuid", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("GET invalid id: status %d", rec.Code)
	}

	// GET detalhe
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/admin/salinhas/"+m.ID, nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET detail: status %d: %s", rec.Code, rec.Body.String())
	}

	// POST cancelar sem motivo -> 400
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/admin/salinhas/"+m.ID+"/cancelar", bytes.NewBufferString(`{"motivo":""}`)))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("POST cancel empty reason: status %d", rec.Code)
	}

	// POST cancelar com motivo -> 200
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/admin/salinhas/"+m.ID+"/cancelar", bytes.NewBufferString(`{"motivo":"abusivo","apagar_posts":false}`)))
	if rec.Code != http.StatusOK {
		t.Fatalf("POST cancel: status %d: %s", rec.Code, rec.Body.String())
	}

	// DELETE -> 200
	rec = httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/admin/salinhas/"+m.ID, bytes.NewBufferString(`{"motivo":"remover dos canais"}`)))
	if rec.Code != http.StatusOK {
		t.Fatalf("DELETE: status %d: %s", rec.Code, rec.Body.String())
	}
}
