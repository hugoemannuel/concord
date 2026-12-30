package conduta

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

const (
	srv    = "6f1c1b7e-8a5e-4a51-9f2a-111111111111"
	target = "6f1c1b7e-8a5e-4a51-9f2a-222222222222"
	recID  = "6f1c1b7e-8a5e-4a51-9f2a-333333333333"
	reqID  = "6f1c1b7e-8a5e-4a51-9f2a-444444444444"
	proof  = "6f1c1b7e-8a5e-4a51-9f2a-555555555555"
)

type roomy bool

func (r roomy) HasRoom(int64) bool { return bool(r) }

type handlerEnv struct {
	env
	router *gin.Engine
	dir    string
}

// newHandlerEnv: "ana" chama; perms dá as permissões dela em srv.
func newHandlerEnv(t *testing.T, perms int64) handlerEnv {
	t.Helper()
	gin.SetMode(gin.TestMode)
	files, dir := proofStore(t)
	e := newEnv(fakePerms{srv + "/ana": perms, srv + "/" + target: permission.SendMessages}, fakeRequests{
		pending: map[string]bool{srv + "/" + target: true},
		byID:    map[string]string{reqID: srv + "/" + target},
	})
	e.svc.files = files
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(e.svc, files, roomy(true)), func(c *gin.Context) { c.Set("userID", "ana") })
	return handlerEnv{env: e, router: r, dir: dir}
}

func (h handlerEnv) do(req *http.Request) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.router.ServeHTTP(w, req)
	return w
}

func reportRequest(t *testing.T, path, data string, proofs ...[]byte) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	w.WriteField("data", data)
	for _, p := range proofs {
		dst, _ := w.CreateFormFile("proof", "prova.png")
		dst.Write(p)
	}
	w.Close()
	req := httptest.NewRequest(http.MethodPost, "/api"+path, &buf)
	req.Header.Set("Content-Type", w.FormDataContentType())
	return req
}

func wantStatus(t *testing.T, w *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if w.Code != status {
		t.Fatalf("status = %d, quer %d (body %s)", w.Code, status, w.Body.String())
	}
	if code != "" && !strings.Contains(w.Body.String(), `"code":"`+code+`"`) {
		t.Fatalf("body = %s, quer code %q", w.Body.String(), code)
	}
}

const banPath = "/servers/" + srv + "/conduta/bans"

func TestHandlerBanirPorMaConduta(t *testing.T) {
	h := newHandlerEnv(t, permission.BanMembers)
	w := h.do(reportRequest(t, banPath, `{"user_id":"`+target+`","reason":"spam"}`, pngBytes, pngBytes))
	wantStatus(t, w, http.StatusCreated, "")
	if len(h.store.created) != 1 || len(h.store.created[0].ProofIDs) != 2 || len(h.mod.bans) != 1 {
		t.Fatalf("gravado = %+v, bans = %v", h.store.created, h.mod.bans)
	}
	if n := filesIn(t, h.dir); n != 2 {
		t.Errorf("provas no disco = %d, quer 2", n)
	}
}

func TestHandlerExpulsarPorMaConduta(t *testing.T) {
	h := newHandlerEnv(t, permission.KickMembers)
	w := h.do(reportRequest(t, "/servers/"+srv+"/conduta/kicks", `{"user_id":"`+target+`","reason":"spam"}`, pngBytes))
	wantStatus(t, w, http.StatusCreated, "")
	if len(h.mod.kicks) != 1 {
		t.Fatalf("kicks = %v", h.mod.kicks)
	}
}

func TestHandlerRecusasDoRegistro(t *testing.T) {
	cases := []struct {
		name   string
		perms  int64
		data   string
		proofs [][]byte
		modErr error
		status int
		code   string
	}{
		{"sem permissão", permission.KickMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, nil, http.StatusForbidden, "missing_permission"},
		{"sem prova", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, nil, nil, http.StatusBadRequest, "no_proof"},
		{"sem motivo", permission.BanMembers, `{"user_id":"` + target + `","reason":" "}`, [][]byte{pngBytes}, nil, http.StatusBadRequest, "reason_missing"},
		{"json ruim", permission.BanMembers, `{`, [][]byte{pngBytes}, nil, http.StatusBadRequest, "invalid"},
		{"sem user_id", permission.BanMembers, `{"reason":"x"}`, [][]byte{pngBytes}, nil, http.StatusBadRequest, "invalid"},
		{"não é imagem", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{[]byte("texto")}, nil, http.StatusUnsupportedMediaType, "not_image"},
		{"hierarquia", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, server.ErrCannotActOn, http.StatusForbidden, "role_hierarchy"},
		{"a si mesmo", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, server.ErrCannotTargetSelf, http.StatusBadRequest, "self"},
		{"não é membro", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, server.ErrMemberNotFound, http.StatusNotFound, "member_not_found"},
		{"registro não gravado", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, nil, http.StatusInternalServerError, "record_not_saved"},
		{"falha nossa", permission.BanMembers, `{"user_id":"` + target + `","reason":"x"}`, [][]byte{pngBytes}, io.ErrClosedPipe, http.StatusInternalServerError, "internal"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			h := newHandlerEnv(t, tc.perms)
			h.mod.err = tc.modErr
			if tc.code == "record_not_saved" {
				h.store.createErr = io.ErrClosedPipe
			}
			w := h.do(reportRequest(t, banPath, tc.data, tc.proofs...))
			wantStatus(t, w, tc.status, tc.code)
			if len(h.store.created) != 0 {
				t.Error("recusado não grava registro")
			}
			if n := filesIn(t, h.dir); n != 0 {
				t.Errorf("sobraram %d provas no disco", n)
			}
		})
	}
}

func TestHandlerRegistroNaoMultipart(t *testing.T) {
	h := newHandlerEnv(t, permission.BanMembers)
	req := httptest.NewRequest(http.MethodPost, "/api"+banPath, strings.NewReader(`{}`))
	req.Header.Set("Content-Type", "application/json")
	wantStatus(t, h.do(req), http.StatusBadRequest, "invalid")
}

func TestHandlerServidorInvalido(t *testing.T) {
	h := newHandlerEnv(t, permission.BanMembers)
	wantStatus(t, h.do(httptest.NewRequest(http.MethodGet, "/api/servers/xx/conduta", nil)), http.StatusBadRequest, "invalid")
}

func TestHandlerListaERetira(t *testing.T) {
	h := newHandlerEnv(t, permission.BanMembers)
	h.store.records[recID] = &Record{ID: recID, ServerID: srv, Action: ActionBan}
	w := h.do(httptest.NewRequest(http.MethodGet, "/api/servers/"+srv+"/conduta", nil))
	wantStatus(t, w, http.StatusOK, "")
	if strings.TrimSpace(w.Body.String()) != "[]" {
		t.Fatalf("lista vazia = %s", w.Body.String())
	}
	w = h.do(httptest.NewRequest(http.MethodDelete, "/api/servers/"+srv+"/conduta/"+recID, nil))
	wantStatus(t, w, http.StatusNoContent, "")
	w = h.do(httptest.NewRequest(http.MethodDelete, "/api/servers/"+srv+"/conduta/"+target, nil))
	wantStatus(t, w, http.StatusNotFound, "not_found")
	w = h.do(httptest.NewRequest(http.MethodDelete, "/api/servers/"+srv+"/conduta/abc", nil))
	wantStatus(t, w, http.StatusNotFound, "not_found")
}

func TestHandlerHistoricoDoPedido(t *testing.T) {
	h := newHandlerEnv(t, permission.Administrator)
	h.store.history = []HistoryEntry{{ID: recID, ServerName: "Turma", ProofIDs: []string{proof}}}
	w := h.do(httptest.NewRequest(http.MethodGet, "/api/servers/"+srv+"/join-requests/"+reqID+"/conduta", nil))
	wantStatus(t, w, http.StatusOK, "")
	var got []HistoryEntry
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil || len(got) != 1 || got[0].ServerName != "Turma" {
		t.Fatalf("histórico = %s", w.Body.String())
	}
	w = h.do(httptest.NewRequest(http.MethodGet, "/api/servers/"+srv+"/join-requests/"+target+"/conduta", nil))
	wantStatus(t, w, http.StatusNotFound, "not_found")

	manager := newHandlerEnv(t, permission.ManageServer)
	wantStatus(t, manager.do(httptest.NewRequest(http.MethodGet, "/api/servers/"+srv+"/join-requests/"+reqID+"/conduta", nil)), http.StatusForbidden, "missing_permission")
}

func TestHandlerProvaSoComChecagem(t *testing.T) {
	h := newHandlerEnv(t, permission.Administrator)
	if err := os.WriteFile(filepath.Join(h.dir, proof), pngBytes, 0o600); err != nil {
		t.Fatal(err)
	}
	path := "/api/servers/" + srv + "/conduta/provas/" + proof
	w := h.do(httptest.NewRequest(http.MethodGet, path, nil))
	wantStatus(t, w, http.StatusNotFound, "not_found") // sem dono no banco

	h.store.owners[proof] = &ProofOwner{RecordID: recID, UserID: target, ServerID: "outro"}
	w = h.do(httptest.NewRequest(http.MethodGet, path, nil))
	wantStatus(t, w, http.StatusOK, "")
	if ct := w.Header().Get("Content-Type"); ct != "image/png" || !strings.Contains(w.Header().Get("Cache-Control"), "no-store") {
		t.Fatalf("Content-Type = %q, Cache-Control = %q", ct, w.Header().Get("Cache-Control"))
	}
	if !bytes.Equal(w.Body.Bytes(), pngBytes) {
		t.Fatal("corpo diferente da imagem")
	}

	os.Remove(filepath.Join(h.dir, proof))
	wantStatus(t, h.do(httptest.NewRequest(http.MethodGet, path, nil)), http.StatusNotFound, "not_found")

	manager := newHandlerEnv(t, permission.ManageServer)
	if err := os.WriteFile(filepath.Join(manager.dir, proof), pngBytes, 0o600); err != nil {
		t.Fatal(err)
	}
	manager.store.owners[proof] = &ProofOwner{RecordID: recID, UserID: target, ServerID: "outro"}
	wantStatus(t, manager.do(httptest.NewRequest(http.MethodGet, path, nil)), http.StatusNotFound, "not_found")
}
