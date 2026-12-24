package message

import (
	"net/http/httptest"
	"slices"
	"testing"
	"time"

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

func TestListaParaBotSemTemporariaNemVisualizacaoUnica(t *testing.T) {
	channel, conversation, soon := "c1", "d1", time.Now().Add(time.Hour)
	list := []Message{
		{ID: "comum", ChannelID: &channel},
		{ID: "temporaria", ChannelID: &channel, ExpiresAt: &soon},
		{ID: "unica", ChannelID: &channel, ViewOnce: &ViewOnceMedia{}},
		{ID: "temporaria-dm", ConversationID: &conversation, ExpiresAt: &soon},
		{ID: "unica-dm", ConversationID: &conversation, ViewOnce: &ViewOnceMedia{}},
	}
	ids := func(kind authctx.Kind) (got []string) {
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		authctx.SetCredential(c, authctx.Credential{Kind: kind, ReadsMessages: true})
		for _, m := range listForCaller(c, list, func(m Message) Message { return m }) {
			got = append(got, m.ID)
		}
		return got
	}
	if got := ids(authctx.Bot); !slices.Equal(got, []string{"comum", "temporaria-dm"}) {
		t.Errorf("bot vê %v", got)
	}
	if got := ids(authctx.Personal); len(got) != len(list) {
		t.Errorf("a pessoa vê %v", got)
	}
}
