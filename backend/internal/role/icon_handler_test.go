package role

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"image"
	"image/gif"
	"image/jpeg"
	"image/png"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

type disk bool

func (d disk) HasRoom(int64) bool { return bool(d) }

type iconServer struct {
	router *gin.Engine
	store  *fakeStore
	files  *media.Store
}

func newIconServer(t *testing.T, room bool) *iconServer {
	t.Helper()
	gin.SetMode(gin.TestMode)
	files, err := media.NewStore(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	s, f, _ := setup()
	s.SetIconFiles(files)
	router := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) }
	IconRoutes(router.Group("/api"), NewIconHandler(s, files, disk(room)), auth)
	return &iconServer{router, f, files}
}

func (s *iconServer) do(user, method, path, contentType string, body []byte) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, "/api"+path, bytes.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("X-User", user)
	w := httptest.NewRecorder()
	s.router.ServeHTTP(w, req)
	return w
}

func (s *iconServer) upload(t *testing.T, user string, file []byte) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	part, err := form.CreateFormFile("file", "icone.png")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(file)
	form.Close()
	return s.do(user, http.MethodPost, "/servers/s1/roles/vip/icon", form.FormDataContentType(), body.Bytes())
}

func (s *iconServer) stored(t *testing.T) int {
	t.Helper()
	files, err := s.files.List()
	if err != nil {
		t.Fatal(err)
	}
	return len(files)
}

func pngOf(w, h int) []byte {
	var b bytes.Buffer
	_ = png.Encode(&b, image.NewGray(image.Rect(0, 0, w, h)))
	return b.Bytes()
}

func jpegOf(w, h int) []byte {
	var b bytes.Buffer
	_ = jpeg.Encode(&b, image.NewGray(image.Rect(0, 0, w, h)), nil)
	return b.Bytes()
}

func gifOf(w, h int) []byte {
	var b bytes.Buffer
	_ = gif.Encode(&b, image.NewGray(image.Rect(0, 0, w, h)), nil)
	return b.Bytes()
}

// webpOf monta só o cabeçalho de cada formato do WEBP.
func webpOf(kind string, w, h int) []byte {
	b := make([]byte, 40)
	copy(b, "RIFF")
	copy(b[8:], "WEBP"+kind)
	switch kind {
	case "VP8 ":
		binary.LittleEndian.PutUint16(b[26:], uint16(w))
		binary.LittleEndian.PutUint16(b[28:], uint16(h))
	case "VP8L":
		b[20] = 0x2f
		binary.LittleEndian.PutUint32(b[21:], uint32(w-1)|uint32(h-1)<<14)
	case "VP8X":
		b[24], b[25] = byte(w-1), byte((w-1)>>8)
		b[27], b[28] = byte(h-1), byte((h-1)>>8)
	}
	return b
}

func animatedWebP() []byte {
	b := webpOf("VP8X", 64, 64)
	b[20] = 0x02
	return b
}

// animatedPNG: o bloco acTL logo depois do IHDR (8 da assinatura + 25).
func animatedPNG() []byte {
	b := pngOf(64, 64)
	chunk := append([]byte{0, 0, 0, 8}, []byte("acTL\x00\x00\x00\x02\x00\x00\x00\x00\x00\x00\x00\x00")...)
	return append(append(append([]byte{}, b[:33]...), chunk...), b[33:]...)
}

func TestUploadDoIcone(t *testing.T) {
	cases := []struct {
		name   string
		file   []byte
		status int
		code   string
	}{
		{"PNG", pngOf(64, 64), http.StatusOK, ""},
		{"JPEG", jpegOf(64, 64), http.StatusOK, ""},
		{"WEBP com perda", webpOf("VP8 ", 64, 64), http.StatusOK, ""},
		{"WEBP sem perda", webpOf("VP8L", 256, 256), http.StatusOK, ""},
		{"WEBP estendido", webpOf("VP8X", 64, 64), http.StatusOK, ""},
		{"GIF não", gifOf(64, 64), http.StatusUnsupportedMediaType, "unsupported_image"},
		{"WEBP animado", animatedWebP(), http.StatusUnsupportedMediaType, "unsupported_image"},
		{"PNG animado", animatedPNG(), http.StatusUnsupportedMediaType, "unsupported_image"},
		{"HTML com nome de PNG", []byte("<html><script>alert(1)</script></html>"), http.StatusUnsupportedMediaType, "unsupported_image"},
		{"não é quadrada", pngOf(64, 32), http.StatusBadRequest, "invalid_image_size"},
		{"lado grande demais", pngOf(257, 257), http.StatusBadRequest, "invalid_image_size"},
		{"WEBP grande demais", webpOf("VP8X", 4096, 4096), http.StatusBadRequest, "invalid_image_size"},
		{"WEBP de formato desconhecido", webpOf("XXXX", 1, 1), http.StatusBadRequest, "invalid_image_size"},
		{"PNG cortado", pngOf(64, 64)[:12], http.StatusBadRequest, "invalid_image_size"},
		{"acima de 256 KB", append(pngOf(64, 64), make([]byte, MaxIconBytes)...), http.StatusRequestEntityTooLarge, "image_too_large"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s := newIconServer(t, true)
			w := s.upload(t, "gerente", tc.file)
			if w.Code != tc.status || errorCode(t, w) != tc.code {
				t.Fatalf("%d %s, quer %d %q", w.Code, w.Body, tc.status, tc.code)
			}
			want := 0
			if tc.status == http.StatusOK {
				want = 1
			}
			if got := s.stored(t); got != want {
				t.Errorf("arquivos no disco = %d, quer %d", got, want)
			}
		})
	}
}

func TestUploadTrocaOArquivoEServeComCacheImutavel(t *testing.T) {
	s := newIconServer(t, true)
	urls := make([]string, 2)
	for i := range urls {
		w := s.upload(t, "gerente", pngOf(64, 64))
		var role Role
		if err := json.Unmarshal(w.Body.Bytes(), &role); err != nil || role.IconURL == nil {
			t.Fatalf("%d %s", w.Code, w.Body)
		}
		urls[i] = *role.IconURL
	}
	if urls[0] == urls[1] || !strings.HasPrefix(urls[1], IconPath) {
		t.Fatalf("o nome precisa mudar na troca: %v", urls)
	}
	if got := s.stored(t); got != 1 {
		t.Errorf("arquivos = %d, quer só o novo", got)
	}
	// Sem login: um <img> não manda Authorization.
	w := s.do("", http.MethodGet, strings.TrimPrefix(urls[1], "/api"), "", nil)
	if w.Code != http.StatusOK || !strings.Contains(w.Header().Get("Cache-Control"), "immutable") || w.Header().Get("Content-Type") != "image/png" {
		t.Errorf("%d %v", w.Code, w.Header())
	}
	if w := s.do("", http.MethodGet, strings.TrimPrefix(urls[0], "/api"), "", nil); w.Code != http.StatusNotFound {
		t.Errorf("a imagem antiga ainda sai: %d", w.Code)
	}
}

func TestIconeRecusas(t *testing.T) {
	const path = "/servers/s1/roles/vip/icon"
	jsonType := "application/json"
	t.Run("sem permissão nem lê o corpo", func(t *testing.T) {
		s := newIconServer(t, true)
		if w := s.upload(t, "ana", pngOf(8, 8)); w.Code != http.StatusForbidden || s.stored(t) != 0 {
			t.Errorf("%d %s", w.Code, w.Body)
		}
	})
	t.Run("sem login", func(t *testing.T) {
		s := newIconServer(t, true)
		for _, w := range []*httptest.ResponseRecorder{
			s.upload(t, "", pngOf(8, 8)), s.do("", http.MethodDelete, path, jsonType, nil),
		} {
			if w.Code != http.StatusUnauthorized {
				t.Errorf("%d %s", w.Code, w.Body)
			}
		}
	})
	t.Run("disco cheio", func(t *testing.T) {
		if w := newIconServer(t, false).upload(t, "gerente", pngOf(8, 8)); w.Code != http.StatusInsufficientStorage {
			t.Errorf("%d %s", w.Code, w.Body)
		}
	})
	t.Run("sem multipart", func(t *testing.T) {
		if w := newIconServer(t, true).do("gerente", http.MethodPost, path, jsonType, []byte(`{}`)); w.Code != http.StatusBadRequest {
			t.Errorf("%d %s", w.Code, w.Body)
		}
	})
	t.Run("emoji inválido e JSON quebrado", func(t *testing.T) {
		s := newIconServer(t, true)
		if w := s.do("gerente", http.MethodPut, path, jsonType, []byte(`{"emoji":"abc"}`)); w.Code != http.StatusBadRequest || errorCode(t, w) != "invalid_emoji" {
			t.Errorf("%d %s", w.Code, w.Body)
		}
		if w := s.do("gerente", http.MethodPut, path, jsonType, []byte(`{`)); w.Code != http.StatusBadRequest {
			t.Errorf("%d %s", w.Code, w.Body)
		}
	})
}

func TestIconeEmojiETirar(t *testing.T) {
	const path = "/servers/s1/roles/vip/icon"
	s := newIconServer(t, true)
	s.upload(t, "gerente", pngOf(8, 8))
	w := s.do("gerente", http.MethodPut, path, "application/json", []byte(`{"emoji":"🔥"}`))
	if r := s.store.snap.Roles["vip"]; w.Code != http.StatusOK || r.IconEmoji == nil || *r.IconEmoji != "🔥" || r.IconURL != nil {
		t.Fatalf("%d %s", w.Code, w.Body)
	}
	if s.stored(t) != 0 {
		t.Error("a imagem ficou no disco depois de virar emoji")
	}
	if w := s.do("gerente", http.MethodDelete, path, "", nil); w.Code != http.StatusOK || s.store.snap.Roles["vip"].IconEmoji != nil {
		t.Errorf("%d %s", w.Code, w.Body)
	}
}
