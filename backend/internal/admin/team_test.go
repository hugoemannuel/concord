package admin

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func TestTeamIgnoraVazios(t *testing.T) {
	team := NewTeam([]string{"ana", "", " bia "})
	if !team.Has("ana") || !team.Has("bia") || team.Has("") || team.Has("caio") {
		t.Fatalf("team = %+v", team)
	}
}

func TestRequireTeamResponde404AQuemNaoEDoTime(t *testing.T) {
	gin.SetMode(gin.TestMode)
	team := NewTeam([]string{"ana"})
	for _, tt := range []struct {
		user string
		want int
	}{{"ana", http.StatusOK}, {"caio", http.StatusNotFound}, {"", http.StatusNotFound}} {
		r := gin.New()
		r.GET("/x", func(c *gin.Context) { c.Set(authctx.UserIDKey, tt.user) }, RequireTeam(team), func(c *gin.Context) { c.Status(http.StatusOK) })
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/x", nil))
		if w.Code != tt.want {
			t.Errorf("%q: status %d, quer %d", tt.user, w.Code, tt.want)
		}
	}
}

func TestTeamNaoDiferenciaCaixaDoId(t *testing.T) {
	team := NewTeam([]string{"AB12CD34-0000-4000-8000-00000000000A"})
	if !team.Has("ab12cd34-0000-4000-8000-00000000000a") || !team.Has("AB12CD34-0000-4000-8000-00000000000A") {
		t.Fatal("o id do time em outra caixa não foi reconhecido")
	}
}
