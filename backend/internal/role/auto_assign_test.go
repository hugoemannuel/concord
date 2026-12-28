package role

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func setupAutoAssign() (*Service, *fakeStore) {
	s, f, _ := setup()
	botID := "bot-1"
	f.snap.Roles["bots"] = Role{ID: "bots", ServerID: "s1", Name: permission.BotsRoleName, Position: 1, Hoist: true, IsSystem: true}
	f.snap.Roles["bot_role"] = Role{ID: "bot_role", ServerID: "s1", Name: "BotHelper", Position: 2, BotID: &botID}
	return s, f
}

func TestAutoAssignCreateAndUpdateByOwnerAndAdmin(t *testing.T) {
	s, f := setupAutoAssign()

	created, err := s.Create(ctx, "s1", "dono", Input{Name: ptr("Membro"), AutoAssign: ptr(true)})
	if err != nil || !created.AutoAssign {
		t.Fatalf("dono criar auto_assign: role = %+v, err = %v", created, err)
	}
	if _, err := s.Update(ctx, "s1", "chefe", created.ID, Input{AutoAssign: ptr(false)}); err != nil {
		t.Fatalf("admin desligar auto_assign: %v", err)
	}
	if f.snap.Roles[created.ID].AutoAssign {
		t.Fatal("esperava auto_assign = false")
	}
	if _, err := s.Update(ctx, "s1", "chefe", created.ID, Input{AutoAssign: ptr(true)}); err != nil {
		t.Fatalf("admin ligar auto_assign: %v", err)
	}
	if _, err := s.Update(ctx, "s1", "chefe", "admin", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrRoleHierarchy) {
		t.Fatalf("admin mexer em cargo da própria posição: err = %v, quer ErrRoleHierarchy", err)
	}
}

func TestAutoAssignRequiresAdmin(t *testing.T) {
	s, f := setupAutoAssign()

	if _, err := s.Create(ctx, "s1", "gerente", Input{Name: ptr("Membro"), AutoAssign: ptr(true)}); !errors.Is(err, ErrAutoAssignAdminOnly) {
		t.Fatalf("gerente criar auto_assign=true: err = %v, quer ErrAutoAssignAdminOnly", err)
	}
	if _, err := s.Create(ctx, "s1", "gerente", Input{Name: ptr("Membro"), AutoAssign: ptr(false)}); err != nil {
		t.Fatalf("gerente criar auto_assign=false: %v", err)
	}
	if _, err := s.Update(ctx, "s1", "gerente", "vip", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrAutoAssignAdminOnly) {
		t.Fatalf("gerente ligar auto_assign: err = %v, quer ErrAutoAssignAdminOnly", err)
	}

	auto, err := s.Create(ctx, "s1", "dono", Input{Name: ptr("Novato"), AutoAssign: ptr(true)})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Update(ctx, "s1", "gerente", auto.ID, Input{AutoAssign: ptr(false)}); !errors.Is(err, ErrAutoAssignAdminOnly) {
		t.Fatalf("gerente desligar auto_assign: err = %v, quer ErrAutoAssignAdminOnly", err)
	}
	// Editar outros campos sem mudar auto_assign continua liberado.
	if _, err := s.Update(ctx, "s1", "gerente", auto.ID, Input{Name: ptr("Recém-chegado")}); err != nil {
		t.Fatalf("gerente renomear cargo automático: %v", err)
	}
	if _, err := s.Update(ctx, "s1", "gerente", auto.ID, Input{AutoAssign: ptr(true), Name: ptr("Calouro")}); err != nil {
		t.Fatalf("gerente mandar auto_assign igual: %v", err)
	}
	if !f.snap.Roles[auto.ID].AutoAssign || f.snap.Roles[auto.ID].Name != "Calouro" {
		t.Fatalf("estado inesperado: %+v", f.snap.Roles[auto.ID])
	}
}

func TestAutoAssignMutualExclusionWithAdminAndSpecialRoles(t *testing.T) {
	s, f := setupAutoAssign()

	if _, err := s.Create(ctx, "s1", "dono", Input{Name: ptr("AdminAuto"), Permissions: ptr(permission.Administrator), AutoAssign: ptr(true)}); !errors.Is(err, ErrAutoAssignAdminRole) {
		t.Fatalf("criar com admin + auto_assign: err = %v", err)
	}
	if _, err := s.Update(ctx, "s1", "dono", "admin", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrAutoAssignAdminRole) {
		t.Fatalf("ligar auto_assign em cargo admin: err = %v", err)
	}
	auto, err := s.Create(ctx, "s1", "dono", Input{Name: ptr("Novato"), AutoAssign: ptr(true)})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Update(ctx, "s1", "dono", auto.ID, Input{Permissions: ptr(permission.Administrator)}); !errors.Is(err, ErrAutoAssignAdminRole) {
		t.Fatalf("ligar admin em cargo automático: err = %v", err)
	}
	// Desligar auto_assign e ligar admin na mesma edição é permitido.
	if _, err := s.Update(ctx, "s1", "dono", auto.ID, Input{AutoAssign: ptr(false), Permissions: ptr(permission.Administrator)}); err != nil {
		t.Fatalf("desligar auto_assign e ligar admin juntos: %v", err)
	}
	if f.snap.Roles[auto.ID].AutoAssign || !permission.Has(f.snap.Roles[auto.ID].Permissions, permission.Administrator) {
		t.Fatalf("estado final inesperado: %+v", f.snap.Roles[auto.ID])
	}

	if _, err := s.Update(ctx, "s1", "dono", "everyone", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrEveryoneRole) {
		t.Fatalf("@everyone: err = %v, quer ErrEveryoneRole", err)
	}
	if _, err := s.Update(ctx, "s1", "dono", "bots", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrBotRole) {
		t.Fatalf("Bots: err = %v, quer ErrBotRole", err)
	}
	if _, err := s.Update(ctx, "s1", "dono", "bot_role", Input{AutoAssign: ptr(true)}); !errors.Is(err, ErrManagedRole) {
		t.Fatalf("cargo de bot: err = %v, quer ErrManagedRole", err)
	}
}

func TestAutoAssignAudit(t *testing.T) {
	s, _, log := setupAudit()
	created, err := s.Create(ctx, "s1", "dono", Input{Name: ptr("Novato"), AutoAssign: ptr(true)})
	if err != nil {
		t.Fatal(err)
	}
	e, _ := log.Last()
	wantCreate := []audit.Change{
		{Field: "name", Before: "", After: "Novato"},
		{Field: "auto_assign", Before: false, After: true},
	}
	if !reflect.DeepEqual(e.Changes, wantCreate) {
		t.Fatalf("audit criar: got %+v, want %+v", e.Changes, wantCreate)
	}
	if _, err := s.Update(ctx, "s1", "dono", created.ID, Input{AutoAssign: ptr(false)}); err != nil {
		t.Fatal(err)
	}
	e, _ = log.Last()
	wantUpdate := []audit.Change{{Field: "auto_assign", Before: true, After: false}}
	if !reflect.DeepEqual(e.Changes, wantUpdate) {
		t.Fatalf("audit editar: got %+v, want %+v", e.Changes, wantUpdate)
	}
}

func TestAutoAssignHandlerStatusAndCodes(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := []struct {
		name   string
		user   string
		method string
		path   string
		body   string
		status int
		code   string
	}{
		{"gerente cria auto_assign", "gerente", http.MethodPost, "/roles", `{"name":"x","auto_assign":true}`, http.StatusForbidden, "auto_assign_admin_only"},
		{"gerente liga auto_assign", "gerente", http.MethodPatch, "/roles/vip", `{"auto_assign":true}`, http.StatusForbidden, "auto_assign_admin_only"},
		{"dono liga em cargo admin", "dono", http.MethodPatch, "/roles/admin", `{"auto_assign":true}`, http.StatusBadRequest, "auto_assign_admin_role"},
		{"dono cria cargo auto_assign", "dono", http.MethodPost, "/roles", `{"name":"Novato","auto_assign":true}`, http.StatusCreated, ""},
	}
	for _, tc := range cases {
		w := request(t, tc.user, tc.method, tc.path, tc.body)
		if w.Code != tc.status {
			t.Errorf("%s: status = %d (%s), want %d", tc.name, w.Code, w.Body.String(), tc.status)
			continue
		}
		if code := errorCode(t, w); code != tc.code {
			t.Errorf("%s: code = %q, want %q", tc.name, code, tc.code)
		}
	}

	w := request(t, "dono", http.MethodPost, "/roles", `{"name":"Novato","auto_assign":true}`)
	var created Role
	if err := json.Unmarshal(w.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}
	if !created.AutoAssign {
		t.Fatalf("esperava auto_assign=true na resposta JSON: %s", w.Body.String())
	}

	f, rec := newFake(), &recorder{}
	botID := "bot-1"
	f.snap.Roles["bot_role"] = Role{ID: "bot_role", ServerID: "s1", Name: "Bot", Position: 1, BotID: &botID}
	router := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "dono"); c.Next() }
	RoleRoutes(router.Group("/api"), RoleHandler(newService(f, f, rec)), auth)
	req := httptest.NewRequest(http.MethodPatch, "/api/servers/s1/roles/bot_role", strings.NewReader(`{"auto_assign":true}`))
	req.Header.Set("Content-Type", "application/json")
	rw := httptest.NewRecorder()
	router.ServeHTTP(rw, req)
	if rw.Code != http.StatusForbidden || errorCode(t, rw) != "managed_role" {
		t.Fatalf("cargo de bot: status=%d code=%q", rw.Code, errorCode(t, rw))
	}
}
