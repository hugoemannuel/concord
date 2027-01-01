package bodylimit

import (
	"bufio"
	"bytes"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// readAll: rota que lê o corpo inteiro e diz quantos bytes leu (ou 413).
func readAll(c *gin.Context) {
	n, err := io.Copy(io.Discard, c.Request.Body)
	if err != nil {
		c.Status(http.StatusRequestEntityTooLarge)
		return
	}
	c.String(http.StatusOK, "%d", n)
}

func newEngine(cfg Config) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	api := r.Group("/api", Middleware(cfg))
	api.POST("/json", readAll)
	api.POST("/users/me/entrance-sound", readAll)
	api.POST("/channels/:channelId/attachments/", readAll)
	return r
}

func post(r *gin.Engine, path, contentType string, size int) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(make([]byte, size)))
	req.Header.Set("Content-Type", contentType)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

var testCfg = Config{
	Default: 10, Upload: 100, Attachment: 1000,
	LargeRoutes:      []string{"POST /api/users/me/entrance-sound"},
	AttachmentRoutes: []string{"POST /api/channels/:channelId/attachments"},
}

func TestAnexoTemTetoProprioSoEmMultipart(t *testing.T) {
	r := newEngine(testCfg)
	for _, tc := range []struct {
		contentType string
		size, want  int
	}{
		{"multipart/form-data; boundary=x", 1000, http.StatusOK},
		{"multipart/form-data; boundary=x", 1001, http.StatusRequestEntityTooLarge},
		{"application/json", 11, http.StatusRequestEntityTooLarge},
	} {
		if w := post(r, "/api/channels/c1/attachments/", tc.contentType, tc.size); w.Code != tc.want {
			t.Errorf("%s com %d bytes: status %d, want %d", tc.contentType, tc.size, w.Code, tc.want)
		}
	}
}

func TestJSONAcimaDoPadraoECortado(t *testing.T) {
	r := newEngine(testCfg)
	if w := post(r, "/api/json", "application/json", 10); w.Code != http.StatusOK {
		t.Fatalf("no limite: status %d, want 200", w.Code)
	}
	if w := post(r, "/api/json", "application/json", 11); w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("acima do limite: status %d, want 413", w.Code)
	}
}

// Content-Type mentiroso não escapa do padrão: só multipart ganha o teto de upload.
func TestSemContentTypeOuTextoValeOPadrao(t *testing.T) {
	r := newEngine(testCfg)
	for _, ct := range []string{"", "text/plain", "application/octet-stream"} {
		if w := post(r, "/api/json", ct, 11); w.Code != http.StatusRequestEntityTooLarge {
			t.Fatalf("Content-Type %q: status %d, want 413", ct, w.Code)
		}
	}
}

func TestMultipartGanhaOTetoDeUpload(t *testing.T) {
	r := newEngine(testCfg)
	ct := "multipart/form-data; boundary=x"
	if w := post(r, "/api/json", ct, 100); w.Code != http.StatusOK {
		t.Fatalf("multipart no teto: status %d, want 200", w.Code)
	}
	if w := post(r, "/api/json", ct, 101); w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("multipart acima do teto: status %d, want 413", w.Code)
	}
}

func TestRotaGrandeGanhaOTetoDeUpload(t *testing.T) {
	r := newEngine(testCfg)
	if w := post(r, "/api/users/me/entrance-sound", "audio/mpeg", 100); w.Code != http.StatusOK {
		t.Fatalf("rota grande no teto: status %d, want 200", w.Code)
	}
	if w := post(r, "/api/users/me/entrance-sound", "", 101); w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("rota grande acima do teto: status %d, want 413", w.Code)
	}
}

func TestAPIConfigCobreOsUploadsCrus(t *testing.T) {
	cfg := APIConfig()
	if cfg.Default != DefaultLimit || cfg.Upload != UploadLimit {
		t.Fatalf("limites = %d/%d, want %d/%d", cfg.Default, cfg.Upload, DefaultLimit, UploadLimit)
	}
	want := []string{
		"POST /api/users/me/entrance-sound",
		"POST /api/users/me/exit-sound",
		"POST /api/users/me/live-sound",
		"POST /api/users/me/note-music",
		"POST /api/servers/:id/my-profile/note-music",
		"POST /api/users/me/app-sounds/:event",
		"PUT /api/changelog/:version",
	}
	got := strings.Join(cfg.LargeRoutes, ",")
	for _, route := range want {
		if !strings.Contains(got, route) {
			t.Fatalf("LargeRoutes = %v, falta %q", cfg.LargeRoutes, route)
		}
	}
}

// A recusa que vem antes de ler o corpo (sem espaço, sem permissão) precisa chegar a quem ainda
// está mandando o arquivo. O Caddy manda "Connection: close" (keepalive off, deploy/Caddyfile),
// e aí o net/http fecha na hora: o Caddy lia "connection reset" e respondia 502.
func TestRecusaAntesDeLerOCorpoChegaAoCliente(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Group("/api", Middleware(APIConfig())).POST("/json", func(c *gin.Context) { c.String(http.StatusInsufficientStorage, "sem espaço") })
	srv := httptest.NewServer(r)
	t.Cleanup(srv.Close)
	conn, err := net.Dial("tcp", srv.Listener.Addr().String())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	io.WriteString(conn, "POST /api/json HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Type: multipart/form-data; boundary=x\r\nContent-Length: 50000000\r\n\r\n")
	for range 5 {
		if _, err := conn.Write(make([]byte, 256<<10)); err != nil {
			t.Fatalf("a conexão fechou antes da hora: %v", err)
		}
		time.Sleep(20 * time.Millisecond)
	}
	res, err := http.ReadResponse(bufio.NewReader(conn), nil)
	if err != nil {
		t.Fatalf("a recusa não chegou: %v", err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusInsufficientStorage {
		t.Fatalf("status = %d", res.StatusCode)
	}
}
