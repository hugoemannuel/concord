package message

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func gatedPerms(refused *[]string) *permission.Service {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithMember("ana").WithUnaccepted("ana").WithMember("bia").
		WithChannel("geral", permission.ChannelText).
		WithChannel("avisos", permission.ChannelText,
			permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.SendMessages})
	svc := permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}})
	svc.OnRulesRefused(func(serverID, userID string) { *refused = append(*refused, serverID+"/"+userID) })
	return svc
}

func gatedRouter(perms PermissionChecker, userID string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := &Handler{service: &Service{}, perms: perms}
	MessageRoutes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", userID); c.Next() })
	return r
}

// Escrever, reagir, votar e editar respondem o mesmo motivo a quem não aceitou.
func TestQuemNaoAceitouAsRegrasNaoAgeNoCanal(t *testing.T) {
	cases := []struct{ name, method, path, body string }{
		{"escrever", http.MethodPost, "/api/channels/geral/messages", `{"content":"oi"}`},
		{"reagir", http.MethodPost, "/api/channels/geral/messages/m1/reactions", `{"emoji":"👍"}`},
		{"editar", http.MethodPatch, "/api/channels/geral/messages/m1", `{"content":"oi"}`},
		{"criar enquete", http.MethodPost, "/api/channels/geral/polls", `{"question":"q","answers":[{"text":"a"},{"text":"b"}]}`},
		{"votar", http.MethodPut, "/api/channels/geral/messages/m1/poll/votes", `{"answer_ids":[1]}`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var refused []string
			rec := httptest.NewRecorder()
			req := httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.body))
			req.Header.Set("Content-Type", "application/json")
			gatedRouter(gatedPerms(&refused), "ana").ServeHTTP(rec, req)
			if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), `"rules_pending"`) {
				t.Fatalf("status %d body %s; quero 403 rules_pending", rec.Code, rec.Body)
			}
			if len(refused) != 1 {
				t.Errorf("avisados = %v, quer só a ana", refused)
			}
		})
	}
}

func TestChannelWriteAccess(t *testing.T) {
	var refused []string
	perms := gatedPerms(&refused)
	want := permission.ViewChannel | permission.SendMessages
	ctx := context.Background()
	if err := channelWriteAccess(ctx, perms, "geral", "bia", want); err != nil {
		t.Errorf("sem pendência: %v", err)
	}
	if err := channelWriteAccess(ctx, perms, "avisos", "bia", want); !errors.Is(err, ErrNoRoomAccess) || errors.Is(err, permission.ErrRulesPending) {
		t.Errorf("sem permissão comum: %v", err)
	}
	err := channelWriteAccess(ctx, perms, "geral", "ana", want)
	if !errors.Is(err, ErrNoRoomAccess) || !errors.Is(err, permission.ErrRulesPending) {
		t.Errorf("sem o aceite: %v, quer os dois erros", err)
	}
	gin.SetMode(gin.TestMode)
	rec := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(rec)
	respondRoomError(c, err)
	if rec.Code != http.StatusForbidden || !strings.Contains(rec.Body.String(), "rules_pending") {
		t.Errorf("respondRoomError = %d %s", rec.Code, rec.Body)
	}
}
