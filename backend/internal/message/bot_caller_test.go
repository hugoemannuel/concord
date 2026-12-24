package message

import (
	"net/http/httptest"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

func TestBotSemLeituraNaoVeOTextoQueRespondeu(t *testing.T) {
	channel, conversation := "c1", "d1"
	reply := func() *Message {
		return &Message{ChannelID: &channel, Content: "oi", ReplyTo: &ReplyPreview{ID: "m1", AuthorID: "ana", Content: "segredo"}}
	}
	for name, tt := range map[string]struct {
		cred   authctx.Credential
		msg    *Message
		author string
		want   string
	}{
		"sessão do app":       {authctx.Credential{Kind: authctx.Session, ReadsMessages: true}, reply(), "ana", "segredo"},
		"bot que lê":          {authctx.Credential{Kind: authctx.Bot, ReadsMessages: true}, reply(), "ana", "segredo"},
		"bot que não lê":      {authctx.Credential{Kind: authctx.Bot}, reply(), "ana", ""},
		"resposta a si":       {authctx.Credential{Kind: authctx.Bot}, reply(), "bot", "segredo"},
		"na DM ele sempre lê": {authctx.Credential{Kind: authctx.Bot}, &Message{ConversationID: &conversation, ReplyTo: &ReplyPreview{Content: "segredo"}}, "", "segredo"},
	} {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Set(authctx.UserIDKey, "bot")
		authctx.SetCredential(c, tt.cred)
		if tt.author != "" {
			tt.msg.ReplyTo.AuthorID = tt.author
		}
		if got := forCaller(c, tt.msg); got.ReplyTo.Content != tt.want {
			t.Errorf("%s: prévia %q; quer %q", name, got.ReplyTo.Content, tt.want)
		}
		if tt.msg.ReplyTo.Content != "segredo" {
			t.Errorf("%s: mudou a mensagem original, que ainda vai ser publicada", name)
		}
	}
	if msg := (&Message{ChannelID: &channel}); forCaller(nil, msg) != msg {
		t.Error("sem resposta, nada a tirar")
	}
}
