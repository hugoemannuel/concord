package apicredential

import (
	"errors"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/authctx"
)

func TestTokenNovoTemPrefixoEHash(t *testing.T) {
	for kind, prefix := range map[authctx.Kind]string{authctx.Bot: "sb_", authctx.Personal: "sp_", authctx.OAuth: "so_"} {
		token, hash, err := newToken(kind)
		if err != nil || !strings.HasPrefix(token, prefix) || len(token) != 46 {
			t.Fatalf("%s: token de %d letras, erro %v", kind, len(token), err)
		}
		if got, ok := KindOf(token); !ok || got != kind {
			t.Errorf("KindOf = %q, %v; quer %q", got, ok, kind)
		}
		if !wellFormed(token) || string(hash) != string(hashToken(token)) || len(hash) != 32 {
			t.Errorf("%s: token ou hash fora do formato", kind)
		}
		if other, _, _ := newToken(kind); other == token {
			t.Error("dois tokens iguais")
		}
	}
	if _, _, err := newToken(authctx.Session); !errors.Is(err, ErrInvalidKind) {
		t.Errorf("sessão não vira token de API: %v", err)
	}
}

func TestTokenDoAppNaoEDaAPI(t *testing.T) {
	for _, token := range []string{"", "eyJhbGciOi.x.y", "SB_abc", "sbabc"} {
		if _, ok := KindOf(token); ok {
			t.Errorf("KindOf(%q) reconheceu", token)
		}
	}
	for _, token := range []string{"sb_", "sb_curto", "sb_" + strings.Repeat("!", 43), "sb_" + strings.Repeat("A", 500)} {
		if wellFormed(token) {
			t.Errorf("wellFormed(%.12q) = true", token)
		}
	}
}

func TestEscopos(t *testing.T) {
	got, err := cleanScopes(authctx.Personal, []string{ScopeMessagesRead, ScopeProfileRead, ScopeMessagesRead})
	if err != nil || strings.Join(got, ",") != "perfil.ler,mensagens.ler" {
		t.Errorf("cleanScopes = %v, %v", got, err)
	}
	if _, err := cleanScopes(authctx.OAuth, []string{"admin"}); !errors.Is(err, ErrInvalidScope) {
		t.Errorf("escopo inventado: %v", err)
	}
	if _, err := cleanScopes(authctx.OAuth, nil); !errors.Is(err, ErrNoScopes) {
		t.Errorf("sem escopo: %v", err)
	}
	if got, err := cleanScopes(authctx.Bot, []string{ScopeMessagesRead}); err != nil || len(got) != 0 {
		t.Errorf("bot não leva escopo: %v, %v", got, err)
	}
}
