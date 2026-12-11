package rankprivacy

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakeStore struct {
	show map[string]bool
	err  error
}

func (f *fakeStore) ShowInRankings(_ context.Context, userID string) (bool, error) {
	if f.err != nil {
		return false, f.err
	}
	show, ok := f.show[userID]
	return show || !ok, nil
}

func (f *fakeStore) SetShowInRankings(ctx context.Context, userID string, show bool) (bool, error) {
	before, err := f.ShowInRankings(ctx, userID)
	if err != nil {
		return false, err
	}
	f.show[userID] = show
	return before, nil
}

func newKit(store *fakeStore) (*gin.Engine, *int) {
	gin.SetMode(gin.TestMode)
	calls := 0
	listeners := &Listeners{}
	listeners.Add(func(context.Context) { calls++ })
	h := NewHandler(NewVisibility(store, listeners))
	r := gin.New()
	Routes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", "ana") })
	return r, &calls
}

func do(r *gin.Engine, method, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, "/api/users/me/rank-visibility", strings.NewReader(body)))
	return w
}

func TestGetVisibilityVemLigadaPorPadrao(t *testing.T) {
	r, _ := newKit(&fakeStore{show: map[string]bool{}})
	w := do(r, http.MethodGet, "")
	if w.Code != http.StatusOK || strings.TrimSpace(w.Body.String()) != `{"show":true}` {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
}

func TestSetVisibilityGravaEAvisaOsRanks(t *testing.T) {
	store := &fakeStore{show: map[string]bool{}}
	r, calls := newKit(store)
	w := do(r, http.MethodPut, `{"show":false}`)
	if w.Code != http.StatusOK || strings.TrimSpace(w.Body.String()) != `{"show":false}` {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
	if store.show["ana"] != false || *calls != 1 {
		t.Fatalf("show=%v calls=%d", store.show["ana"], *calls)
	}
}

func TestSetVisibilitySemMudarNaoAvisa(t *testing.T) {
	store := &fakeStore{show: map[string]bool{"ana": true}}
	r, calls := newKit(store)
	do(r, http.MethodPut, `{"show":true}`)
	if *calls != 0 {
		t.Fatalf("avisou %d vezes sem mudança", *calls)
	}
}

func TestSetVisibilitySemCampoRecusa(t *testing.T) {
	store := &fakeStore{show: map[string]bool{"ana": true}}
	r, calls := newKit(store)
	w := do(r, http.MethodPut, `{}`)
	if w.Code != http.StatusBadRequest || store.show["ana"] != true || *calls != 0 {
		t.Fatalf("got %d show=%v calls=%d", w.Code, store.show["ana"], *calls)
	}
}

func TestVisibilityErroDoBanco(t *testing.T) {
	r, calls := newKit(&fakeStore{show: map[string]bool{}, err: errors.New("caiu")})
	if w := do(r, http.MethodGet, ""); w.Code != http.StatusInternalServerError {
		t.Fatalf("get: %d", w.Code)
	}
	if w := do(r, http.MethodPut, `{"show":false}`); w.Code != http.StatusInternalServerError || *calls != 0 {
		t.Fatalf("put: %d calls=%d", w.Code, *calls)
	}
}
