package user

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func TestTokenDeAPINaoVeOEmail(t *testing.T) {
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	u := &User{ID: "u1", Email: "ana@ex.com"}
	if data, _ := json.Marshal(ownAccount(c, u)); !strings.Contains(string(data), "ana@ex.com") {
		t.Errorf("o app perdeu o e-mail: %s", data)
	}
	authctx.SetCredential(c, authctx.Credential{Kind: authctx.Personal})
	if data, _ := json.Marshal(ownAccount(c, u)); strings.Contains(string(data), "email") {
		t.Errorf("o token de API viu o e-mail: %s", data)
	}
}
