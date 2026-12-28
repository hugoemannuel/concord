package mcp

import (
	"context"
	"errors"
	"net/url"
)

const (
	aBot         = "/api/bots/{bot_id}"
	botRules     = aBot + "/rules"
	serverBots   = aServer + "/bots"
	installedBot = serverBots + "/{bot_id}"
)

var (
	botID     = id("bot_id", "").must()
	botParams = []param{text("description", "O que o bot faz.").max(400), text("bio", "").max(190), text("accent_color", "#rrggbb."), oneOf("visibility", "private: só o dono instala.", "private", "public"),
		flag("reads_messages", "Pede para ler as mensagens dos canais. Sem isso, só recebe quem o menciona, as DMs e os comandos."), permissionList("default_permissions", "Sugeridas ao instalar."), text("interactions_url", "Endereço https do bot com código.")}
	rules = list("rules", "Troca a lista inteira.", schema{"type": "object"}).max(50)
)

const ruleHelp = `Cada regra: {"name","trigger","conditions"?,"actions"}. trigger.type: command (name, description, options), message (match contains|equals|starts_with, text), mention, member_join, member_leave, reaction (emoji, message_id?), button (custom_id), schedule (every_minutes de 5 a 10080, ou daily_at "HH:MM" e weekdays 0-6). conditions: channel_ids, role_ids, managers_only (só quem tem Gerenciar servidor), cooldown_seconds. actions (até 5) type: reply (content, embeds, components, ephemeral?) e random_reply (options) só onde alguém usou ou escreveu algo, uma por regra; send_message (channel_id, content, embeds, components); dm (content); react (emoji); add_role, remove_role, toggle_role (role_id); delete_message; open_ticket (content, embeds, components, role_ids de quem atende?), que cria um canal privado para quem usou e a equipe, e close_ticket, que o apaga, só em command e button. Textos aceitam {usuario}, {usuario.nome}, {servidor}, {servidor.membros}, {canal}, {mensagem}, {opcao.NOME}, {contador:NOME}, {membro.aleatorio}, {numero:1-100}, {aleatorio:a|b}.`

const ruleExample = `{"rules":[{"name":"Boas-vindas","trigger":{"type":"member_join"},"actions":[{"type":"send_message","channel_id":"…","content":"Oi, {usuario}!"}]}]}`

var botTools = []tool{
	{name: "listar_bots", title: "Listar os meus bots", desc: "Lista os bots da pessoa.", routes: []string{"GET /api/bots"}, shape: each(shapeBot)},
	{name: "ver_bot", title: "Ver bot", desc: "Mostra a ficha de um bot da pessoa ou público.", params: []param{botID}, routes: []string{"GET " + aBot}, shape: one(shapeBot)},
	{name: "vitrine_de_bots", title: "Vitrine de bots", desc: "Procura bots prontos para instalar.", params: []param{text("q", "")}, routes: []string{"GET /api/bots/directory"}, shape: shapeBots},
	{name: "criar_bot", title: "Criar bot", desc: "Cria um bot vazio. Para um bot pronto com regras, use criar_bot_com_regras. O token (só para bot com código) a pessoa gera no app, em Configurações, Bots e API.", effect: writes,
		params: []param{text("name", "").max(32).must(), text("username", "O @; sem ele, sai do nome.").max(32), text("description", "").max(400)}, routes: []string{"POST /api/bots"}, shape: newBot},
	{name: "editar_bot", title: "Editar bot", desc: "Muda a ficha de um bot da pessoa. Só mexe no que você mandar.", effect: writes, params: append([]param{botID, text("name", "").max(32)}, botParams...), routes: []string{"PATCH " + aBot}, run: editBot, shape: one(shapeBot)},
	{name: "imagem_do_bot", title: "Foto ou banner do bot", desc: "Troca ou tira a foto ou o banner de um bot.", effect: writes, params: []param{botID, oneOf("which", "", "avatar", "banner").must(), imageParam("image_url", ""), flag("remove", "")},
		routes: []string{"POST " + aBot + "/avatar", "DELETE " + aBot + "/avatar", "POST " + aBot + "/banner", "DELETE " + aBot + "/banner"}, run: func(ctx context.Context, c *caller, a args) (any, error) {
			steps := newSteps()
			steps.image(ctx, c, a, aBot+"/"+a.str("which"), "image_url", "remove", nil)
			if err := steps.err(); err != nil {
				return nil, err
			}
			return steps.with(nil), nil
		}},
	{name: "apagar_bot", title: "Apagar bot", desc: "Apaga um bot da pessoa e o tira de todos os servidores. Não tem volta.", effect: destroys, params: []param{botID}, routes: []string{"DELETE " + aBot}, shape: done},
	{name: "pedir_vitrine_do_bot", title: "Pôr bot na vitrine", desc: "Pede ao time para mostrar o bot na vitrine, ou tira.", effect: writes, params: []param{botID, flag("remove", "")}, routes: []string{"POST " + aBot + "/listing", "DELETE " + aBot + "/listing"}, run: toggle("remove"), shape: done},
	{name: "onde_instalar_bot", title: "Ver onde dá para instalar", desc: "Lista os servidores em que a pessoa pode pôr este bot, se ele já está lá e as permissões que ela pode dar.", params: []param{botID},
		routes: []string{"GET " + aBot + "/servers"}, shape: each(shapeTarget)},
	{name: "ver_comandos_do_bot", title: "Ver comandos do bot", desc: "Lista os comandos com barra de um bot da pessoa.", params: []param{botID}, routes: []string{"GET " + aBot + "/commands"}, shape: asWhole},
	{name: "salvar_comandos_do_bot", title: "Salvar comandos do bot", desc: "Troca a lista inteira de comandos com barra de um bot com código. Num bot sem código, os comandos saem das regras. type da opção: string, integer, number, boolean, user, channel ou role.", effect: destroys,
		params: []param{botID, list("commands", "", objectSchema(text("name", "Minúsculas, sem espaço.").must(), text("description", "").max(100).must(), list("options", `{"name","description","type","required"?,"choices"?:[{"name","value"}],"min"?,"max"?}`, schema{"type": "object"}).max(25))).max(50).must()},
		routes: []string{"PUT " + aBot + "/commands"}, run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.api(ctx, "PUT "+aBot+"/commands", a, nil, a["commands"])
		}, example: `{"bot_id":"…","commands":[{"name":"dado","description":"Rola um dado","options":[{"name":"lados","description":"Quantos lados","type":"integer","min":2,"max":100}]}]}`},
	{name: "ver_regras_do_bot", title: "Ver regras do bot", desc: "Mostra as regras de um bot sem código.", params: []param{botID}, routes: []string{"GET " + botRules}, shape: asWhole},
	{name: "conferir_regras_do_bot", title: "Conferir regras", desc: "Confere as regras sem salvar e devolve o que corrigir. " + ruleHelp, params: []param{botID, rules.must()}, routes: []string{"POST " + botRules + "/validate"}, shape: asWhole},
	{name: "salvar_regras_do_bot", title: "Salvar regras do bot", desc: "Troca as regras de um bot sem código. Leia as atuais antes (ver_regras_do_bot) e repita as que ficam. O formato está em conferir_regras_do_bot.", effect: destroys, params: []param{botID, rules.must()}, routes: []string{"PUT " + botRules}, shape: savedRules},
	{name: "listar_bots_do_servidor", title: "Listar bots do servidor", desc: "Lista os bots instalados num servidor e o que cada um pode.", params: []param{serverID}, routes: []string{"GET " + serverBots}, shape: each(shapeInstalled)},
	{name: "instalar_bot", title: "Instalar bot", desc: "Põe um bot num servidor, ou muda o que ele pode lá. As permissões não passam das da pessoa. Pede Gerenciar servidor.", effect: writes,
		params: []param{serverID, botID, permissionList("permissions", "").must(), flag("reads_messages", "Deixa o bot ler as mensagens dos canais que enxerga; pergunte à pessoa antes.")}, routes: []string{"PUT " + installedBot}, run: installBot, shape: one(shapeInstalled)},
	{name: "remover_bot", title: "Tirar bot do servidor", desc: "Tira um bot do servidor, com o cargo dele.", effect: destroys, params: []param{serverID, botID}, routes: []string{"DELETE " + installedBot}, shape: done},
	{name: "criar_bot_com_regras", title: "Criar bot pronto", desc: "Cria um bot sem código, salva as regras e o instala num servidor, tudo de uma vez. O formato das regras está em conferir_regras_do_bot.", effect: writes,
		params: []param{text("name", "").max(32).must(), text("description", "").max(400), imageParam("avatar_url", ""), rules.must(), id("server_id", "Onde instalar."), permissionList("permissions", "Padrão: ver canais, mandar mensagem, reagir e ver histórico."), flag("reads_messages", "Preciso para regras que reagem a mensagens comuns; pergunte à pessoa antes.")},
		routes: []string{"POST /api/bots", "PATCH " + aBot, "PUT " + botRules, "PUT " + installedBot, "POST " + aBot + "/avatar", "DELETE " + aBot + "/avatar"}, run: createReadyBot,
		example: `{"name":"Recepção","server_id":"…",` + ruleExample[1:]},
}

func shapeBot(m map[string]any) any {
	out := args(m).only("id", "username", "name", "description", "bio", "accent_color", "visibility", "listing", "listing_note", "reads_messages", "interactions_url", "suspended", "verified", "server_count")
	out["default_permissions"] = namesOf(m["default_permissions"])
	return out
}

// shapeBots: a vitrine vem como lista, ou dentro de um objeto.
func shapeBots(v any) any {
	if l, ok := v.([]any); ok {
		return each(shapeBot)(l)
	}
	return under(shapeBot, "bots")(v)
}

// newBot nunca mostra o token: ele ficaria na conversa com a IA.
func newBot(v any) any {
	m := obj(v)
	if inner := obj(m["bot"]); inner != nil {
		m = inner
	}
	return shapeBot(m)
}

// shapeTarget: um servidor em que dá para instalar; permissions é o teto.
func shapeTarget(m map[string]any) any {
	out := args(m).only("id", "name", "installed")
	out["permissions"] = namesOf(m["permissions"])
	return out
}

func shapeInstalled(m map[string]any) any {
	out := args(m).only("role_id", "reads_messages", "installed_at")
	out["bot"] = args(obj(m["bot"])).only("id", "name", "username", "description")
	out["permissions"] = namesOf(m["permissions"])
	return out
}

func editBot(ctx context.Context, c *caller, a args) (any, error) {
	body := a.without("bot_id")
	if len(body) == 0 {
		return nil, errors.New("nada para mudar: mande pelo menos um campo além de bot_id")
	}
	if a.has("default_permissions") {
		body["default_permissions"] = bits(a.strs("default_permissions"))
	}
	return c.api(ctx, "PATCH "+aBot, a, nil, body)
}

func installBot(ctx context.Context, c *caller, a args) (any, error) {
	return c.api(ctx, "PUT "+installedBot, a, nil, map[string]any{"permissions": bits(a.strs("permissions")), "reads_messages": a.flag("reads_messages")})
}

var usualBotPermissions = []any{"VIEW_CHANNEL", "SEND_MESSAGES", "ADD_REACTIONS", "READ_MESSAGE_HISTORY"}

// createReadyBot para na primeira falha que deixaria o bot sem sentido, mas diz
// o id do que já nasceu: a IA corrige as regras sem criar outro bot.
func createReadyBot(ctx context.Context, c *caller, a args) (any, error) {
	created, err := c.api(ctx, "POST /api/bots", nil, nil, a.only("name", "description"))
	if err != nil {
		return nil, err
	}
	bot := obj(newBot(created))
	a = a.plus("bot_id", bot["id"])
	steps := newSteps()
	steps.done = append(steps.done, "bot criado")
	if a.flag("reads_messages") {
		steps.do("ler mensagens", func() (any, error) { return c.api(ctx, "PATCH "+aBot, a, nil, a.only("reads_messages")) })
	}
	steps.do("regras (corrija com salvar_regras_do_bot)", func() (any, error) { return c.api(ctx, "PUT "+botRules, a, nil, a.only("rules")) })
	steps.image(ctx, c, a, aBot+"/avatar", "avatar_url", "remove_avatar", nil)
	if a.has("server_id") {
		if !a.has("permissions") {
			a = a.plus("permissions", usualBotPermissions)
		}
		steps.do("instalado (repita com instalar_bot)", func() (any, error) { return installBot(ctx, c, a) })
	}
	return steps.with(bot), nil
}

var webhookTools = []tool{
	{name: "listar_webhooks", title: "Listar webhooks", desc: "Lista os webhooks de um canal ou do servidor, com o endereço de cada um. O endereço é um segredo: quem o tem manda mensagem no canal.", params: []param{id("channel_id", ""), id("server_id", "")},
		routes: []string{"GET " + roomChannel + "/webhooks", "GET " + aServer + "/webhooks"}, run: listWebhooks},
	{name: "criar_webhook", title: "Criar webhook", desc: "Cria um endereço que recebe mensagens de fora para um canal (formato do Discord). Pede Gerenciar servidor.", effect: writes, params: []param{inChannel.must(), text("name", "").max(64).must()},
		routes: []string{"POST " + roomChannel + "/webhooks"}, run: withAddress("POST " + roomChannel + "/webhooks")},
	{name: "editar_webhook", title: "Editar webhook", desc: "Muda o nome, o canal ou a foto de um webhook.", effect: writes, params: []param{id("webhook_id", "").must(), text("name", "").max(64), id("channel_id", ""), imageParam("avatar_url", ""), flag("remove_avatar", "")},
		routes: []string{"PATCH /api/webhooks/{webhook_id}", "POST /api/webhooks/{webhook_id}/avatar", "DELETE /api/webhooks/{webhook_id}/avatar"}, run: editWebhook},
	{name: "trocar_endereco_do_webhook", title: "Trocar endereço do webhook", desc: "Gera um endereço novo; o antigo para na hora.", effect: destroys, params: []param{id("webhook_id", "").must()}, routes: []string{"POST /api/webhooks/{webhook_id}/token"}, run: withAddress("POST /api/webhooks/{webhook_id}/token")},
	{name: "apagar_webhook", title: "Apagar webhook", desc: "Apaga um webhook; o endereço para na hora.", effect: destroys, params: []param{id("webhook_id", "").must()}, routes: []string{"DELETE /api/webhooks/{webhook_id}"}, shape: done},
}

func (c *caller) webhook(m map[string]any) any {
	out := args(m).only("id", "server_id", "channel_id", "name", "last_used_at")
	if path := str(m, "path"); path != "" {
		out["url"] = c.base + path
	}
	return out
}

func withAddress(route string) func(context.Context, *caller, args) (any, error) {
	return func(ctx context.Context, c *caller, a args) (any, error) {
		value, err := c.api(ctx, route, a, nil, a.only("name"))
		if err != nil {
			return nil, err
		}
		return c.webhook(obj(value)), nil
	}
}

func listWebhooks(ctx context.Context, c *caller, a args) (any, error) {
	route, err := tool{routes: c.routes}.pick(a)
	if err != nil {
		return nil, err
	}
	value, err := c.api(ctx, route, a, url.Values{}, nil)
	return each(c.webhook)(value), err
}

func editWebhook(ctx context.Context, c *caller, a args) (any, error) {
	steps := newSteps()
	if body := a.only("name", "channel_id"); len(body) > 0 {
		steps.do("ficha", func() (any, error) { return c.api(ctx, "PATCH /api/webhooks/{webhook_id}", a, nil, body) })
	}
	steps.image(ctx, c, a, "/api/webhooks/{webhook_id}/avatar", "avatar_url", "remove_avatar", nil)
	if err := steps.err(); err != nil {
		return nil, err
	}
	return steps.with(nil), nil
}
