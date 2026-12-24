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
	if text, _ := ia.call("onde_instalar_bot", map[string]any{"bot_id": bot}); !strings.Contains(text, server) || !strings.Contains(text, "MANAGE_SERVER") {
		t.Errorf("onde instalar = %s", text)
	}
	installed := ia.ok("instalar_bot", map[string]any{"server_id": server, "bot_id": bot, "permissions": []any{"VIEW_CHANNEL", "SEND_MESSAGES"}})
	contains(t, "instalado", installed, "VIEW_CHANNEL", bot)
	contains(t, "no servidor", ia.ok("listar_bots_do_servidor", map[string]any{"server_id": server}), "Recepcao")
	ia.ok("vitrine_de_bots", map[string]any{"q": "x"})
	contains(t, "membros", ia.ok("listar_membros", map[string]any{"server_id": server, "q": "recepcao"}), `"is_bot":true`)

	ia.ok("salvar_comandos_do_bot", map[string]any{"bot_id": bot, "commands": []any{map[string]any{"name": "dado", "description": "Rola um dado"}}})
	if text, _ := ia.call("ver_comandos_do_bot", map[string]any{"bot_id": bot}); !strings.Contains(text, `"dado"`) {
		t.Errorf("comandos = %s", text)
	}
	ia.refused("salvar_comandos_do_bot", map[string]any{"bot_id": bot, "commands": []any{map[string]any{"name": "Com Espaço", "description": "x"}}}, "Não deu")

	ana := w.ai("ana")
	ana.refused("salvar_comandos_do_bot", map[string]any{"bot_id": bot, "commands": []any{}}, "Não deu")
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

func TestDBPluginsPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia, page := w.ai("dono"), "<!doctype html><h1>Placar</h1>"
	plugin := idOf(ia.ok("criar_plugin", map[string]any{"name": "Placar", "description": "Mostra o placar", "html": page, "permissions": []any{"contexto"}}))
	if text, _ := ia.call("listar_plugins", nil); !strings.Contains(text, "Placar") {
		t.Errorf("meus = %s", text)
	}
	ia.ok("atualizar_plugin", map[string]any{"plugin_id": plugin, "name": "Placar 2", "description": "Mostra o placar", "html": page + "<p>v2</p>"})
	contains(t, "ficha", ia.ok("ver_plugin", map[string]any{"plugin_id": plugin}), "Placar 2", `"versions"`)
	contains(t, "código", ia.ok("ver_plugin", map[string]any{"plugin_id": plugin, "version": "2"}), "v2")
	ia.ok("instalar_plugin", map[string]any{"server_id": w.server, "plugin_id": plugin})
	if text, _ := w.ai("ana").call("listar_plugins", map[string]any{"which": "server", "server_id": w.server}); !strings.Contains(text, "Placar") {
		t.Errorf("no servidor = %s", text)
	}
	ana := w.ai("ana")
	ana.refused("atualizar_plugin", map[string]any{"plugin_id": plugin, "name": "x", "description": "x", "html": page}, "Não deu")
	ana.refused("apagar_plugin", map[string]any{"plugin_id": plugin}, "Não deu")
	ana.refused("desinstalar_plugin", map[string]any{"server_id": w.server, "plugin_id": plugin}, "Não deu")
	// Aceitar o que o plugin lê é da pessoa, no app: nenhum token chega lá.
	w.tokens["ia"] = ana.token
	w.must("ia", http.MethodPut, "/servers/"+w.server+"/plugins/"+plugin+"/me", map[string]any{"enabled": true, "permissions": []string{"contexto"}}, http.StatusForbidden)

	ia.ok("link_do_plugin", map[string]any{"plugin_id": plugin, "link_enabled": true})
	ia.ok("pedir_vitrine_do_plugin", map[string]any{"plugin_id": plugin})
	ia.ok("desinstalar_plugin", map[string]any{"server_id": w.server, "plugin_id": plugin})
	ia.ok("apagar_plugin", map[string]any{"plugin_id": plugin})
}

func TestDBRegrasDeBotPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia, channel := w.ai("dono"), w.channel("entrada", "text", false)
	rule := func(name string, enabled bool) map[string]any {
		return map[string]any{"name": name, "enabled": enabled, "trigger": map[string]any{"type": "member_join"},
			"actions": []any{map[string]any{"type": "send_message", "channel_id": channel, "content": "Oi, {usuario}!"}}}
	}
	made := ia.ok("criar_bot_com_regras", map[string]any{"name": "Porteiro", "server_id": w.server, "rules": []any{rule("Boas-vindas", true)}, "avatar_url": onePixel})
	bot := idOf(made)
	contains(t, "instalado", ia.ok("listar_bots_do_servidor", map[string]any{"server_id": w.server}), "Porteiro", "SEND_MESSAGES")

	// Ler e gravar de volta não liga a regra que estava desligada.
	ia.ok("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": []any{rule("Boas-vindas", true), rule("Desligada", false)}})
	read := ia.ok("ver_regras_do_bot", map[string]any{"bot_id": bot})
	ia.ok("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": read["rules"]})
	again, _ := ia.ok("ver_regras_do_bot", map[string]any{"bot_id": bot})["rules"].([]any)
	if len(again) != 2 || again[0].(map[string]any)["enabled"] != true || again[1].(map[string]any)["enabled"] != false {
		t.Errorf("depois de ler e gravar = %v", again)
	}

	bad := []any{map[string]any{"name": "x", "trigger": map[string]any{"type": "quando"}, "actions": []any{}}}
	ia.refused("salvar_regras_do_bot", map[string]any{"bot_id": bot, "rules": bad}, "trigger")
	if text, _ := ia.call("conferir_regras_do_bot", map[string]any{"bot_id": bot, "rules": bad}); !strings.Contains(text, "trigger") {
		t.Errorf("conferir = %s", text)
	}
	w.ai("ana").refused("ver_regras_do_bot", map[string]any{"bot_id": bot}, "Não deu")
}
