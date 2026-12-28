package aviso

import (
	"bytes"
	"errors"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const png = "\x89PNG\r\n\x1a\n0000000000000000"

const body = `{"title":"Oi","text":"Tudo certo?","days":3}`

type room bool

func (r room) HasRoom(int64) bool { return bool(r) }

type rig struct {
	t     *testing.T
	store *fakeStore
	dir   string
	http  http.Handler
}

func newRig(t *testing.T, user string, space room) *rig {
	t.Helper()
	gin.SetMode(gin.TestMode)
	st := &fakeStore{}
	s, _ := newTestService(st)
	dir := t.TempDir()
	images, err := media.NewStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(s, images, space), func(c *gin.Context) { c.Set("userID", user) })
	return &rig{t: t, store: st, dir: dir, http: r}
}

func (r *rig) do(method, path, contentType, payload string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, strings.NewReader(payload))
	req.Header.Set("Content-Type", contentType)
	r.http.ServeHTTP(w, req)
	return w
}

func (r *rig) json(method, path, payload string) *httptest.ResponseRecorder {
	return r.do(method, path, "application/json", payload)
}

func (r *rig) upload(data, file string) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	m := multipart.NewWriter(&buf)
	m.WriteField("data", data)
	if file != "" {
		part, _ := m.CreateFormFile("file", "a.png")
		part.Write([]byte(file))
	}
	m.Close()
	return r.do(http.MethodPost, "/api/avisos", m.FormDataContentType(), buf.String())
}

func (r *rig) files() int {
	entries, err := os.ReadDir(r.dir)
	if err != nil {
		r.t.Fatal(err)
	}
	return len(entries)
}

func TestHandlerEnviaSemImagem(t *testing.T) {
	r := newRig(t, "tech", true)
	if w := r.json(http.MethodPost, "/api/avisos", body); w.Code != http.StatusCreated || !strings.Contains(w.Body.String(), `"title":"Oi"`) {
		t.Fatalf("POST = %d %s", w.Code, w.Body)
	}
	if w := r.json(http.MethodGet, "/api/avisos", ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"can_manage":true`) || !strings.Contains(w.Body.String(), `"text":"Tudo certo?"`) {
		t.Errorf("GET = %d %s", w.Code, w.Body)
	}
	if w := r.json(http.MethodGet, "/api/avisos/historico", ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"title":"Oi"`) {
		t.Errorf("histórico = %d %s", w.Code, w.Body)
	}
}

// A imagem vai junto no mesmo pedido e é servida sem login.
func TestHandlerEnviaComImagem(t *testing.T) {
	r := newRig(t, "tech", true)
	w := r.upload(body, png)
	if w.Code != http.StatusCreated || r.store.imageID == "" {
		t.Fatalf("POST = %d %s", w.Code, w.Body)
	}
	img := r.json(http.MethodGet, imagePath+r.store.imageID, "")
	if img.Code != http.StatusOK || img.Header().Get("Content-Type") != "image/png" || img.Body.String() != png {
		t.Errorf("imagem = %d %v", img.Code, img.Header())
	}
	if w := r.json(http.MethodGet, imagePath+uuid.NewString(), ""); w.Code != http.StatusNotFound {
		t.Errorf("imagem inexistente = %d", w.Code)
	}
}

// Nada recusado deixa arquivo para trás.
func TestHandlerRecusaSemSobrarArquivo(t *testing.T) {
	casos := []struct {
		nome       string
		user       string
		space      room
		data, file string
		status     int
	}{
		{"não é do time", "u1", true, body, png, http.StatusForbidden},
		{"não é imagem", "tech", true, body, "<svg onload=alert(1)>", http.StatusUnsupportedMediaType},
		{"aviso inválido", "tech", true, `{"title":"","text":"x","days":1}`, png, http.StatusBadRequest},
		{"dados quebrados", "tech", true, `{`, png, http.StatusBadRequest},
		{"sem arquivo", "tech", true, body, "", http.StatusBadRequest},
		{"disco cheio", "tech", false, body, png, http.StatusInsufficientStorage},
		{"imagem grande", "tech", true, body, png + strings.Repeat("0", int(MaxImageBytes)), http.StatusRequestEntityTooLarge},
	}
	for _, c := range casos {
		r := newRig(t, c.user, c.space)
		if w := r.upload(c.data, c.file); w.Code != c.status {
			t.Errorf("%s = %d %s, quero %d", c.nome, w.Code, w.Body, c.status)
		}
		if r.files() != 0 || len(r.store.saved) != 0 {
			t.Errorf("%s: sobrou arquivo ou gravou", c.nome)
		}
	}
}

func TestHandlerErros(t *testing.T) {
	id := uuid.NewString()
	casos := []struct {
		nome, user, method, path, payload string
		err, endErr                       error
		status                            int
	}{
		{"JSON quebrado", "tech", http.MethodPost, "/api/avisos", `{`, nil, nil, http.StatusBadRequest},
		{"envio sem permissão", "u1", http.MethodPost, "/api/avisos", body, nil, nil, http.StatusForbidden},
		{"destinatário inexistente", "tech", http.MethodPost, "/api/avisos", `{"title":"Oi","text":"x","days":3,"target_type":"usuario","target_id":"` + id + `"}`, nil, nil, http.StatusNotFound},
		{"histórico sem permissão", "u1", http.MethodGet, "/api/avisos/historico", "", nil, nil, http.StatusForbidden},
		{"encerrar sem permissão", "u1", http.MethodDelete, "/api/avisos/" + id, "", nil, nil, http.StatusForbidden},
		{"encerrar id ruim", "tech", http.MethodDelete, "/api/avisos/x", "", nil, nil, http.StatusNotFound},
		{"encerrar já encerrado", "tech", http.MethodDelete, "/api/avisos/" + id, "", nil, ErrNotFound, http.StatusNotFound},
		{"encerrar", "tech", http.MethodDelete, "/api/avisos/" + id, "", nil, nil, http.StatusNoContent},
		{"banco fora no GET", "u1", http.MethodGet, "/api/avisos", "", errors.New("fora"), nil, http.StatusInternalServerError},
		{"banco fora no envio", "tech", http.MethodPost, "/api/avisos", body, errors.New("fora"), nil, http.StatusInternalServerError},
	}
	for _, c := range casos {
		r := newRig(t, c.user, true)
		r.store.err, r.store.endErr = c.err, c.endErr
		if w := r.json(c.method, c.path, c.payload); w.Code != c.status {
			t.Errorf("%s = %d %s, quero %d", c.nome, w.Code, w.Body, c.status)
		}
	}
}
