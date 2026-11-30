package cosmetics

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/gin-gonic/gin"
)

func setupDecorationRouter(t *testing.T, dir string) *gin.Engine {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewDecorationHandler(dir))
	return r
}

func TestDecorationHandlerServeAndSecurity(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "fumaca_neon.webp"), []byte("ANIM"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "fumaca_neon-still.webp"), []byte("STILL"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "anel_dourado.webp"), []byte("STATIC_ONLY"), 0o644); err != nil {
		t.Fatal(err)
	}

	r := setupDecorationRouter(t, dir)

	cases := []struct {
		name     string
		path     string
		wantCode int
		wantBody string
	}{
		{"animada principal", "/api/decorations/a_fumaca_neon?v=1", http.StatusOK, "ANIM"},
		{"animada static", "/api/decorations/a_fumaca_neon/static?v=1", http.StatusOK, "STILL"},
		{"estatica principal", "/api/decorations/anel_dourado?v=1", http.StatusOK, "STATIC_ONLY"},
		{"estatica static cai no principal", "/api/decorations/anel_dourado/static?v=1", http.StatusOK, "STATIC_ONLY"},
		{"animada sem prefixo a_ recusa", "/api/decorations/fumaca_neon", http.StatusNotFound, ""},
		{"estatica com prefixo a_ recusa", "/api/decorations/a_anel_dourado", http.StatusNotFound, ""},
		{"id desconhecido", "/api/decorations/nao_existe", http.StatusNotFound, ""},
		{"path traversal", "/api/decorations/..%2Fsecret", http.StatusNotFound, ""},
		{"arquivo ausente no disco", "/api/decorations/a_portal_galactico", http.StatusNotFound, ""},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != tc.wantCode {
				t.Fatalf("status = %d, quer %d", w.Code, tc.wantCode)
			}
			if tc.wantCode == http.StatusOK {
				if got := w.Body.String(); got != tc.wantBody {
					t.Errorf("body = %q, quer %q", got, tc.wantBody)
				}
				if ct := w.Header().Get("Content-Type"); ct != "image/webp" {
					t.Errorf("Content-Type = %q", ct)
				}
				if cc := w.Header().Get("Cache-Control"); cc != "public, max-age=31536000, immutable" {
					t.Errorf("Cache-Control = %q", cc)
				}
				if w.Header().Get("ETag") == "" {
					t.Error("ETag ausente")
				}
			}
		})
	}
}
