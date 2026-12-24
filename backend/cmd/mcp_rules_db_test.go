package main

import (
	"net/http"
	"strings"
	"testing"
)

// As regras do bot sem código pela IA, nas rotas de verdade.
func TestDBRegrasPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia, channel := w.ai("dono"), w.channel("entrada", "text", false)
	hello := map[string]any{"name": "Oi", "trigger": map[string]any{"type": "command", "name": "oi", "description": "Diz oi"},
		"actions": []any{map[string]any{"type": "reply", "content": "Oi, {usuario.nome}!"}}}
	greet := map[string]any{"name": "Porta", "trigger": map[string]any{"type": "member_join"},
		"actions": []any{map[string]any{"type": "send_message", "channel_id": channel, "content": "Chegou {usuario}"}}}
	wrong := map[string]any{"trigger": map[string]any{"type": "member_join"}, "actions": []any{map[string]any{"type": "reply", "content": "{user}"}}}

	ready := ia.ok("criar_bot_com_regras", map[string]any{"name": "Porteiro", "server_id": w.server, "rules": []any{hello}})
	bot := idOf(ready)
	contains(t, "ver", ia.ok("ver_regras_do_bot", map[string]any{"bot_id": bot}), "Oi, {usuario.nome}!", `"enabled":true`)
	if r := w.must("ana", http.MethodGet, "/channels/"+channel+"/commands", nil, http.StatusOK); !strings.Contains(r.body, `"oi"`) {
		t.Errorf("o comando da regra não apareceu: %s", r.body)
	}
	// Conferir diz o campo, para a IA se corrigir; salvar errado também, e não grava.
	contains(t, "conferir", ia.ok("conferir_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{wrong}}), `"valid":false`, "rules[0].actions[0].type", "rules[0].actions[0].content")
	contains(t, "conferir certo", ia.ok("conferir_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{hello, greet}}), `"valid":true`)
	ia.refused("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{wrong}}, "rules[0].actions[0].type")
	contains(t, "salvar", ia.ok("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{hello, greet}}), "Porta")

	// Desligada e com domingo (0): a IA precisa ver os dois para não os perder ao salvar.
	off := map[string]any{"name": "Fim de semana", "enabled": false, "trigger": map[string]any{"type": "schedule", "daily_at": "09:00", "weekdays": []any{0, 6}},
		"actions": []any{map[string]any{"type": "send_message", "channel_id": channel, "content": "Bom dia"}}}
	contains(t, "desligada", ia.ok("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{off}}), `"enabled":false`)
	contains(t, "ler", ia.ok("ver_regras_do_bot", map[string]any{"bot_id": bot}), `"enabled":false`, `"weekdays":[0,6]`)

	// A regra ruim na criação devolve o id do bot que nasceu e o que corrigir.
	text, _ := ia.call("criar_bot_com_regras", map[string]any{"name": "Torto", "rules": []any{wrong}})
	if !strings.Contains(text, "rules[0].actions[0].type") || !strings.Contains(text, "salvar_regras_do_bot") {
		t.Errorf("criar com regra ruim = %s", text)
	}
	ana := w.ai("ana")
	ana.refused("ver_regras_do_bot", map[string]any{"bot_id": bot}, "Não deu")
	ana.refused("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{}}, "Não deu")
	ia.ok("apagar_bot", map[string]any{"bot_id": bot})
}
