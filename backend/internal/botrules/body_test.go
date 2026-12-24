package botrules

import (
	"context"
	"strings"
	"testing"
	"unicode/utf8"

	"gin-quickstart/backend/internal/richmessage"
)

func TestQuemAMensagemPodeAvisar(t *testing.T) {
	e := newEnv(t)
	x := e.engine.execution(&occurrence{serverID: sala}, nil)
	for template, want := range map[string]struct {
		everyone bool
		roles    string
	}{
		"oi":                                     {false, ""},
		"@all acorda":                            {true, ""},
		"@{opcao.x}":                             {false, ""},
		"@a{opcao.x}ll":                          {false, ""},
		"@here com {opcao.nome}":                 {true, ""},
		"{aleatorio:@all|oi}":                    {true, ""},
		"@suporte-geral, {usuario} pediu ajuda":  {false, staff},
		"{usuario} e {membro.aleatorio}, venham": {false, ""}, // a pessoa se chama como o cargo Bia
	} {
		m, ids := x.mentions(context.Background(), template)
		if !m.Users || m.Everyone != want.everyone || m.Roles != (want.roles != "") || strings.Join(ids, ",") != want.roles {
			t.Errorf("%q = %+v %v", template, m, ids)
		}
	}
	// Sem servidor (no privado), nada de cargo.
	if m, _ := e.engine.execution(&occurrence{}, nil).mentions(context.Background(), "@suporte-geral"); m.Roles {
		t.Error("cargo no privado")
	}
}

func TestCorpoCabeNosLimites(t *testing.T) {
	e := newEnv(t)
	x := e.engine.execution(&occurrence{serverID: sala, text: strings.Repeat("@", 5000)}, nil)
	big := strings.Repeat("{mensagem}", 10)
	embed := richmessage.Embed{
		Title: big, Description: big, Author: &richmessage.Author{Name: big}, Footer: &richmessage.Footer{Text: big},
		Fields: []richmessage.Field{{Name: "{opcao.x}", Value: big}},
	}
	b := x.body(context.Background(), Action{Content: big, Embeds: []richmessage.Embed{embed, embed}}, "")
	if n := utf8.RuneCountInString(b.content); n > maxContent {
		t.Errorf("content = %d", n)
	}
	if _, err := richmessage.ParseEmbeds(encode(b.embeds)); err != nil {
		t.Errorf("os embeds não valem mais: %v", err)
	}
	if b.embeds[0].Fields[0].Name != "–" || embed.Author.Name != big {
		t.Errorf("campo vazio ou regra alterada: %+v", b.embeds[0].Fields[0])
	}
	cb := b.callback(true)
	if string(cb.Data.AllowedMentions) != `{"parse":["users"]}` || !cb.Data.Ephemeral {
		t.Errorf("callback = %s", encode(cb))
	}
}
