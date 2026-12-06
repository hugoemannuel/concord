package creditos

import (
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
)

func transferRouter(src source) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src, "", ""), func(c *gin.Context) { c.Set("userID", "u1"); c.Next() })
	return r
}

const transferBody = `{"to_user_id":"u2","amount_cents":300,"message":"valeu","key":"chave-0001"}`

// Pontos não passam de uma pessoa para outra (ADR 0086): a rota antiga
// continua registrada para o app já instalado receber um erro claro (410
// transfer_disabled) em vez de mover saldo, com qualquer corpo.
func TestRotaDeTransferenciaSempreRecusa(t *testing.T) {
	r := transferRouter(&fakeSource{})
	for _, body := range []string{transferBody, `não é json`, `{}`} {
		w := do(r, http.MethodPost, "/api/creditos/transferencias", body, nil)
		if w.Code != http.StatusGone || decode(t, w)["code"] != "transfer_disabled" {
			t.Fatalf("%s: %d %s", body, w.Code, w.Body.String())
		}
	}
}

func TestTransferenciaExigeLogin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&fakeSource{}, "", ""), func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	if w := do(r, http.MethodPost, "/api/creditos/transferencias", transferBody, nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("sem login: %d", w.Code)
	}
}
