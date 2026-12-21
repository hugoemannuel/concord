package message

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

func gatedPerms(refused *[]string) *permission.Service {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithMember("ana").WithUnaccepted("ana").WithMember("bia").
		WithChannel("geral", permission.ChannelText).
		WithTopic("topico", "geral", false).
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
	// Dentro de um tópico (ou post de fórum) vale o mesmo: a permissão é a do canal pai.
	for _, tc := range slices.Clone(cases) {
		tc.name, tc.path = tc.name+" no tópico", strings.Replace(tc.path, "/geral/", "/topico/", 1)
		cases = append(cases, tc)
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

func TestOutroParticipanteEErroDaDM(t *testing.T) {
	conv := &conversation.Conversation{UserAID: "ana", UserBID: "bia"}
	if otherParticipant(conv, "ana") != "bia" || otherParticipant(conv, "bia") != "ana" {
		t.Error("otherParticipant devolve a outra pessoa")
	}
	if directMessageError(friendship.ErrBlocked) != ErrBlocked || directMessageError(errors.New("x")) != ErrCannotMessage {
		t.Error("bloqueio tem erro próprio; o resto é não poder mandar DM")
	}
	if _, err := (&ServiceRoomAccess{}).directParticipants(context.Background(), "ana", bot.SalinhaBotID); err != ErrBotConversation {
		t.Errorf("DM com bot = %v", err)
	}
}

// Digitar e anexar passam pela mesma recusa.
func TestWriteParticipantsNoCanal(t *testing.T) {
	var refused []string
	access := &ServiceRoomAccess{perms: gatedPerms(&refused)}
	if err := access.CanWrite(context.Background(), Room{ChannelID: "geral"}, "ana"); !errors.Is(err, permission.ErrRulesPending) {
		t.Errorf("sem o aceite: %v", err)
	}
	if err := access.CanWrite(context.Background(), Room{ChannelID: "geral"}, "bia"); err != nil {
		t.Errorf("com o aceite: %v", err)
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
