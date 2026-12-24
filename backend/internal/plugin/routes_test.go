package plugin

import (
	"net/http"
	"strings"
	"testing"
)

const base = "/servers/" + srvID + "/plugins/" + plgID

func TestHandlerErrorsOfNewRoutes(t *testing.T) {
	draft := &fakeStore{plugin: hosted("autor", StatusDraft)}
	casos := []struct {
		nome, quem, method, path, body string
		status                         int
		code                           string
	}{
		{"ver o que não é meu", "u1", "GET", "/plugins/" + plgID, "", 404, "not_found"},
		{"publicar no de outro", "u1", "POST", "/plugins/" + plgID + "/versions", `{"name":"a","description":"b","html":"c"}`, 404, "not_found"},
		{"apagar o de outro", "u1", "DELETE", "/plugins/" + plgID, "", 404, "not_found"},
		{"versão que não é número", "autor", "GET", "/plugins/" + plgID + "/versions/abc", "", 404, "not_found"},
		{"versões do de outro", "u1", "GET", "/plugins/" + plgID + "/versions", "", 404, "not_found"},
		{"fila sem ser do time", "u1", "GET", "/plugins/review", "", 403, "forbidden"},
		{"busca sem ser do time", "u1", "GET", "/plugins/review/search?q=a", "", 403, "forbidden"},
		{"revisar sem ser do time", "autor", "PATCH", "/plugins/" + plgID + "/review", `{"status":"approved"}`, 403, "forbidden"},
		{"resolver sem ser do time", "u1", "POST", "/plugins/" + plgID + "/reports/resolve", "", 403, "forbidden"},
		{"denunciar o que não vejo", "u1", "POST", "/plugins/" + plgID + "/reports", `{"reason":"golpe"}`, 404, "not_found"},
		{"link sem dizer o quê", "autor", "PATCH", "/plugins/" + plgID, `{}`, 400, "invalid_body"},
		{"ler sem permissão aceita", "u1", "GET", base + "/storage/a", "", 403, "storage_denied"},
		{"gravar sem permissão aceita", "u1", "PUT", base + "/storage/a", `{"value":1}`, 403, "storage_denied"},
		{"corpo gigante", "u1", "PUT", base + "/storage/a", `{"value":"` + strings.Repeat("a", maxStorageBody) + `"}`, 400, "invalid_body"},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			wantError(t, do(newRouterAs(draft, nil, c.quem), c.method, c.path, c.body), c.status, c.code)
		})
	}
	if len(draft.did) != 0 {
		t.Fatalf("mexeu no plugin: %v", draft.did)
	}
}

func TestHandlerHappyPaths(t *testing.T) {
	st := &fakeStore{plugin: hosted("autor", StatusDraft), allowed: true, sees: true, entry: Entry{Value: []byte(`{"a":1}`), Version: 2}}
	casos := []struct {
		quem, method, path, body string
		status                   int
		contem                   string
	}{
		{"autor", "GET", "/plugins/mine", "", 200, "[]"},
		{"autor", "GET", "/plugins/" + plgID, "", 200, `"source":"hosted"`},
		{"autor", "PATCH", "/plugins/" + plgID, `{"link_enabled":false}`, 200, "draft"},
		{"autor", "POST", "/plugins/" + plgID + "/versions", `{"name":"a","description":"b","html":"c"}`, 201, plgID},
		{"autor", "GET", "/plugins/" + plgID + "/versions", "", 200, "[]"},
		{"autor", "GET", "/plugins/" + plgID + "/versions/2", "", 200, `"version":2`},
		{"autor", "POST", "/plugins/" + plgID + "/listing", "", 200, plgID},
		{"autor", "DELETE", "/plugins/" + plgID + "/listing", "", 200, plgID},
		{"tech", "GET", "/plugins/review", "", 200, `{"pending":[],"reports":[]}`},
		{"tech", "GET", "/plugins/review/search?q=x", "", 200, "[]"},
		{"u1", "POST", "/plugins/" + plgID + "/reports", `{"reason":"golpe"}`, 204, ""},
		{"tech", "POST", "/plugins/" + plgID + "/reports/resolve", "", 204, ""},
		{"u1", "GET", base + "/storage/a?scope=me", "", 200, `{"value":{"a":1},"version":2}`},
		{"u1", "PUT", base + "/storage/a", `{"value":[1],"if_version":0}`, 200, `{"version":1}`},
		{"u1", "DELETE", base + "/storage/a", "", 204, ""},
		{"autor", "DELETE", "/plugins/" + plgID, "", 204, ""},
	}
	for _, c := range casos {
		w := do(newRouterAs(st, nil, c.quem), c.method, c.path, c.body)
		if w.Code != c.status || !strings.Contains(w.Body.String(), c.contem) {
			t.Errorf("%s %s: %d %s", c.method, c.path, w.Code, w.Body)
		}
	}
	if st.lastSlot.Personal || st.lastWrite.IfVersion == nil {
		t.Errorf("gravação: %+v %+v", st.lastSlot, st.lastWrite)
	}
}

func TestStorageWriteIsRateLimited(t *testing.T) {
	r := newRouter(&fakeStore{allowed: true}, nil)
	for i := range 90 {
		if w := do(r, "PUT", base+"/storage/a", `{"value":1}`); w.Code != 200 {
			t.Fatalf("%dª: %d", i+1, w.Code)
		}
	}
	w := do(r, "PUT", base+"/storage/a", `{"value":1}`)
	if w.Code != http.StatusTooManyRequests || w.Header().Get("Retry-After") == "" {
		t.Fatalf("%d %v", w.Code, w.Header())
	}
}
