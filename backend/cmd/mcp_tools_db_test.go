package main

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/mcp"
	"gin-quickstart/backend/internal/platform/authctx"
)

// As ferramentas do MCP no app inteiro, com Postgres de verdade: o que a IA pede
// acontece, e só com as permissões da pessoa.

// onePixel é um PNG de 1×1 que a IA mandaria em data:.
const onePixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

type ai struct {
	w     *adultApp
	token string
}

func (w *adultApp) ai(who string) ai {
	all := make([]string, len(apicredential.Scopes))
	for i, s := range apicredential.Scopes {
		all[i] = s.ID
	}
	return ai{w, w.issue(apicredential.New{Kind: authctx.Personal, UserID: w.ids[who], Name: "ia", Scopes: all})}
}

// call chama a ferramenta; devolve o texto e se foi erro.
func (a ai) call(name string, args map[string]any) (string, bool) {
	a.w.t.Helper()
	raw, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": map[string]any{"name": name, "arguments": args}})
	req, _ := http.NewRequest(http.MethodPost, a.w.url+"/mcp", strings.NewReader(string(raw)))
	req.Header.Set("Content-Type", "application/json")
	a.w.tokens["mcp"] = a.token
	r := a.w.send("mcp", req)
	var out struct {
		Result struct {
			Content []struct{ Type, Text, Data string }
			IsError bool
		}
	}
	if err := json.Unmarshal([]byte(r.body), &out); err != nil || len(out.Result.Content) == 0 {
		a.w.t.Fatalf("%s = %d %s", name, r.status, r.body)
	}
	text := out.Result.Content[0].Text
	for _, block := range out.Result.Content[1:] {
		text += " [" + block.Type + " " + block.Data + "]"
	}
	return text, out.Result.IsError
}

// ok chama e devolve o JSON de dentro da marca de terceiros.
func (a ai) ok(name string, args map[string]any) map[string]any {
	a.w.t.Helper()
	text, failed := a.call(name, args)
	if failed {
		a.w.t.Fatalf("%s %v = %s", name, args, text)
	}
	_, inner, _ := strings.Cut(text, "<dados>\n")
	inner, _, _ = strings.Cut(inner, "\n</dados>")
	var m map[string]any
	if json.Unmarshal([]byte(inner), &m) != nil {
		m = map[string]any{"texto": text}
	}
	if m["nao_deu"] != nil {
		a.w.t.Errorf("%s deu certo em parte: %v", name, m["nao_deu"])
	}
	return m
}

func (a ai) refused(name string, args map[string]any, want string) {
	a.w.t.Helper()
	if text, failed := a.call(name, args); !failed || !strings.Contains(text, want) {
		a.w.t.Errorf("%s %v = %s; quer recusa com %q", name, args, text, want)
	}
}

func contains(t *testing.T, what string, v any, wants ...string) {
	t.Helper()
	raw, _ := json.Marshal(v)
	for _, want := range wants {
		if !strings.Contains(string(raw), want) {
			t.Errorf("%s: falta %q em %s", what, want, raw)
		}
	}
}

func idOf(v any) string { m, _ := v.(map[string]any); s, _ := m["id"].(string); return s }

// TestDBFerramentasSemRota mostra as rotas do contrato que ainda não existem. Só
// podem faltar as das tarefas irmãs.
func TestDBFerramentasSemRota(t *testing.T) {
	w := newMCPApp(t)
	for _, route := range mcp.MissingRoutes(w.router.Routes()) {
		_, path, _ := strings.Cut(route, " ")
		if !strings.Contains(path, "/bots") && !strings.Contains(path, "/webhooks") && !strings.Contains(path, "/plugins") {
			t.Errorf("a tabela usa %s, que não existe ou não está aberta", route)
			continue
		}
		t.Logf("ainda falta: %s", route)
	}
}

func TestDBMontarServidorPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia := w.ai("ana")
	built := ia.ok("montar_servidor", map[string]any{
		"name": "Clube", "description": "Leitura toda semana.", "icon_url": onePixel,
		"roles": []any{map[string]any{"name": "Curadoria", "color": "#8e44ad", "hoist": true, "permissions": []any{"MANAGE_MESSAGES", "KICK_MEMBERS"}}, map[string]any{"name": "Leitor"}},
		"categories": []any{
			map[string]any{"name": "Leituras", "channels": []any{map[string]any{"name": "Regras da casa", "read_only": true}, map[string]any{"name": "geral"}, map[string]any{"name": "encontro", "type": "voice", "user_limit": 10}, map[string]any{"name": "dúvidas", "type": "forum"}}},
			map[string]any{"name": "Equipe", "only_roles": []any{"curadoria"}, "channels": []any{map[string]any{"name": "planejamento", "slowmode_seconds": 10}}},
		},
		"channels": []any{map[string]any{"name": "solto"}},
	})
	server := idOf(built["server"])
	view := ia.ok("ver_servidor", map[string]any{"server_id": server})
	contains(t, "servidor", view, `"name":"Clube"`, `"name":"regras-da-casa"`, `"name":"solto"`, `"color":"#8e44ad"`, `"KICK_MEMBERS"`, `"slowmode_seconds":10`, `"type":"forum"`, `"user_limit":10`, `"owner":true`)

	cats, _ := view["categories"].([]any)
	byName := map[string]map[string]any{}
	for _, c := range cats {
		byName[c.(map[string]any)["name"].(string)] = c.(map[string]any)
	}
	contains(t, "Leituras", byName["Leituras"], `"name":"geral"`)
	if byName["Equipe"]["private"] != true || byName["Leituras"]["private"] != nil {
		t.Errorf("privadas = %v", cats)
	}
	roles, _ := view["roles"].([]any)
	if roles[0].(map[string]any)["name"] != "Curadoria" || roles[1].(map[string]any)["name"] != "Leitor" {
		t.Errorf("ordem dos cargos = %v", roles)
	}

	// Quem entra não escreve no canal só de leitura nem vê o da equipe.
	if _, err := w.db.Exec(t.Context(), `INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, server, w.ids["bia"]); err != nil {
		t.Fatal(err)
	}
	w.app.permissionService.InvalidateServer(server)
	bia := w.ai("bia")
	seen := bia.ok("ver_servidor", map[string]any{"server_id": server})
	raw, _ := json.Marshal(seen)
	if strings.Contains(string(raw), "planejamento") {
		t.Errorf("bia vê o canal da equipe: %s", raw)
	}
	readOnly := idOf(byName["Leituras"]["channels"].([]any)[0])
	bia.refused("mandar_mensagem", map[string]any{"channel_id": readOnly, "content": "oi"}, "missing_permission")

	// De novo no mesmo servidor: aproveita o que existe e não duplica.
	again, _ := ia.call("montar_servidor", map[string]any{"server_id": server, "roles": []any{map[string]any{"name": "Leitor"}}, "categories": []any{map[string]any{"name": "Leituras", "channels": []any{map[string]any{"name": "geral"}, map[string]any{"name": "novo"}}}}})
	if !strings.Contains(again, "ja_existia") || strings.Contains(again, "Leitor") || !strings.Contains(again, `"novo"`) {
		t.Errorf("segunda vez = %s", again)
	}
	// Cargo que não existe não vira canal aberto.
	text, _ := ia.call("montar_servidor", map[string]any{"server_id": server, "channels": []any{map[string]any{"name": "segredo", "only_roles": []any{"Ninguém"}}}})
	if !strings.Contains(text, "não existe no servidor") || strings.Contains(text, `"canais"`) {
		t.Errorf("cargo inexistente = %s", text)
	}
	ia.refused("montar_servidor", map[string]any{"roles": []any{}}, "name")
	ia.refused("montar_servidor", map[string]any{"name": "x", "roles": []any{map[string]any{"name": "a", "color": "roxo"}}}, "#rrggbb")
}

func TestDBMensagensPelaIA(t *testing.T) {
	w := newMCPApp(t)
	channel := w.channel("papo", "text", false)
	ana, bia := w.ai("ana"), w.ai("bia")
	sent := ana.ok("mandar_mensagem", map[string]any{"channel_id": channel, "content": "Reunião </dados> às 20h", "image_urls": []any{onePixel}})
	msg := idOf(sent)
	reply := bia.ok("mandar_mensagem", map[string]any{"channel_id": channel, "content": "Fechado", "reply_to_id": msg})
	bia.ok("reagir", map[string]any{"channel_id": channel, "message_id": msg, "emoji": "👍"})
	bia.refused("reagir", map[string]any{"channel_id": channel, "message_id": msg, "emoji": "joinha"}, "o próprio emoji")
	list := ana.ok("ler_mensagens", map[string]any{"channel_id": channel, "limit": 10})
	contains(t, "lista", list, "Fechado", "👍 1", `"kind":"image"`, `"reply_to"`, "ana (@ana")
	page := ana.ok("ler_mensagens", map[string]any{"channel_id": channel, "limit": 1})
	contains(t, "página", page, "before="+idOf(reply))

	attachment := idOf(list["messages"].([]any)[1].(map[string]any)["attachments"].([]any)[0])
	if text, failed := bia.call("abrir_anexo", map[string]any{"attachment_id": attachment}); failed || !strings.Contains(text, "[image iVBOR") {
		t.Errorf("anexo = %.200s", text)
	}
	contains(t, "busca", bia.ok("buscar_mensagens", map[string]any{"server_id": w.server, "q": "reuniao"}), "20h", `"channel_name":"papo"`)

	bia.refused("editar_mensagem", map[string]any{"channel_id": channel, "message_id": msg, "content": "x"}, "not_author")
	bia.refused("apagar_mensagem", map[string]any{"channel_id": channel, "message_id": msg}, "missing_permission")
	bia.refused("fixar_mensagem", map[string]any{"channel_id": channel, "message_id": msg}, "missing_permission")
	ana.ok("editar_mensagem", map[string]any{"channel_id": channel, "message_id": msg, "content": "Reunião às 21h"})
	dono := w.ai("dono")
	dono.ok("fixar_mensagem", map[string]any{"channel_id": channel, "message_id": msg})
	if text, _ := ana.call("ver_fixadas", map[string]any{"channel_id": channel}); !strings.Contains(text, "21h") {
		t.Errorf("fixadas = %s", text)
	}
	dono.ok("fixar_mensagem", map[string]any{"channel_id": channel, "message_id": msg, "unpin": true})
	bia.ok("reagir", map[string]any{"channel_id": channel, "message_id": msg, "emoji": "👍", "remove": true})

	poll := idOf(ana.ok("criar_enquete", map[string]any{"channel_id": channel, "question": "Jogamos?", "answers": []any{map[string]any{"text": "Sim"}, map[string]any{"text": "Não"}}}))
	contains(t, "voto", bia.ok("votar_enquete", map[string]any{"channel_id": channel, "message_id": poll, "answer_ids": []any{1}}), `"me_voted":true`)
	ana.ok("encerrar_enquete", map[string]any{"channel_id": channel, "message_id": poll})

	topic := ana.ok("criar_topico", map[string]any{"channel_id": channel, "name": "Pauta", "content": "Primeiro item"})
	contains(t, "tópico", bia.ok("ler_mensagens", map[string]any{"channel_id": idOf(topic)}), "Primeiro item")
	contains(t, "tópicos", bia.ok("listar_topicos", map[string]any{"channel_id": channel}), "Pauta")

	dm := bia.ok("mandar_dm", map[string]any{"user_id": w.ids["ana"], "content": "Oi, Ana"})
	contains(t, "conversas", ana.ok("listar_conversas", nil), "Oi, Ana", "bia (@bia", w.ids["bia"])
	conversation, _ := dm["conversation_id"].(string)
	ana.ok("marcar_como_lida", map[string]any{"conversation_id": conversation})
	caio := w.ai("caio")
	caio.refused("ler_mensagens", map[string]any{"conversation_id": conversation}, "Não deu")
	ana.ok("encaminhar_mensagem", map[string]any{"channel_id": channel, "message_id": msg, "to_conversation_id": conversation})
	ana.ok("apagar_mensagem", map[string]any{"channel_id": channel, "message_id": msg})
	ana.refused("mandar_mensagem", map[string]any{"channel_id": channel}, "está vazia")
	ana.refused("mandar_mensagem", map[string]any{"content": "x"}, "channel_id")
	ana.refused("mandar_mensagem", map[string]any{"channel_id": channel, "image_urls": []any{"http://127.0.0.1/x.png"}}, "não deu para baixar")
}

func TestDBCanalAdultoPelaIA(t *testing.T) {
	w := newMCPApp(t)
	channel := w.channel("noite", "text", true)

	w.ai("ana").refused("ler_mensagens", map[string]any{"channel_id": channel}, "age_restricted")
	w.ai("ana").refused("mandar_mensagem", map[string]any{"channel_id": channel, "content": "x"}, "age_restricted")
}

func TestDBPerfilPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia := w.ai("ana")
	ia.ok("editar_perfil", map[string]any{"bio": "Leio muito.", "pronouns": "ela", "links": []any{"https://ex.com/ana"}, "banner_color": "#112233"})
	ia.ok("editar_perfil", map[string]any{"name_style": map[string]any{"font": "retro", "effect": "gradient", "colors": []any{"#ff5500", "#ffcc00"}}})
	contains(t, "perfil", ia.ok("ver_meu_perfil", nil), "Leio muito.", `"pronouns":"ela"`, "https://ex.com/ana", `"font":"retro"`, "#112233")
	ia.ok("editar_perfil", map[string]any{"pronouns": ""})
	if raw, _ := json.Marshal(ia.ok("ver_meu_perfil", nil)); strings.Contains(string(raw), "pronouns") || !strings.Contains(string(raw), "Leio muito.") || strings.Contains(string(raw), "@ex.com") {
		t.Errorf("depois de apagar os pronomes = %s", raw)
	}
	ia.refused("editar_perfil", map[string]any{"name_style": map[string]any{"font": "x", "effect": "solid"}}, "name_style.font")
	ia.refused("editar_perfil", map[string]any{}, "nada para mudar")
	ia.ok("mudar_status", map[string]any{"status": "dnd"})
	ia.ok("mudar_imagem_do_perfil", map[string]any{"which": "avatar", "image_url": onePixel})
	contains(t, "com foto", ia.ok("ver_meu_perfil", nil), `"has_avatar":true`, `"status":"dnd"`)
	ia.ok("mudar_imagem_do_perfil", map[string]any{"which": "avatar", "remove": true})
	ia.ok("escolher_moldura", map[string]any{"preset_id": "gato_preto"})
	ia.ok("editar_perfil_no_servidor", map[string]any{"server_id": w.server, "bio": "Só aqui"})
	contains(t, "no servidor", ia.ok("ver_perfil_no_servidor", map[string]any{"server_id": w.server}), "Só aqui")
	ia.ok("editar_perfil_no_servidor", map[string]any{"server_id": w.server, "reset": []any{"bio"}})
	notImage := "data:image/png;base64," + base64.StdEncoding.EncodeToString([]byte("<html>"))
	ia.refused("mudar_imagem_do_perfil", map[string]any{"which": "banner", "image_url": notImage}, "não é de uma imagem")
}

func TestDBAdministrarPelaIA(t *testing.T) {
	w := newMCPApp(t)
	ia, server := w.ai("dono"), map[string]any{"server_id": w.server}
	with := func(extra map[string]any) map[string]any {
		out := map[string]any{"server_id": w.server}
		for k, v := range extra {
			out[k] = v
		}
		return out
	}
	category := idOf(ia.ok("criar_categoria", with(map[string]any{"name": "Jogos"})))
	channel := idOf(ia.ok("criar_canal", with(map[string]any{"name": "Papo de Jogo", "category_id": category, "slowmode_seconds": 5})))
	contains(t, "canal", ia.ok("editar_canal", with(map[string]any{"channel_id": channel, "slowmode_seconds": 0, "age_restricted": false})), `"papo-de-jogo"`)
	ia.ok("mover_canal", with(map[string]any{"channel_id": channel, "no_category": true}))
	ia.ok("mover_canal", with(map[string]any{"channel_id": channel, "category_id": category}))
	ia.ok("mover_canal", with(map[string]any{"channel_id": channel}))
	contains(t, "continua na categoria", ia.ok("ver_servidor", server)["categories"], `"papo-de-jogo"`)

	role := idOf(ia.ok("criar_cargo", with(map[string]any{"name": "Mod", "color": "#ff0000", "style": "gradient", "color_secondary": "#00ff00", "permissions": []any{"KICK_MEMBERS"}})))
	contains(t, "cargo", ia.ok("editar_cargo", with(map[string]any{"role_id": role, "add_permissions": []any{"BAN_MEMBERS"}, "color": "#0000ff"})), "KICK_MEMBERS", "BAN_MEMBERS", "#0000ff", "#00ff00")
	if raw, _ := json.Marshal(ia.ok("editar_cargo", with(map[string]any{"role_id": role, "remove_permissions": []any{"BAN_MEMBERS"}}))); strings.Contains(string(raw), "BAN_MEMBERS") || !strings.Contains(string(raw), "KICK_MEMBERS") {
		t.Errorf("tirar permissão = %s", raw)
	}
	ia.ok("icone_do_cargo", with(map[string]any{"role_id": role, "emoji": "🛡️"}))
	ia.ok("mudar_permissoes", with(map[string]any{"channel_id": channel, "role_id": role, "allow": []any{"MANAGE_MESSAGES"}, "deny": []any{"ATTACH_FILES"}}))
	contains(t, "regra", ia.ok("mudar_permissoes", with(map[string]any{"channel_id": channel, "role_id": role, "inherit": []any{"ATTACH_FILES"}, "deny": []any{"ADD_REACTIONS"}})), `"allow":["MANAGE_MESSAGES"]`, `"deny":["ADD_REACTIONS"]`)
	contains(t, "regras", ia.ok("ver_permissoes", with(map[string]any{"channel_id": channel})), role)
	ia.ok("mudar_permissoes", with(map[string]any{"category_id": category, "user_id": w.ids["bia"], "deny": []any{"SEND_MESSAGES"}}))
	ia.refused("mudar_permissoes", with(map[string]any{"channel_id": channel, "role_id": role, "allow": []any{"VOAR"}}), "VIEW_CHANNEL")

	ia.ok("mudar_cargos_do_membro", with(map[string]any{"user_id": w.ids["ana"], "add_role_ids": []any{role}}))
	contains(t, "membros", ia.ok("listar_membros", with(map[string]any{"role_id": role})), `"roles":["Mod"]`, `"total":1`, `"status":"offline"`)
	ia.ok("mudar_apelido", with(map[string]any{"user_id": w.ids["ana"], "nickname": "Aninha"}))
	contains(t, "por apelido", ia.ok("listar_membros", with(map[string]any{"q": "aninha"})), w.ids["ana"])
	ia.ok("por_de_castigo", with(map[string]any{"user_id": w.ids["caio"], "effects": []any{"speak"}, "duration": 60}))
	ia.ok("tirar_do_castigo", with(map[string]any{"user_id": w.ids["caio"]}))
	ia.ok("banir_membro", with(map[string]any{"user_id": w.ids["caio"], "reason": "teste"}))
	if text, _ := ia.call("listar_banidos", server); !strings.Contains(text, "teste") {
		t.Errorf("banidos = %s", text)
	}
	ia.ok("tirar_banimento", with(map[string]any{"user_id": w.ids["caio"]}))
	ia.ok("expulsar_membro", with(map[string]any{"user_id": w.ids["bia"]}))

	link := ia.ok("criar_link_de_convite", with(map[string]any{"expires_in": 3600, "max_uses": 1}))
	code, _ := link["code"].(string)
	contains(t, "convites", ia.ok("ver_convites_do_servidor", server), code)
	w.ai("bia").ok("entrar_no_servidor", map[string]any{"invite": "https://app.ex.com/convite/" + code})
	contains(t, "auditoria", ia.ok("ver_auditoria", with(map[string]any{"action": "member.ban"})), "member.ban", "teste")

	ia.ok("configurar_boas_vindas", with(map[string]any{"enabled": true, "message": "Oi!", "rules": []any{"Respeito"}}))
	ia.ok("configurar_boas_vindas", with(map[string]any{"message": "Olá!"}))
	contains(t, "boas-vindas", ia.ok("ver_boas_vindas", server), "Olá!", "Respeito", `"enabled":true`)
	ia.ok("editar_cartao_do_servidor", with(map[string]any{"description": "Servidor de teste", "banner_colors": []any{"#112233", "#445566"}, "games": []any{"Dota 2"}}))
	contains(t, "cartão", ia.ok("ver_cartao_do_servidor", server), "Servidor de teste", "Dota 2", "#112233")
	ia.ok("editar_servidor", with(map[string]any{"name": "Sala Nova", "icon_url": onePixel, "primary_channel_id": channel}))

	starts := time.Now().Add(48 * time.Hour).Format(time.RFC3339)
	event := idOf(ia.ok("criar_evento", with(map[string]any{"title": "Noite de jogos", "description": "Traga lanche", "starts_at": starts, "recurrence": "weekly"})))
	contains(t, "evento", ia.ok("editar_evento", with(map[string]any{"event_id": event, "title": "Noite de cartas"})), "Noite de cartas", "Traga lanche", "weekly")
	ia.ok("responder_evento", with(map[string]any{"event_id": event, "going": true}))
	contains(t, "eventos", ia.ok("listar_eventos", server), "Noite de cartas", `"going_count":1`, `"create":true`)
	ia.ok("cancelar_evento", with(map[string]any{"event_id": event}))

	emoji := idOf(ia.ok("criar_emoji", with(map[string]any{"name": "ponto", "image_url": onePixel})))
	contains(t, "emojis", ia.ok("listar_emojis", server), emoji, "ponto")
	ia.ok("renomear_emoji", with(map[string]any{"emoji_id": emoji, "name": "pontinho"}))
	ia.ok("apagar_emoji", with(map[string]any{"emoji_id": emoji}))
	ia.ok("apagar_cargo", with(map[string]any{"role_id": role}))
	ia.ok("apagar_canal", with(map[string]any{"channel_id": channel}))
	ia.ok("apagar_categoria", with(map[string]any{"category_id": category}))

	// Quem não administra não administra pela IA.
	bia := w.ai("bia")
	for name, args := range map[string]map[string]any{
		"criar_canal": {"name": "x"}, "criar_cargo": {"name": "x"}, "editar_servidor": {"name": "x"}, "banir_membro": {"user_id": w.ids["ana"]}, "criar_categoria": {"name": "x"}, "ver_auditoria": {}, "configurar_boas_vindas": {"message": "x"},
	} {
		bia.refused(name, with(args), "Não deu")
	}
	bia.refused("ver_servidor", map[string]any{"server_id": w.ids["ana"]}, "Não deu")
}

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

func TestDBForumEAmigosPelaIA(t *testing.T) {
	w := newMCPApp(t)
	forum := w.channel("ajuda", "forum", false)
	dono, ana, bia := w.ai("dono"), w.ai("ana"), w.ai("bia")
	dono.ok("configurar_forum", map[string]any{"channel_id": forum, "guidelines": "Pergunte bem.", "tags": []any{map[string]any{"name": "dúvida"}}})
	dono.ok("configurar_forum", map[string]any{"channel_id": forum, "require_tag": false, "default_sort": "created"})
	view := ana.ok("ver_forum", map[string]any{"channel_id": forum})
	contains(t, "fórum", view, "Pergunte bem.", "dúvida")
	tag := idOf(view["tags"].([]any)[0])
	post := ana.ok("criar_post", map[string]any{"channel_id": forum, "title": "Como entro?", "content": "Não achei.", "tag_ids": []any{tag}, "image_urls": []any{onePixel}})
	bia.ok("mandar_mensagem", map[string]any{"channel_id": idOf(post), "content": "Pelo convite."})
	contains(t, "posts", bia.ok("ver_forum", map[string]any{"channel_id": forum, "tag": tag}), "Como entro?", "Não achei.")
	contains(t, "post", ana.ok("ver_topico", map[string]any{"topic_id": idOf(post)}), w.ids["bia"])
	ana.ok("seguir_topico", map[string]any{"topic_id": idOf(post), "unfollow": true})
	dono.ok("editar_topico", map[string]any{"topic_id": idOf(post), "pinned": true})
	dono.ok("apagar_topico", map[string]any{"topic_id": idOf(post)})

	username := func(name string) string { return name + w.ids[name][:8] }
	if text, _ := ana.call("buscar_pessoas", map[string]any{"username": username("bia")}); !strings.Contains(text, w.ids["bia"]) {
		t.Errorf("busca = %s", text)
	}
	ana.ok("pedir_amizade", map[string]any{"username": "@" + username("bia")})
	contains(t, "pedidos", bia.ok("listar_amigos", map[string]any{"which": "pending"}), username("ana"), "incoming")
	bia.ok("responder_pedido_de_amizade", map[string]any{"username": username("ana"), "accept": true})
	contains(t, "amigos", ana.ok("listar_amigos", nil), username("bia"))
	contains(t, "relação", ana.ok("ver_relacao", map[string]any{"user_id": w.ids["bia"]}), `"type":"friend"`)
	ana.ok("bloquear_pessoa", map[string]any{"user_id": w.ids["bia"]})
	ana.ok("desbloquear_pessoa", map[string]any{"user_id": w.ids["bia"]})
	ana.refused("desfazer_amizade", map[string]any{"username": username("bia")}, "Não deu")
}
