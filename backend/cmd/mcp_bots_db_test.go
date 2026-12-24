package main

import (
	"net/http"
	"strings"
	"testing"
)

// Bots e webhooks pela IA, nas rotas de verdade das outras tarefas.

func TestDBBotsPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia := w.ai("dono")
	server := w.server
	created := ia.ok("criar_bot", map[string]any{"name": "Recepcao", "description": "Dá as boas-vindas"})
	bot := idOf(created)
	contains(t, "meus bots", ia.ok("listar_bots", nil), "Recepcao")
	contains(t, "editar", ia.ok("editar_bot", map[string]any{"bot_id": bot, "bio": "Oi!", "accent_color": "#112233", "default_permissions": []any{"SEND_MESSAGES"}}), "Oi!", `["SEND_MESSAGES"]`)
	ia.ok("imagem_do_bot", map[string]any{"bot_id": bot, "which": "avatar", "image_url": onePixel})
	installed := ia.ok("instalar_bot", map[string]any{"server_id": server, "bot_id": bot, "permissions": []any{"VIEW_CHANNEL", "SEND_MESSAGES"}})
	contains(t, "instalado", installed, "VIEW_CHANNEL", bot)
	contains(t, "no servidor", ia.ok("listar_bots_do_servidor", map[string]any{"server_id": server}), "Recepcao")
	ia.ok("vitrine_de_bots", map[string]any{"q": "x"})
	contains(t, "membros", ia.ok("listar_membros", map[string]any{"server_id": server, "q": "recepcao"}), `"is_bot":true`)

	ana := w.ai("ana")
	ana.refused("ver_bot", map[string]any{"bot_id": "00000000-0000-4000-8000-000000000000"}, "Não deu")
	ana.refused("editar_bot", map[string]any{"bot_id": bot, "bio": "x"}, "Não deu")
	ana.refused("apagar_bot", map[string]any{"bot_id": bot}, "Não deu")
	ana.refused("remover_bot", map[string]any{"server_id": server, "bot_id": bot}, "Não deu")

	ia.ok("remover_bot", map[string]any{"server_id": server, "bot_id": bot})
	ia.ok("apagar_bot", map[string]any{"bot_id": bot})
	ia.ok("listar_bots", nil)
}

func TestDBWebhooksPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia, channel, other := w.ai("dono"), w.channel("obras", "text", false), w.channel("outro", "text", false)
	hook := ia.ok("criar_webhook", map[string]any{"channel_id": channel, "name": "Obras"})
	url, _ := hook["url"].(string)
	if !strings.HasPrefix(url, mcpBase+"/api/webhooks/") {
		t.Fatalf("endereço = %v", hook)
	}
	// O endereço que a IA entrega funciona como está.
	path := strings.TrimPrefix(url, mcpBase)
	if res, body := w.raw(http.MethodPost, path, "application/json", `{"content":"build ok"}`); res.StatusCode != http.StatusNoContent {
		t.Fatalf("usar = %d %s", res.StatusCode, body)
	}
	contains(t, "mensagem", ia.ok("ler_mensagens", map[string]any{"channel_id": channel}), "build ok", "Obras")
	ia.ok("editar_webhook", map[string]any{"webhook_id": idOf(hook), "name": "CI", "channel_id": other, "avatar_url": onePixel})
	for _, where := range []map[string]any{{"channel_id": other}, {"server_id": w.server}} {
		if text, failed := ia.call("listar_webhooks", where); failed || !strings.Contains(text, `"CI"`) {
			t.Errorf("listar em %v = %s", where, text)
		}
	}
	renewed := ia.ok("trocar_endereco_do_webhook", map[string]any{"webhook_id": idOf(hook)})
	if renewed["url"] == url {
		t.Error("o endereço não mudou")
	}
	if res, _ := w.raw(http.MethodPost, path, "application/json", `{"content":"x"}`); res.StatusCode < 400 {
		t.Errorf("o endereço antigo ainda vale: %d", res.StatusCode)
	}
	w.ai("ana").refused("listar_webhooks", map[string]any{"server_id": w.server}, "Não deu")
	w.ai("ana").refused("criar_webhook", map[string]any{"channel_id": channel, "name": "x"}, "Não deu")
	ia.ok("apagar_webhook", map[string]any{"webhook_id": idOf(hook)})
}
