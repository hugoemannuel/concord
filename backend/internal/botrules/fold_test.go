package botrules

import "testing"

func TestTextoDaMensagem(t *testing.T) {
	for _, tt := range []struct {
		kind, want, text string
		ok               bool
	}{
		{MatchContains, "oi", "Oi, gente", true},
		{MatchContains, "oi", "ele foi embora", false},
		{MatchContains, "oi", "foi, oi", true},
		{MatchContains, "Não  Pode", "aqui NAO pode!", true},
		{MatchContains, "não pode", "na\u0303o pode", true},
		{MatchContains, ".com", "veja site.com agora", true},
		{MatchContains, "🎉", "festa🎉hoje", true},
		{MatchContains, "que horas abre", "ei, que horas abre?", true},
		{MatchEquals, "bom dia", " Bom  DIA ", true},
		{MatchEquals, "bom dia", "bom dia!", false},
		{MatchStartsWith, "!regras", "!Regras do jogo", true},
		{MatchStartsWith, "!regra", "!regras", false},
		{MatchStartsWith, "oi", "ah, oi", false},
	} {
		if got := matches(tt.kind, fold(tt.want), fold(tt.text)); got != tt.ok {
			t.Errorf("%s %q em %q = %v", tt.kind, tt.want, tt.text, got)
		}
	}
	if matches(MatchContains, "", "oi") {
		t.Error("texto vazio casa com tudo")
	}
	if !sameEmoji("❤️", "❤") || sameEmoji("👍", "👎") {
		t.Error("emoji")
	}
}
