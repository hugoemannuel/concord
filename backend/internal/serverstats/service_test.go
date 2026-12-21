package serverstats

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

const serverID = "7b0f9a52-6c0e-4c47-8a63-0d4c6f1f0a11"

type fakeReportStore struct {
	visible []string
	days    int
	err     error
}

func (f *fakeReportStore) Window(_ context.Context, _ string, days int) (window, error) {
	f.days = days
	return newWindow(days, closed, date("2026-01-10")), f.err
}

func (f *fakeReportStore) Load(_ context.Context, _ string, _ window, visible []string) (reportData, error) {
	slices.Sort(visible)
	f.visible = visible
	return reportData{Members: 3, Channels: []ChannelUse{}}, nil
}

// testPerms: a dona vê tudo; gil gerencia o servidor, mas não vê "diretoria";
// bia é membro comum.
func testPerms() *permission.Service {
	snap := permission.NewSnapshot(serverID, "dona", permission.ViewChannel).
		WithRole("gerente", 1, permission.ManageServer).
		WithMember("dona").WithMember("gil", "gerente").WithMember("bia").
		WithChannel("geral", permission.ChannelText).
		WithChannel("diretoria", permission.ChannelText, permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel})
	return permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{serverID: snap}})
}

func get(t *testing.T, store *fakeReportStore, userID, path string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set(authctx.UserIDKey, userID) }
	Routes(r.Group(""), NewHandler(NewService(store, testPerms())), auth)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
	return w
}

func TestSoQuemGerenciaOServidorEComPeriodoValido(t *testing.T) {
	path := "/servers/" + serverID + "/stats"
	tests := []struct {
		name, user, path string
		storeErr         error
		status           int
	}{
		{"dona", "dona", path + "?days=7", nil, 200},
		{"cargo com Gerenciar servidor", "gil", path + "?days=90", nil, 200},
		{"membro comum", "bia", path + "?days=7", nil, 403},
		{"quem não é do servidor", "zeca", path + "?days=7", nil, 403},
		{"sem sessão", "", path, nil, 401},
		{"período que não existe", "dona", path + "?days=365", nil, 400},
		{"período em texto", "dona", path + "?days=tudo", nil, 400},
		{"id que não é de servidor", "dona", "/servers/abc/stats", nil, 400},
		{"servidor apagado agora", "dona", path, ErrServerNotFound, 404},
		{"banco fora", "dona", path, errors.New("x"), 500},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if w := get(t, &fakeReportStore{err: tt.storeErr}, tt.user, tt.path); w.Code != tt.status {
				t.Errorf("status = %d (%s), quer %d", w.Code, w.Body, tt.status)
			}
		})
	}
}

func TestSoOsCanaisQueQuemPediuVe(t *testing.T) {
	for user, want := range map[string][]string{"dona": {"diretoria", "geral"}, "gil": {"geral"}} {
		store := &fakeReportStore{}
		get(t, store, user, "/servers/"+serverID+"/stats")
		if !reflect.DeepEqual(store.visible, want) || store.days != 30 {
			t.Errorf("%s: canais = %v em %d dias, quer %v em 30", user, store.visible, store.days, want)
		}
	}
}

func TestRespostaNaoTemNinguem(t *testing.T) {
	w := get(t, &fakeReportStore{}, "dona", "/servers/"+serverID+"/stats?days=7")
	var body map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body["min_people"] != 5.0 || strings.Contains(w.Body.String(), "user") {
		t.Errorf("resposta = %s", w.Body)
	}
}
