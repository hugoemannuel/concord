package mcp

import (
	"testing"
	"time"
)

const (
	rolesJSON    = `[{"id":"#6","name":"Mod","permissions":4096,"position":3,"color":255,"color_style":"gradient","color_secondary":1},{"id":"#7","name":"@everyone","is_default":true,"permissions":1}]`
	channelsJSON = `[{"id":"#2","name":"geral","type":"text","overwrites":[{"target_type":"role","target_id":"#6","allow":1,"deny":512}]},{"id":"#3","name":"fechado","type":"text","overwrites":[{"target_type":"role","target_id":"#7","allow":0,"deny":1}]}]`
	layoutJSON   = `{"categories":[{"id":"#4","name":"Jogos","overwrites":[{"target_type":"role","target_id":"#6","allow":0,"deny":256}]}],"channels":[{"channel_id":"#2","category_id":"#4"},{"channel_id":"#3","category_id":null},{"channel_id":"#8","category_id":"#4"}]}`
)

// aServerAPI é um servidor pronto; extra troca ou acrescenta respostas.
func aServerAPI(extra map[string]string) map[string]string {
	out := map[string]string{
		"GET /api/servers/#1":            `{"server":{"id":"#1","name":"Sala","owner_id":"#9"},"members":[{"user_id":"#9","username":"ana","role_ids":["#6"]},{"user_id":"#5","username":"bia","nickname":"Bibi","role_ids":[]}],"roles":` + rolesJSON + `}`,
		"GET /api/servers/#1/channels":   channelsJSON,
		"GET /api/servers/#1/categories": layoutJSON,
		"GET /api/servers/#1/roles":      rolesJSON,
		"GET /api/presence":              `{"#9":"online"}`,
	}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

func refusing(route string) map[string]string { return aServerAPI(map[string]string{route: "403 {}"}) }

func TestFerramentasDeServidor(t *testing.T) {
	image := `"` + pixelURL + `"`
	png := "[imagem.png image/png map[]]"
	runCases(t, []toolCase{
		{tool: "ver_servidor", args: `{"server_id":"#1"}`, answers: aServerAPI(nil), says: []string{`"owner":true`, `"permissions":["MANAGE_MESSAGES"]`, `"color":"#0000ff"`, `"member_count":2`, `"channels":[{"id":"#3","name":"fechado","private":true`, `"name":"Jogos"`}},
		{name: "sem canais", tool: "ver_servidor", args: `{"server_id":"#1"}`, answers: refusing("GET /api/servers/#1/channels"), fails: true},
		{name: "sem categorias", tool: "ver_servidor", args: `{"server_id":"#1"}`, answers: refusing("GET /api/servers/#1/categories"), fails: true},
		{name: "não é membro", tool: "ver_servidor", args: `{"server_id":"#1"}`, answers: refusing("GET /api/servers/#1"), fails: true},
		{tool: "criar_servidor", args: `{"name":"Novo","icon_url":` + image + `}`, answers: map[string]string{"POST /api/servers": `{"id":"#1","name":"Novo"}`}, writes: []string{`POST /api/servers {"name":"Novo"}`, "POST /api/servers/#1/icon " + png}, says: []string{"#1"}},
		{tool: "editar_servidor", args: `{"server_id":"#1","name":"Outro","remove_icon":true,"primary_channel_id":"#2"}`, writes: []string{`PUT /api/servers/#1 {"name":"Outro"}`, "DELETE /api/servers/#1/icon", `PUT /api/servers/#1/primary-channel {"channel_id":"#2"}`}},
		{name: "nada", tool: "editar_servidor", args: `{"server_id":"#1"}`, fails: true, says: []string{"nada para mudar"}},
		{name: "em parte", tool: "editar_servidor", args: `{"server_id":"#1","name":"x","primary_channel_id":"#2"}`, answers: map[string]string{"PUT /api/servers/#1/primary-channel": `400 {"error":"não é de texto"}`}, writes: []string{`PUT /api/servers/#1 {"name":"x"}`, `PUT /api/servers/#1/primary-channel {"channel_id":"#2"}`}, says: []string{"nao_deu", "não é de texto"}},
		{tool: "editar_cartao_do_servidor", args: `{"server_id":"#1","description":"Oi","games":["Dota 2"],"theme":"oceano","banner_colors":["#aabbcc"],"banner_angle":90}`,
			writes: []string{`PUT /api/servers/#1/profile {"banner":{"angle":90,"colors":["#aabbcc"]},"description":"Oi","games":[{"name":"Dota 2"}],"theme":{"custom":{},"dim":50,"starter":"oceano"}}`}},
		{name: "com imagem", tool: "editar_cartao_do_servidor", args: `{"server_id":"#1","banner_image_url":` + image + `}`, answers: map[string]string{"POST /api/servers/#1/profile/image": `{"url":"/api/x"}`}, writes: []string{"POST /api/servers/#1/profile/image?use=banner " + png, `PUT /api/servers/#1/profile {"banner":{"image":"/api/x"}}`}},
		{name: "imagem recusada", tool: "editar_cartao_do_servidor", args: `{"server_id":"#1","banner_image_url":` + image + `}`, answers: map[string]string{"POST /api/servers/#1/profile/image": "415 {}"}, writes: []string{"POST /api/servers/#1/profile/image?use=banner " + png}, fails: true},
		{name: "nada", tool: "editar_cartao_do_servidor", args: `{"server_id":"#1"}`, fails: true},
		{tool: "listar_membros", args: `{"server_id":"#1","q":"@BIBI"}`, answers: aServerAPI(nil), says: []string{"bia", `"total":1`}},
		{name: "por cargo", tool: "listar_membros", args: `{"server_id":"#1","role_id":"#6"}`, answers: aServerAPI(nil), says: []string{`"roles":["Mod"]`, `"status":"online"`, `"owner":true`, `"total":1`}},
		{name: "ninguém", tool: "listar_membros", args: `{"server_id":"#1","q":"zé"}`, answers: aServerAPI(nil), says: []string{"Nada encontrado."}},
		{name: "não é membro", tool: "listar_membros", args: `{"server_id":"#1"}`, answers: refusing("GET /api/servers/#1"), fails: true},
		{name: "sem status", tool: "listar_membros", args: `{"server_id":"#1"}`, answers: refusing("GET /api/presence"), fails: true},
		{tool: "mudar_cargos_do_membro", args: `{"server_id":"#1","user_id":"#5","add_role_ids":["#6"],"remove_role_ids":["#7"]}`, answers: map[string]string{"DELETE /api/servers/#1/members/#5/roles/#7": `403 {"error":"não","code":"role_hierarchy"}`, "PUT /api/servers/#1/members/#5/roles/#6": `{"role_ids":["#6"]}`},
			writes: []string{"PUT /api/servers/#1/members/#5/roles/#6", "DELETE /api/servers/#1/members/#5/roles/#7"}, says: []string{"nao_deu", "deu #6", `"role_ids":["#6"]`}},
		{name: "nada", tool: "mudar_cargos_do_membro", args: `{"server_id":"#1","user_id":"#5"}`, fails: true},
		{tool: "ver_convites_do_servidor", args: `{"server_id":"#1"}`, answers: map[string]string{"GET /api/servers/#1/invite-code": `{"code":"ABCD2345"}`, "GET /api/servers/#1/invite-name": "403 {}", "GET /api/servers/#1/invite-links": `[{"id":"#2","code":"XX","max_uses":5}]`, "GET /api/servers/#1/invites": "[]"}, says: []string{"ABCD2345", `"max_uses":5`}},
		{name: "nada visível", tool: "ver_convites_do_servidor", args: `{"server_id":"#1"}`, answers: map[string]string{"GET /api/servers/#1/invite-code": "403 {}", "GET /api/servers/#1/invite-name": "403 {}", "GET /api/servers/#1/invite-links": "403 {}", "GET /api/servers/#1/invites": "403 {}"}, fails: true},
		{tool: "nome_do_convite", args: `{"server_id":"#1","name":"turma"}`, answers: map[string]string{"GET /api/servers/#1/invite-name/check": `{"available":true}`}, writes: []string{`PUT /api/servers/#1/invite-name {"name":"turma"}`}},
		{name: "ocupado", tool: "nome_do_convite", args: `{"server_id":"#1","name":"turma"}`, answers: map[string]string{"GET /api/servers/#1/invite-name/check": `{"available":false,"reason":"taken"}`}, fails: true, says: []string{"taken"}},
		{name: "tirar", tool: "nome_do_convite", args: `{"server_id":"#1","remove":true}`, writes: []string{"DELETE /api/servers/#1/invite-name"}},
		{name: "sem nome", tool: "nome_do_convite", args: `{"server_id":"#1"}`, fails: true},
		{name: "sem permissão", tool: "nome_do_convite", args: `{"server_id":"#1","name":"x"}`, answers: map[string]string{"GET /api/servers/#1/invite-name/check": "403 {}"}, fails: true},
	})
}

func TestFerramentasDeCanalECargo(t *testing.T) {
	const rule = "/api/servers/#1/channels/#2/overwrites/role/#6"
	runCases(t, []toolCase{
		{tool: "criar_canal", args: `{"server_id":"#1","name":" Papo  Bom ","slowmode_seconds":5,"private":true,"role_ids":["#6"]}`, answers: map[string]string{"POST /api/servers/#1/channels": `{"id":"#2","name":"papo-bom"}`},
			writes: []string{`POST /api/servers/#1/channels {"name":"papo-bom","private":true,"role_ids":["#6"]}`, `PUT /api/servers/#1/channels/#2 {"name":"papo-bom","slowmode_seconds":5}`}},
		{name: "sem nome", tool: "criar_canal", args: `{"server_id":"#1","name":"  "}`, fails: true},
		{name: "aberto com lista", tool: "criar_canal", args: `{"server_id":"#1","name":"x","role_ids":["#6"]}`, fails: true, says: []string{"private: true"}},
		{name: "recusado", tool: "criar_canal", args: `{"server_id":"#1","name":"x"}`, answers: refusing("POST /api/servers/#1/channels"), writes: []string{`POST /api/servers/#1/channels {"name":"x"}`}, fails: true},
		{tool: "editar_canal", args: `{"server_id":"#1","channel_id":"#2","slowmode_seconds":0}`, answers: aServerAPI(nil), writes: []string{`PUT /api/servers/#1/channels/#2 {"name":"geral","slowmode_seconds":0}`}},
		{name: "nome", tool: "editar_canal", args: `{"server_id":"#1","channel_id":"#2","name":"Novo Nome"}`, writes: []string{`PUT /api/servers/#1/channels/#2 {"name":"novo-nome"}`}},
		{name: "nada", tool: "editar_canal", args: `{"server_id":"#1","channel_id":"#2"}`, fails: true},
		{name: "de outro servidor", tool: "editar_canal", args: `{"server_id":"#1","channel_id":"#8","user_limit":1}`, answers: aServerAPI(nil), fails: true, says: []string{"não é deste servidor"}},
		{tool: "mover_canal", args: `{"server_id":"#1","channel_id":"#2","before_id":"#3"}`, answers: aServerAPI(nil), writes: []string{`PUT /api/servers/#1/categories/channels/#2 {"before_id":"#3","category_id":"#4"}`}},
		{name: "para fora", tool: "mover_canal", args: `{"server_id":"#1","channel_id":"#2","no_category":true}`, writes: []string{`PUT /api/servers/#1/categories/channels/#2 {"before_id":null,"category_id":null}`}},
		{name: "desconhecido", tool: "mover_canal", args: `{"server_id":"#1","channel_id":"#5"}`, answers: aServerAPI(nil), fails: true},
		{name: "sem leitura", tool: "mover_canal", args: `{"server_id":"#1","channel_id":"#2"}`, answers: refusing("GET /api/servers/#1/categories"), fails: true},
		{tool: "criar_categoria", args: `{"server_id":"#1","name":"X","private":true,"user_ids":["#5"]}`, answers: aServerAPI(nil), writes: []string{`POST /api/servers/#1/categories {"member_ids":["#5"],"name":"X","private":true}`}, says: []string{"veja o id em ver_servidor"}},
		{name: "aberta com lista", tool: "criar_categoria", args: `{"server_id":"#1","name":"X","user_ids":["#5"]}`, fails: true},
		{name: "recusada", tool: "criar_categoria", args: `{"server_id":"#1","name":"X"}`, answers: refusing("POST /api/servers/#1/categories"), writes: []string{`POST /api/servers/#1/categories {"name":"X"}`}, fails: true},
		{tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#4","private":true,"role_ids":["#6"]}`, answers: aServerAPI(nil), writes: []string{`PUT /api/servers/#1/categories/#4 {"name":"Jogos","private":true,"role_ids":["#6"]}`}},
		{name: "nome", tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#4","name":"Y"}`, writes: []string{`PUT /api/servers/#1/categories/#4 {"name":"Y"}`}},
		{name: "fecharia para todos", tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#4","private":true}`, fails: true, says: []string{"refaz a lista"}},
		{name: "lista sem private", tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#4","role_ids":["#6"]}`, fails: true},
		{name: "desconhecida", tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#5","private":false}`, answers: aServerAPI(nil), fails: true},
		{name: "sem leitura", tool: "editar_categoria", args: `{"server_id":"#1","category_id":"#4","private":false}`, answers: refusing("GET /api/servers/#1/categories"), fails: true},
		{tool: "ver_permissoes", args: `{"server_id":"#1","category_id":"#4"}`, answers: aServerAPI(nil), says: []string{`"deny":["SEND_MESSAGES"]`}},
		{name: "dois alvos", tool: "ver_permissoes", args: `{"server_id":"#1","category_id":"#4","channel_id":"#2"}`, fails: true},
		{name: "sem leitura", tool: "ver_permissoes", args: `{"server_id":"#1","category_id":"#4"}`, answers: refusing("GET /api/servers/#1/categories"), fails: true},
		{tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#2","role_id":"#6","allow":["ATTACH_FILES"],"deny":["ADD_REACTIONS"]}`, answers: aServerAPI(nil), writes: []string{"PUT " + rule + ` {"allow":513,"deny":1024}`}, says: []string{`"allow":["ATTACH_FILES","VIEW_CHANNEL"]`}},
		{name: "volta a herdar tudo", tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#2","role_id":"#6","inherit":["ATTACH_FILES","VIEW_CHANNEL"]}`, answers: aServerAPI(nil), writes: []string{"DELETE " + rule}},
		{name: "pessoa na categoria", tool: "mudar_permissoes", args: `{"server_id":"#1","category_id":"#4","user_id":"#5","deny":["VIEW_CHANNEL"]}`, answers: aServerAPI(nil), writes: []string{`PUT /api/servers/#1/categories/#4/overwrites/member/#5 {"allow":0,"deny":1}`}},
		{name: "recusada", tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#2","role_id":"#6","deny":["VIEW_CHANNEL"]}`, answers: refusing("PUT " + rule), writes: []string{"PUT " + rule + ` {"allow":0,"deny":513}`}, fails: true},
		{name: "cargo e pessoa", tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#2","role_id":"#6","user_id":"#5","deny":["SPEAK"]}`, fails: true},
		{name: "contraditória", tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#2","role_id":"#6","allow":["SPEAK"],"deny":["SPEAK"]}`, fails: true},
		{name: "canal desconhecido", tool: "mudar_permissoes", args: `{"server_id":"#1","channel_id":"#8","role_id":"#6","deny":["SPEAK"]}`, answers: aServerAPI(nil), fails: true},

		{tool: "criar_cargo", args: `{"server_id":"#1","name":"X","color":"#ff0000","style":"solid","permissions":["KICK_MEMBERS"]}`, writes: []string{`POST /api/servers/#1/roles {"color":16711680,"color_style":"solid","name":"X","permissions":32}`}},
		{name: "cor ruim", tool: "criar_cargo", args: `{"server_id":"#1","name":"X","color":"red"}`, fails: true, says: []string{"#rrggbb"}},
		{tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#6","color":"#aabbcc","add_permissions":["KICK_MEMBERS"],"remove_permissions":["MANAGE_MESSAGES"]}`, answers: aServerAPI(nil), writes: []string{`PATCH /api/servers/#1/roles/#6 {"color":11189196,"color_style":"gradient","permissions":32}`}},
		{name: "sem cor", tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#6","remove_color":true}`, answers: aServerAPI(nil), writes: []string{`PATCH /api/servers/#1/roles/#6 {"clear_color":true}`}},
		{name: "cor ruim", tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#6","color":"x"}`, fails: true},
		{name: "nada", tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#6"}`, fails: true},
		{name: "desconhecido", tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#5","name":"x"}`, answers: aServerAPI(nil), fails: true},
		{name: "sem leitura", tool: "editar_cargo", args: `{"server_id":"#1","role_id":"#6","name":"x"}`, answers: refusing("GET /api/servers/#1/roles"), fails: true},
	})
}

func TestFerramentasDeEventoEEmoji(t *testing.T) {
	future := time.Now().Add(24 * time.Hour).UTC().Format(time.RFC3339)
	event := func(next string) map[string]string {
		return map[string]string{"GET /api/servers/#1/events": `[{"id":"#2","title":"Jogo","description":"Lanche","starts_at":"2020-01-01T00:00:00Z","next_start_at":"` + next + `","recurrence":"weekly","recurrence_count":5,"occurrences_done":2,"duration_minutes":60}]`}
	}
	body := func(starts, count string) string {
		return `PATCH /api/servers/#1/events/#2 {"description":"Lanche","duration_minutes":60,"recurrence":"weekly","recurrence_count":` + count + `,"starts_at":"` + starts + `","title":"Novo"}`
	}
	png := dataURL("image/png", []byte("\x89PNG\r\n\x1a\n"))
	jpg := dataURL("image/jpeg", []byte("\xff\xd8\xff"))
	runCases(t, []toolCase{
		{name: "entre uma vez e outra", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#2","title":"Novo"}`, answers: event(future), writes: []string{body(future, "3")}},
		{name: "acontecendo", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#2","title":"Novo"}`, answers: event("2020-01-08T00:00:00Z"), writes: []string{body("2020-01-01T00:00:00Z", "5")}},
		{name: "nada", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#2"}`, fails: true},
		{name: "desconhecido", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#3","title":"x"}`, answers: event(future), fails: true},
		{name: "sem leitura", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#2","title":"x"}`, answers: map[string]string{"GET /api/servers/#1/events": "403 {}"}, fails: true},
		{name: "imagem ruim", tool: "editar_evento", args: `{"server_id":"#1","event_id":"#2","banner_url":"data:x"}`, answers: event(future), fails: true, says: []string{"base64"}},
		{tool: "listar_emojis", args: `{"server_id":"#1"}`, answers: map[string]string{"GET /api/emojis": `[{"server_id":"#1","emojis":[{"id":"#2","name":"a"}]},{"server_id":"#3","emojis":[{"id":"#4","name":"b"}]}]`, "GET /api/servers/#1/stickers": `[{"id":"#5","name":"c"}]`}, says: []string{`"name":"a"`, `"name":"c"`}},
		{name: "todos", tool: "listar_emojis", args: `{}`, answers: map[string]string{"GET /api/emojis": `[]`, "GET /api/stickers": `[{"server_id":"#3","server_name":"S","stickers":[{"id":"#4","name":"b"}]}]`}, says: []string{`"name":"b"`}},
		{tool: "criar_emoji", args: `{"server_id":"#1","name":"oi","image_url":"` + png + `"}`, writes: []string{"POST /api/servers/#1/emojis [imagem.png image/png map[name:[oi]]]"}},
		{name: "figurinha", tool: "criar_emoji", args: `{"server_id":"#1","kind":"sticker","name":"oi","image_url":"` + png + `"}`, writes: []string{"POST /api/servers/#1/stickers [imagem.png image/png map[name:[oi]]]"}},
		{name: "figurinha em jpg", tool: "criar_emoji", args: `{"server_id":"#1","kind":"sticker","name":"oi","image_url":"` + jpg + `"}`, writes: []string{"POST /api/servers/#1/stickers [imagem.jpeg image/jpeg map[name:[oi]]]"}},
	})
}
