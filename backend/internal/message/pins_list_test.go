package message

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func TestFixadasPedemVerOCanalELerOHistorico(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for name, tt := range map[string]struct {
		user   string
		perms  int64
		status int
		body   string
	}{
		"sem login":     {"", permission.ViewChannel, http.StatusUnauthorized, "unauthorized"},
		"não vê":        {"ana", 0, http.StatusNotFound, "channel_not_found"},
		"sem histórico": {"ana", permission.ViewChannel, http.StatusOK, "[]"},
	} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		c.Request = httptest.NewRequest(http.MethodGet, "/", nil)
		if tt.user != "" {
			c.Set(authctx.UserIDKey, tt.user)
		}
		(&Handler{perms: allowAll{tt.perms}}).ListChannelPins(c)
		if rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.body) {
			t.Errorf("%s: %d %s; quer %d %s", name, rec.Code, rec.Body, tt.status, tt.body)
		}
	}
}
