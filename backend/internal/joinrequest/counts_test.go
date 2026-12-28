package joinrequest

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func (f *fakeStore) CountPending(context.Context, string) (map[string]int, error) {
	out := map[string]int{}
	for _, r := range f.reqs {
		if r.Status == statusPending {
			out[r.ServerID]++
		}
	}
	return out, nil
}

// permsPorServidor: o erro de cada servidor; sem entrada, pode.
type permsPorServidor struct {
	errors map[string]error
	want   int64
}

func (p permsPorServidor) Require(_ context.Context, serverID, _ string, want int64) error {
	if p.want != 0 && want != p.want {
		return permission.ErrMissingPermission
	}
	return p.errors[serverID]
}

func contar(t *testing.T, perms permsPorServidor) (int, map[string]int) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	f := setup()
	for _, pedido := range [][2]string{{"meu", "bia"}, {"meu", "caio"}, {"alheio", "bia"}} {
		if _, err := f.store.Create(context.Background(), pedido[0], pedido[1]); err != nil {
			t.Fatal(err)
		}
	}
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(f.svc, perms), func(c *gin.Context) { c.Set("userID", "ana") })
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/join-requests/counts", nil))
	var got map[string]int
	_ = json.Unmarshal(w.Body.Bytes(), &got)
	return w.Code, got
}

func TestContagemSoDosServidoresQueAPessoaAdministra(t *testing.T) {
	code, got := contar(t, permsPorServidor{
		errors: map[string]error{"alheio": permission.ErrMissingPermission},
		want:   permission.Administrator,
	})
	if code != http.StatusOK || !reflect.DeepEqual(got, map[string]int{"meu": 2}) {
		t.Fatalf("%d %v; quer 200 e só o meu servidor, com 2", code, got)
	}
}

func TestContagemNaoEscondeFalhaDaPermissao(t *testing.T) {
	if code, _ := contar(t, permsPorServidor{
		errors: map[string]error{"alheio": errors.New("banco fora")},
		want:   permission.Administrator,
	}); code != http.StatusInternalServerError {
		t.Fatalf("status = %d, quer 500", code)
	}
}
