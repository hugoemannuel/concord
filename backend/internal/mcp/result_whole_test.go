package mcp

import (
	"strings"
	"testing"
)

func TestRespostaInteiraNaoEnxugaNemCorta(t *testing.T) {
	text := func(c content) string { return c.blocks[0]["text"].(string) }
	rules := map[string]any{"rules": []any{map[string]any{"enabled": false, "weekdays": []any{0.0, 6.0}, "last_error": nil}}}
	if got := text(success(asWhole(rules), reads)); !strings.Contains(got, `"enabled":false`) || !strings.Contains(got, `[0,6]`) || !strings.Contains(got, thirdParty) {
		t.Errorf("= %s", got)
	}
	big := map[string]any{"rules": []any{strings.Repeat("a", maxResult), "b"}}
	if c := success(asWhole(big), reads); !c.isError || strings.Contains(text(c), "aaaa") {
		t.Error("regras cortadas chegaram à IA")
	}
	if c := success(savedRules(big), destroys); c.isError || !strings.Contains(text(c), `"salvas":2`) {
		t.Errorf("salvar = %s", text(c)[:80])
	}
	if got := text(success(savedRules(rules), destroys)); !strings.Contains(got, `"enabled":false`) {
		t.Errorf("salvar = %s", got)
	}
}
