package botapp

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func TestRespondErrorDizOQueCorrigirSemVazarOInterno(t *testing.T) {
	tests := []struct {
		name   string
		err    error
		status int
		want   string
	}{
		{"permissão", permission.ErrMissingPermission, http.StatusForbidden, `"code":"missing_permission"`},
		{"endereço das interações", fmt.Errorf("salvar: %w", &URLCheckError{Reason: "O endereço respondeu com o código 404."}), http.StatusBadRequest,
			`{"code":"interactions_url_failed","error":"O endereço respondeu com o código 404."}`},
		{"do domínio", fmt.Errorf("x: %w", ErrNotFound), http.StatusNotFound, `"code":"bot_not_found"`},
		{"interno", errors.New("senha do banco"), http.StatusInternalServerError, `"code":"internal"`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(rec)
			respondError(c, tt.err)
			if body := rec.Body.String(); rec.Code != tt.status || !strings.Contains(body, tt.want) || strings.Contains(body, "senha") {
				t.Errorf("= %d %s", rec.Code, body)
			}
		})
	}
}
