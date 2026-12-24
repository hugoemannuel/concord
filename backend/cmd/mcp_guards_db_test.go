package main

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

// Programa que manda null em todo campo opcional não apaga nada.
func TestDBNuloNaoApaga(t *testing.T) {
	w := newMCPApp(t)
	ia, server := w.ai("dono"), w.server
	ia.ok("editar_perfil", map[string]any{"bio": "Fica", "pronouns": "ele", "links": []any{"https://ex.com"}, "banner_color": "#112233"})
	ia.ok("editar_perfil", map[string]any{"status_text": "oi", "bio": nil, "pronouns": nil, "links": nil, "banner_color": nil})
	contains(t, "perfil", ia.ok("ver_meu_perfil", nil), "Fica", `"ele"`, "https://ex.com", "#112233", `"oi"`)

	ia.ok("configurar_boas_vindas", map[string]any{"server_id": server, "enabled": true, "message": "Oi", "rules": []any{"Respeito"}})
	ia.ok("configurar_boas_vindas", map[string]any{"server_id": server, "message": "Olá", "enabled": nil, "rules": nil, "questions": nil, "channel_ids": nil})
	contains(t, "boas-vindas", ia.ok("ver_boas_vindas", map[string]any{"server_id": server}), "Olá", "Respeito", `"enabled":true`)

	forum := w.channel("ajuda", "forum", false)
	ia.ok("configurar_forum", map[string]any{"channel_id": forum, "guidelines": "Leia antes", "tags": []any{map[string]any{"name": "bug"}}})
	ia.ok("configurar_forum", map[string]any{"channel_id": forum, "default_sort": "created", "guidelines": nil, "tags": nil})
	contains(t, "fórum", ia.ok("ver_forum", map[string]any{"channel_id": forum}), "Leia antes", "bug")

	starts := time.Now().Add(48 * time.Hour).Format(time.RFC3339)
	event := idOf(ia.ok("criar_evento", map[string]any{"server_id": server, "title": "Jogo", "description": "Traga lanche", "game_name": "Dota 2", "starts_at": starts, "reminder_offsets": []any{60}}))
	ia.ok("editar_evento", map[string]any{"server_id": server, "event_id": event, "title": "Jogão", "description": nil, "game_name": nil, "reminder_offsets": nil})
	contains(t, "evento", ia.ok("listar_eventos", map[string]any{"server_id": server}), "Jogão", "Traga lanche", "Dota 2", "[60]")
}

// O que a pessoa pediu fechado não nasce aberto.
func TestDBPrivadoNaoNasceAberto(t *testing.T) {
	w := newMCPApp(t)
	ia, server := w.ai("dono"), w.server
	role := idOf(ia.ok("criar_cargo", map[string]any{"server_id": server, "name": "Curadoria"}))
	category := idOf(ia.ok("criar_categoria", map[string]any{"server_id": server, "name": "Equipe"}))
	text, _ := ia.call("montar_servidor", map[string]any{"server_id": server, "categories": []any{map[string]any{"name": "Equipe", "only_roles": []any{"Curadoria"}, "channels": []any{map[string]any{"name": "planejamento"}}}}})
	if !strings.Contains(text, "nao_deu") || !strings.Contains(text, "nenhum canal dela foi criado") {
		t.Errorf("categoria aberta reaproveitada = %s", text)
	}
	for name, args := range map[string]map[string]any{
		"criar_canal":      {"name": "segredo", "role_ids": []any{role}},
		"criar_categoria":  {"name": "Segredos", "role_ids": []any{role}},
		"editar_categoria": {"category_id": category, "user_ids": []any{w.ids["ana"]}},
	} {
		args["server_id"] = server
		ia.refused(name, args, "private: true")
	}
	ia.refused("editar_categoria", map[string]any{"server_id": server, "category_id": category, "private": true}, "refaz a lista")
	if raw, _ := json.Marshal(w.ai("ana").ok("ver_servidor", map[string]any{"server_id": server})); strings.Contains(string(raw), "planejamento") || strings.Contains(string(raw), "segredo") {
		t.Errorf("ana vê = %s", raw)
	}
}

// Página cortada pelo tamanho continua de onde parou, sem pular ninguém.
func TestDBPaginaCortadaNaoPulaMensagem(t *testing.T) {
	w := newMCPApp(t)
	channel := w.channel("papo", "text", false)
	const total = 100
	if _, err := w.db.Exec(t.Context(), `INSERT INTO messages (id, channel_id, author_id, content, created_at)
		SELECT gen_random_uuid(), $1, $2, 'msg-' || n || '. ' || repeat('a', 1500), now() - make_interval(secs => 200 - n) FROM generate_series(1, $3) n`, channel, w.ids["ana"], total); err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	args := map[string]any{"channel_id": channel, "limit": total}
	for range 20 {
		page := w.ai("ana").ok("ler_mensagens", args)
		list, _ := page["messages"].([]any)
		for _, m := range list {
			seen[idOf(m)] = true
		}
		more, _ := page["mais"].(string)
		if more == "" || len(list) == 0 {
			break
		}
		args["before"] = strings.TrimPrefix(more, "para continuar, before=")
	}
	if len(seen) != total {
		t.Errorf("vi %d de %d mensagens", len(seen), total)
	}
	w.ai("dono").refused("listar_membros", map[string]any{"server_id": w.server, "offset": 1e19}, "offset")
}
