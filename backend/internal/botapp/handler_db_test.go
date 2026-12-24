package botapp

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// fakeImages finge o upload do perfil: a URL já vem pronta.
type fakeImages struct{ removed []string }

func (f *fakeImages) UploadImage(c *gin.Context, apply user.ImageApply) {
	url := "/api/profile-media/nova"
	if old, ok := apply(c.Request.Context(), "", &url); ok {
		f.RemoveMediaURL(old)
	}
}

func (f *fakeImages) RemoveMediaURL(url *string) {
	if url != nil {
		f.removed = append(f.removed, *url)
	}
}

// As rotas inteiras: quem chama vai em X-User e o tipo de token, em X-Kind.
func TestDBRotasDosBots(t *testing.T) {
	e := newEnv(t)
	gin.SetMode(gin.TestMode)
	images := &fakeImages{}
	router := gin.New()
	auth := func(c *gin.Context) {
		c.Set(authctx.UserIDKey, c.GetHeader("X-User"))
		if kind := c.GetHeader("X-Kind"); kind != "" {
			authctx.SetCredential(c, authctx.Credential{Kind: authctx.Kind(kind), Scopes: []string{apicredential.ScopeServersManage}})
		}
	}
	Routes(router.Group("/api"), NewHandler(e.bots, e.listings, e.installer, images), auth, func(*gin.Context) {})
	call := func(who, kind, method, path, body string) (int, string) {
		req := httptest.NewRequest(method, "/api"+path, strings.NewReader(body))
		req.Header.Set("X-User", who)
		req.Header.Set("X-Kind", kind)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec.Code, rec.Body.String()
	}
	bot, _ := e.bot(e.owner, "Rotas", true)
	serverID := e.server(e.owner)
	own, install := "/bots/"+bot.ID, "/servers/"+serverID+"/bots/"+bot.ID
	me, session := string(authctx.Bot), ""

	for _, tt := range []struct {
		who, kind, method, path, body string
		status                        int
		want                          string
	}{
		{e.owner, session, "POST", "/bots", `{"name":"Novo"}`, 201, `"token":"sb_`},
		{e.owner, session, "POST", "/bots", `{"name":"Maestro"}`, 400, "reserved_name"},
		{e.owner, session, "POST", "/bots", `{`, 400, "invalid_body"},
		{e.owner, session, "GET", "/bots", "", 200, bot.ID},
		{e.team, session, "GET", own, "", 200, `"name":"Rotas"`},
		{e.team, session, "PATCH", own, `{}`, 404, "bot_not_found"},
		{e.owner, session, "PATCH", own, `{"description":"Rola dados"}`, 200, "Rola dados"},
		{e.owner, session, "POST", own + "/token", "", 200, "sb_"},
		{e.owner, session, "POST", own + "/avatar", "", 200, "profile-media/nova"},
		{e.owner, session, "DELETE", own + "/avatar", "", 200, `"avatar_url":null`},
		{e.team, session, "POST", own + "/banner", "", 404, "bot_not_found"},
		{e.team, session, "DELETE", own + "/banner", "", 404, "bot_not_found"},
		{e.owner, session, "POST", own + "/listing", "", 200, `"listing":"pending"`},
		{e.owner, session, "PATCH", own + "/listing/review", `{"status":"approved"}`, 403, "forbidden"},
		{e.team, session, "GET", "/bots/directory/pending", "", 200, bot.ID},
		{e.team, session, "PATCH", own + "/listing/review", `{"status":"approved"}`, 200, `"verified":true`},
		{e.team, session, "GET", "/bots/directory?q=rola", "", 200, bot.ID},
		{e.owner, session, "DELETE", own + "/listing", "", 200, `"listing":"none"`},
		{bot.ID, me, "GET", "/bots/@me", "", 200, bot.ID},
		{e.owner, session, "GET", "/bots/@me", "", 403, "bot_only"},
		{bot.ID, me, "PATCH", "/bots/@me", `{"bio":"oi"}`, 200, `"bio":"oi"`},
		{bot.ID, me, "POST", "/bots/@me/banner", "", 200, "profile-media/nova"},
		{e.team, me, "PATCH", "/bots/@me", `{"bio":"oi"}`, 404, "bot_not_found"},
		{e.owner, session, "PUT", install, `{`, 400, "invalid_body"},
		{e.owner, "oauth", "PUT", install, `{"reads_messages":true}`, 403, "missing_scope"},
		{e.owner, "oauth", "PUT", install, `{"permissions":256}`, 200, `"permissions":256`},
		{e.team, session, "PUT", install, `{}`, 403, "not_member"},
		{e.owner, session, "GET", "/servers/" + serverID + "/bots", "", 200, bot.ID},
		{bot.ID, me, "GET", "/bots/@me/servers", "", 200, serverID},
		{e.owner, session, "DELETE", install, "", 204, ""},
		{e.owner, session, "DELETE", own, "", 204, ""},
	} {
		if status, body := call(tt.who, tt.kind, tt.method, tt.path, tt.body); status != tt.status || !strings.Contains(body, tt.want) {
			t.Errorf("%s %s = %d %s; quer %d com %q", tt.method, tt.path, status, body, tt.status, tt.want)
		}
	}
	if len(images.removed) != 1 {
		t.Errorf("imagens apagadas = %v; quer a antiga", images.removed)
	}
}

func TestErrosViramCodigosSemVazarDetalhe(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for err, want := range map[error]string{
		permission.ErrMissingPermission: "missing_permission", server.ErrBanned: "banned", ErrServerFull: "server_bots_full",
		errors.New("senha do banco"): "internal",
	} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		c.Request = httptest.NewRequest(http.MethodGet, "/", nil).WithContext(context.Background())
		respondError(c, err)
		if !strings.Contains(rec.Body.String(), `"code":"`+want+`"`) || strings.Contains(rec.Body.String(), "senha") {
			t.Errorf("%v = %s", err, rec.Body)
		}
	}
}
