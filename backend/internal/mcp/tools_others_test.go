package mcp

import (
	"context"
	"errors"
	"io"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
)

func TestMontarServidor(t *testing.T) {
	fresh := func(extra map[string]string) map[string]string {
		out := aServerAPI(map[string]string{"POST /api/servers": `{"id":"#1","name":"Clube"}`, "POST /api/servers/#1/roles": `{"id":"#8","name":"Curadoria","permissions":4096}`, "POST /api/servers/#1/channels": `{"id":"#2","name":"novo"}`})
		for k, v := range extra {
			out[k] = v
		}
		return out
	}
	const over = "PUT /api/servers/#1/channels/#2/overwrites/role/"
	runCases(t, []toolCase{
		{tool: "montar_servidor", args: `{"name":"Clube","description":"Ler","roles":[{"name":"Curadoria"},{"name":"mod"}],"channels":[{"name":"Novo","only_roles":["Curadoria"],"read_only":true}]}`, answers: fresh(nil),
			writes: []string{`POST /api/servers {"name":"Clube"}`, `PUT /api/servers/#1/profile {"description":"Ler"}`, `POST /api/servers/#1/roles {"name":"Curadoria","permissions":0}`, `POST /api/servers/#1/channels {"name":"novo","private":true,"role_ids":["#8"]}`,
				over + `#6 {"allow":257,"deny":512}`, over + `#8 {"allow":256,"deny":0}`, over + `#7 {"allow":0,"deny":256}`}, says: []string{`"canais"`, `"cargos"`}},
		{name: "categoria que existe recebe canais", tool: "montar_servidor", args: `{"server_id":"#1","categories":[{"name":"JOGOS","channels":[{"name":"x"},{"name":"Fechado","read_only":true}]}]}`, answers: fresh(nil),
			writes: []string{`POST /api/servers/#1/channels {"category_id":"#4","name":"x"}`, `PUT /api/servers/#1/categories/channels/#3 {"category_id":"#4"}`}, says: []string{"ja_existia", "ficou com as que tinha"}},
		{name: "categoria que existe não vira privada", tool: "montar_servidor", args: `{"server_id":"#1","categories":[{"name":"Jogos","only_roles":["Mod"],"channels":[{"name":"x"}]}]}`, answers: fresh(nil), says: []string{"nenhum canal dela foi criado"}},
		{name: "categoria que falha não solta os canais", tool: "montar_servidor", args: `{"server_id":"#1","categories":[{"name":"Nova","only_roles":["Mod"],"channels":[{"name":"x"}]}]}`, answers: fresh(map[string]string{"POST /api/servers/#1/categories": "403 {}"}),
			writes: []string{`POST /api/servers/#1/categories {"name":"Nova","private":true,"role_ids":["#6"]}`}, says: []string{"nao_deu"}},
		{name: "cargo desconhecido", tool: "montar_servidor", args: `{"server_id":"#1","categories":[{"name":"N","only_roles":["Nada"]}],"channels":[{"name":"y","only_roles":["Nada"]}]}`, answers: fresh(nil), says: []string{"não existe no servidor"}},
		{name: "falhas em parte", tool: "montar_servidor", args: `{"server_id":"#1","roles":[{"name":"R"}],"channels":[{"name":"y"}]}`, answers: fresh(map[string]string{"POST /api/servers/#1/roles": "403 {}", "POST /api/servers/#1/channels": "403 {}"}),
			writes: []string{`POST /api/servers/#1/roles {"name":"R","permissions":0}`, `POST /api/servers/#1/channels {"name":"y"}`}, says: []string{"cargo R", "canal y"}},
		{name: "leitura falha devolve o id", tool: "montar_servidor", args: `{"name":"Clube"}`, answers: fresh(map[string]string{"GET /api/servers/#1/roles": "500 {}"}), writes: []string{`POST /api/servers {"name":"Clube"}`}, says: []string{"#1", "repita com server_id"}},
		{name: "categorias ilegíveis", tool: "montar_servidor", args: `{"server_id":"#1"}`, answers: fresh(map[string]string{"GET /api/servers/#1/categories": "403 {}"}), says: []string{"nao_deu"}},
		{name: "canais ilegíveis", tool: "montar_servidor", args: `{"server_id":"#1"}`, answers: fresh(map[string]string{"GET /api/servers/#1/channels": "403 {}"}), says: []string{"nao_deu"}},
		{name: "regra ilegível", tool: "montar_servidor", args: `{"server_id":"#1","channels":[{"name":"z","read_only":true}]}`, answers: fresh(map[string]string{"PUT /api/servers/#1/channels/#2/overwrites/role/#6": "403 {}"}), writes: []string{`POST /api/servers/#1/channels {"name":"z"}`, over + `#6 {"allow":257,"deny":512}`}, says: []string{"só leitura em z"}},
		{name: "servidor recusado", tool: "montar_servidor", args: `{"name":"x"}`, answers: map[string]string{"POST /api/servers": "400 {}"}, writes: []string{`POST /api/servers {"name":"x"}`}, fails: true},
		{name: "cor ruim, nada é criado", tool: "montar_servidor", args: `{"name":"x","roles":[{"name":"a","color":"roxo"}]}`, fails: true},
		{name: "sem nome", tool: "montar_servidor", args: `{"name":" "}`, fails: true},
		{name: "canais demais", tool: "montar_servidor", args: `{"name":"x","categories":[{"name":"a","channels":[` + strings.TrimSuffix(strings.Repeat(`{"name":"c"},`, 61), ",") + `]}]}`, fails: true, says: []string{"61 canais"}},
	})
}

func TestFerramentasDeBotWebhookEPlugin(t *testing.T) {
	bot := map[string]string{"POST /api/bots": `{"bot":{"id":"#3","name":"Robô"},"token":"sb_segredo"}`}
	rules := `"rules":[{"name":"oi","trigger":{"type":"member_join"},"actions":[]}]`
	sentRules := `PUT /api/bots/#3/rules {"rules":[{"actions":[],"name":"oi","trigger":{"type":"member_join"}}]}`
	hook := `{"id":"#4","name":"CI","token":"t","path":"/api/webhooks/#4/t"}`
	runCases(t, []toolCase{
		{tool: "criar_bot_com_regras", args: `{"name":"Robô","reads_messages":true,"server_id":"#1",` + rules + `}`, answers: bot,
			writes: []string{`POST /api/bots {"name":"Robô"}`, `PATCH /api/bots/#3 {"reads_messages":true}`, sentRules, `PUT /api/servers/#1/bots/#3 {"permissions":9473,"reads_messages":true}`}, says: []string{"#3"}},
		{name: "regra ruim devolve o id e o erro", tool: "criar_bot_com_regras", args: `{"name":"Robô","permissions":["KICK_MEMBERS"],` + rules + `}`, answers: map[string]string{"POST /api/bots": bot["POST /api/bots"], "PUT /api/bots/#3/rules": `400 {"error":"regra","errors":[{"path":"rules[0].actions"}]}`},
			writes: []string{`POST /api/bots {"name":"Robô"}`, sentRules}, says: []string{"#3", "rules[0].actions", "salvar_regras_do_bot"}},
		{name: "limite de bots", tool: "criar_bot_com_regras", args: `{"name":"R",` + rules + `}`, answers: map[string]string{"POST /api/bots": `409 {"error":"você já tem 10 bots"}`}, writes: []string{`POST /api/bots {"name":"R"}`}, fails: true},
		{tool: "editar_bot", args: `{"bot_id":"#3","default_permissions":["SEND_MESSAGES"]}`, writes: []string{`PATCH /api/bots/#3 {"default_permissions":256}`}},
		{name: "nada", tool: "editar_bot", args: `{"bot_id":"#3"}`, fails: true},
		{tool: "imagem_do_bot", args: `{"bot_id":"#3","which":"avatar","remove":true}`, writes: []string{"DELETE /api/bots/#3/avatar"}},
		{tool: "vitrine_de_bots", args: `{"q":"dado"}`, answers: map[string]string{"GET /api/bots/directory": `[{"id":"#3","name":"Dado","default_permissions":256}]`}, says: []string{"SEND_MESSAGES"}},
		{name: "em objeto", tool: "vitrine_de_bots", args: `{}`, answers: map[string]string{"GET /api/bots/directory": `{"bots":[{"id":"#3","name":"Dado"}]}`}, says: []string{"Dado"}},
		{tool: "listar_bots_do_servidor", args: `{"server_id":"#1"}`, answers: map[string]string{"GET /api/servers/#1/bots": `[{"bot":{"id":"#3","name":"Dado"},"permissions":1}]`}, says: []string{"VIEW_CHANNEL", "Dado"}},
		{tool: "criar_webhook", args: `{"channel_id":"#2","name":"CI"}`, answers: map[string]string{"POST /api/channels/#2/webhooks": hook}, writes: []string{`POST /api/channels/#2/webhooks {"name":"CI"}`}, says: []string{"https://app.ex.com/api/webhooks/#4/t"}},
		{tool: "listar_webhooks", args: `{"server_id":"#1"}`, answers: map[string]string{"GET /api/servers/#1/webhooks": "[" + hook + "]"}, says: []string{"CI"}},
		{name: "sem lugar", tool: "listar_webhooks", args: `{}`, fails: true},
		{tool: "editar_webhook", args: `{"webhook_id":"#4","name":"x","remove_avatar":true}`, writes: []string{`PATCH /api/webhooks/#4 {"name":"x"}`, "DELETE /api/webhooks/#4/avatar"}},
		{name: "nada", tool: "editar_webhook", args: `{"webhook_id":"#4"}`, fails: true},
		{tool: "criar_plugin", args: `{"name":"P","description":"d","html":"<b>"}`, writes: []string{`POST /api/plugins {"description":"d","html":"\u003cb\u003e","name":"P","permissions":[],"source":"hosted"}`}},
		{tool: "ver_plugin", args: `{"plugin_id":"#5"}`, answers: map[string]string{"GET /api/plugins/#5": `{"id":"#5","name":"P"}`, "GET /api/plugins/#5/versions": `[{"version":2}]`}, says: []string{`"version":2`}},
		{name: "de outra pessoa", tool: "ver_plugin", args: `{"plugin_id":"#5"}`, answers: map[string]string{"GET /api/plugins/#5": `{"id":"#5","name":"P"}`, "GET /api/plugins/#5/versions": "403 {}"}, says: []string{`"name":"P"`}},
		{name: "uma versão", tool: "ver_plugin", args: `{"plugin_id":"#5","version":"2"}`, answers: map[string]string{"GET /api/plugins/#5/versions/2": `{"html":"<b>"}`}, says: []string{"html"}},
		{name: "não existe", tool: "ver_plugin", args: `{"plugin_id":"#5"}`, answers: map[string]string{"GET /api/plugins/#5": "404 {}"}, fails: true},
		{name: "vitrine", tool: "listar_plugins", args: `{"which":"catalog"}`, answers: map[string]string{"GET /api/plugins": `[{"id":"#5","name":"P"}]`}, says: []string{"P"}},
		{name: "do servidor", tool: "listar_plugins", args: `{"which":"server","server_id":"#1"}`, answers: map[string]string{"GET /api/servers/#1/plugins": `[{"id":"#5","name":"P"}]`}, says: []string{"P"}},
	})
	// O token do bot não entra na conversa com a IA.
	for _, name := range []string{"criar_bot", "criar_bot_com_regras"} {
		api := &fakeAPI{answers: bot}
		arguments := `{"name":"Robô"}`
		if name != "criar_bot" {
			arguments = `{"name":"Robô",` + rules + `}`
		}
		if text, _ := api.use(t, name, arguments); strings.Contains(text, "sb_segredo") || !strings.Contains(text, "#3") {
			t.Errorf("%s = %s", name, text)
		}
	}
}

func TestFerramentasDePessoa(t *testing.T) {
	me := map[string]string{"GET /api/users/me": `{"id":"#9","display_name":"Ana","bio":"antes","pronouns":"ela","links":[{"url":"https://a.com"}],"name_style":{"font":"retro"}}`}
	runCases(t, []toolCase{
		{tool: "editar_perfil", args: `{"bio":""}`, answers: me, writes: []string{`PUT /api/users/me/profile {"bio":"","display_name":"Ana","links":[{"url":"https://a.com"}],"pronouns":"ela"}`}},
		{name: "links", tool: "editar_perfil", args: `{"links":["https://b.com"]}`, answers: me, writes: []string{`PUT /api/users/me/profile {"bio":"antes","display_name":"Ana","links":[{"url":"https://b.com"}],"pronouns":"ela"}`}},
		{name: "nada", tool: "editar_perfil", args: `{}`, fails: true},
		{name: "sem leitura", tool: "editar_perfil", args: `{"bio":"x"}`, answers: map[string]string{"GET /api/users/me": "403 {}"}, fails: true},
		{tool: "editar_perfil_no_servidor", args: `{"server_id":"#1","bio":"x","reset":["pronouns"]}`, writes: []string{`PATCH /api/servers/#1/my-profile {"bio":"x","pronouns":null}`}},
		{tool: "escolher_moldura", args: `{}`, writes: []string{"DELETE /api/users/me/decoration"}},
		{name: "pedidos", tool: "listar_amigos", args: `{"which":"pending","q":"bi"}`, answers: map[string]string{"GET /api/friends/pending": `[{"user_id":"#5","username":"bia","direction":"incoming"},{"user_id":"#6","username":"caio"}]`}, says: []string{"bia", `"total":1`}},
		{name: "falha", tool: "listar_amigos", args: `{}`, answers: map[string]string{"GET /api/friends": "403 {}"}, fails: true},
	})
	for want, m := range map[string]map[string]any{
		"": {}, "Ana": {"display_name": "Ana"}, "@ana": {"username": "ana"}, "Ana (@ana)": {"display_name": "Ana", "username": "ana"},
	} {
		if got := person(m); got != want {
			t.Errorf("person(%v) = %q", m, got)
		}
	}
}

// oneImage responde sempre os mesmos bytes, como a internet faria.
type oneImage struct {
	data string
	err  error
}

func (o oneImage) Open(context.Context, string) (io.ReadCloser, error) {
	return io.NopCloser(strings.NewReader(o.data)), o.err
}

func TestImagemDaInternet(t *testing.T) {
	const png = "\x89PNG\r\n\x1a\n"
	for name, tc := range map[string]struct {
		url     string
		fetch   oneImage
		file    string
		problem string
	}{
		"com nome":     {"https://ex.com/a/gato.png?x=1", oneImage{data: png}, "gato.png", ""},
		"sem nome":     {"https://ex.com/", oneImage{data: png}, "imagem.png", ""},
		"em data":      {dataURL("image/png", []byte(png)), oneImage{}, "imagem.png", ""},
		"fora do ar":   {"https://ex.com/a.png", oneImage{err: errors.New("endereço bloqueado 10.0.0.1")}, "", "não deu para baixar"},
		"não é imagem": {"https://ex.com/a.png", oneImage{data: "<html>"}, "", "não é de uma imagem"},
		"vazia":        {"https://ex.com/a.png", oneImage{}, "", "vazia"},
		"gigante":      {"https://ex.com/a.png", oneImage{data: png + strings.Repeat("a", maxImage)}, "", "10 MB"},
		"data ruim":    {"data:image/png,abc", oneImage{}, "", "base64"},
	} {
		c := &caller{images: tc.fetch, turns: newTurns(), cred: apicredential.Credential{UserID: "ana"}}
		var got image
		_, err := c.sendImage(t.Context(), tc.url, func(img image) (any, error) { got = img; return nil, nil })
		if got.name != tc.file || (err == nil) != (tc.problem == "") || (err != nil && (!strings.Contains(err.Error(), tc.problem) || strings.Contains(err.Error(), "10.0.0.1"))) {
			t.Errorf("%s = %q, %v", name, got.name, err)
		}
	}
}
