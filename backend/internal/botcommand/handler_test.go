package botcommand

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type owners struct{}

func (owners) Owned(_ context.Context, userID, botID string) (botapp.Bot, error) {
	if userID != "ana" || botID != "b1" {
		return botapp.Bot{}, botapp.ErrNotFound
	}
	return botapp.Bot{PublicBot: botapp.PublicBot{ID: "b1"}}, nil
}

func TestRotasDosComandos(t *testing.T) {
	gin.SetMode(gin.TestMode)
	w, s := newWorld()
	r := gin.New()
	api := r.Group("", func(c *gin.Context) { c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 200) })
	Routes(api, NewHandler(s, owners{}), func(c *gin.Context) {
		who := c.GetHeader("X-Quem")
		c.Set(authctx.UserIDKey, who)
		if strings.HasPrefix(who, "b") {
			authctx.SetCredential(c, authctx.Credential{Kind: authctx.Bot})
		}
	})
	const list = `[{"name":"ola","description":"Diz oi"}]`
	tests := []struct {
		name, who, method, path, body string
		status                        int
		want                          string
	}{
		{"o bot registra", "b1", "PUT", "/bots/@me/commands", list, 200, `"name":"ola"`},
		{"o bot lê", "b1", "GET", "/bots/@me/commands", "", 200, `"name":"ola"`},
		{"pessoa não é o bot", "ana", "PUT", "/bots/@me/commands", list, 403, "bot_only"},
		{"lista inválida", "b1", "PUT", "/bots/@me/commands", `[{"name":"X"}]`, 400, `"path":"commands[0].name"`},
		{"corpo gigante", "b1", "PUT", "/bots/@me/commands", strings.Repeat(" ", 300), 413, "too_large"},
		{"a dona registra", "ana", "PUT", "/bots/b1/commands", list, 200, `"name":"ola"`},
		{"a dona lê", "ana", "GET", "/bots/b1/commands", "", 200, `"name":"ola"`},
		{"o bot de outra pessoa", "leitor", "GET", "/bots/b1/commands", "", 404, "bot_not_found"},
		{"trocar o de outra pessoa", "leitor", "PUT", "/bots/b1/commands", list, 404, "bot_not_found"},
		{"no canal", "ana", "GET", "/channels/c1/commands", "", 200, `{"bots":[{"id":"b1"`},
		{"na DM", "ana", "GET", "/conversations/d1/commands", "", 200, `{"bots":[{"id":"b2"`},
		{"quem não vê o canal", "estranho", "GET", "/channels/c1/commands", "", 404, "channel_not_found"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(tt.method, tt.path, strings.NewReader(tt.body))
			req.Header.Set("X-Quem", tt.who)
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			if rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.want) {
				t.Errorf("= %d %s", rec.Code, rec.Body)
			}
		})
	}
	w.fail = errors.New("banco")
	req := httptest.NewRequest("GET", "/bots/@me/commands", nil)
	req.Header.Set("X-Quem", "b1")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != 500 || strings.Contains(rec.Body.String(), "banco") {
		t.Errorf("banco fora = %d %s", rec.Code, rec.Body)
	}
}

func TestRespondRoomErrorDizPorQue(t *testing.T) {
	for err, want := range map[error]string{
		message.ErrAgeRestricted: "age_restricted", message.ErrBlocked: "blocked", message.ErrCannotMessage: "cannot_message",
		errors.Join(message.ErrNoRoomAccess, permission.ErrRulesPending): "rules_pending", message.ErrNoRoomAccess: "missing_permission",
	} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		RespondRoomError(c, err)
		if !strings.Contains(rec.Body.String(), `"code":"`+want+`"`) || strings.Contains(rec.Body.String(), `"error":""`) {
			t.Errorf("%v = %s", err, rec.Body)
		}
	}
}
