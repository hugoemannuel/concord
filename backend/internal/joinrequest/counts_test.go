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
type permsPorServidor map[string]error

func (p permsPorServidor) Require(_ context.Context, serverID, _ string, _ int64) error {
	return p[serverID]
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
	Routes(r.Group("/api"), NewHandler(f.svc, perms), func(c *gin.Context) { c.Set("userID", "ana") }, func(*gin.Context) {})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/api/join-requests/counts", nil))
	var got map[string]int
	_ = json.Unmarshal(w.Body.Bytes(), &got)
	return w.Code, got
}

func TestContagemSoDosServidoresQueAPessoaGerencia(t *testing.T) {
	code, got := contar(t, permsPorServidor{"alheio": permission.ErrMissingPermission})
	if code != http.StatusOK || !reflect.DeepEqual(got, map[string]int{"meu": 2}) {
		t.Fatalf("%d %v; quer 200 e só o meu servidor, com 2", code, got)
	}
}

func TestContagemNaoEscondeFalhaDaPermissao(t *testing.T) {
	if code, _ := contar(t, permsPorServidor{"alheio": errors.New("banco fora")}); code != http.StatusInternalServerError {
		t.Fatalf("status = %d, quer 500", code)
	}
}
