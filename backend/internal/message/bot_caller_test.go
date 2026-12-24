package message

import (
	"net/http/httptest"
	"strings"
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
	fleeting := func(m *Message) *Message { m.ReplyTo.Fleeting = true; return m }
	for name, tt := range map[string]struct {
		cred   authctx.Credential
		msg    *Message
		author string
		want   string
	}{
		"sessão do app":                  {authctx.Credential{Kind: authctx.Session, ReadsMessages: true}, reply(), "ana", "segredo"},
		"bot que lê":                     {authctx.Credential{Kind: authctx.Bot, ReadsMessages: true}, reply(), "ana", "segredo"},
		"bot que não lê":                 {authctx.Credential{Kind: authctx.Bot}, reply(), "ana", ""},
		"bot que lê, citação passageira": {authctx.Credential{Kind: authctx.Bot, ReadsMessages: true}, fleeting(reply()), "ana", ""},
		"pessoa sem o escopo de ler":     {authctx.Credential{Kind: authctx.OAuth}, reply(), "ana", ""},
		"pessoa sem o escopo, na DM":     {authctx.Credential{Kind: authctx.Personal}, &Message{ConversationID: &conversation, ReplyTo: &ReplyPreview{AuthorID: "ana", Content: "segredo"}}, "", ""},
		"resposta a si":                  {authctx.Credential{Kind: authctx.Bot}, reply(), "bot", "segredo"},
		"na DM ele sempre lê":            {authctx.Credential{Kind: authctx.Bot}, &Message{ConversationID: &conversation, ReplyTo: &ReplyPreview{Content: "segredo"}}, "", "segredo"},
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
}

func TestListaParaBotEsvaziaAsPassageiras(t *testing.T) {
	channel, conversation, soon := "c1", "d1", time.Now().Add(time.Hour)
	seen := func(kind authctx.Kind) string {
		text := func(id, author string) Message {
			return Message{ID: id, AuthorID: author, Content: id, PinnedAt: &soon}
		}
		common, temporary, once, own, direct, directOnce, quoting := text("comum", "ana"), text("temporaria", "ana"), text("unica", "ana"), text("dele", "bot"), text("dm", "ana"), text("unica-dm", "ana"), text("cita", "ana")
		for _, m := range []*Message{&common, &temporary, &once, &own, &quoting} {
			m.ChannelID = &channel
		}
		direct.ConversationID, directOnce.ConversationID = &conversation, &conversation
		temporary.ExpiresAt, own.ExpiresAt, direct.ExpiresAt = &soon, &soon, &soon
		once.ViewOnce, directOnce.ViewOnce = &ViewOnceMedia{}, &ViewOnceMedia{}
		quoting.ReplyTo = &ReplyPreview{AuthorID: "bia", Content: "citada", Fleeting: true}
		list := []Message{common, temporary, once, own, direct, directOnce, quoting}
		c, _ := gin.CreateTestContext(httptest.NewRecorder())
		c.Set(authctx.UserIDKey, "bot")
		authctx.SetCredential(c, authctx.Credential{Kind: kind, ReadsMessages: true})
		got := listForCaller(c, list, func(m *Message) *Message { return m })
		if len(got) != len(list) || got[1].ID != "temporaria" || got[1].ExpiresAt == nil {
			t.Errorf("%s: a paginação furou: %+v", kind, got)
		}
		var texts []string
		for _, m := range got {
			if m.Content != "" {
				texts = append(texts, m.Content)
			}
			if m.ReplyTo != nil && m.ReplyTo.Content != "" {
				texts = append(texts, m.ReplyTo.Content)
			}
		}
		return strings.Join(texts, " ")
	}
	if got := seen(authctx.Bot); got != "comum dele dm cita" {
		t.Errorf("bot vê %q", got)
	}
	if got := seen(authctx.Personal); got != "comum temporaria unica dele dm unica-dm cita citada" {
		t.Errorf("a pessoa vê %q", got)
	}
}

func TestTokenDeMidiaDaAPILevaACredencial(t *testing.T) {
	gin.SetMode(gin.TestMode)
	for name, tt := range map[string]struct {
		cred authctx.Credential
		api  bool
	}{"sessão": {authctx.Credential{Kind: authctx.Session}, false}, "bot": {authctx.Credential{Kind: authctx.Bot, ID: "c1"}, true}} {
		rec := httptest.NewRecorder()
		c, _ := gin.CreateTestContext(rec)
		c.Set(authctx.UserIDKey, "u1")
		authctx.SetCredential(c, tt.cred)
		(&AttachmentHandler{tokens: fakeTokens{}}).MediaToken(c)
		if got := strings.Contains(rec.Body.String(), "api:c1"); got != tt.api {
			t.Errorf("%s: %s", name, rec.Body)
		}
	}
}
