package mcp

import (
	"context"
	"net/url"
)

const (
	aPlugin         = "/api/plugins/{plugin_id}"
	serverPlugins   = aServer + "/plugins"
	installedPlugin = serverPlugins + "/{plugin_id}"
)

var (
	pluginID     = id("plugin_id", "").must()
	pluginGrants = []any{"contexto", "mensagens.ler", "mensagens.enviar", "armazenamento", "avisos", "internet"}
	pluginPage   = []param{
		text("name", "").max(60).must(), text("description", "").max(200).must(),
		text("html", "A página inteira, num arquivo só, com CSS e JS dentro (até 512 KB). O objeto global salinha tem contexto(), tema, mensagens.enviar(), mensagens.aoReceber(), armazenamento.ler/gravar(), aviso() e tamanho().").must(),
		list("permissions", "O que a página usa. Sem internet, ela roda sem rede.", schema{"type": "string", "enum": pluginGrants}),
		oneOf("icon", "", "quebra-cabeca", "bola", "enquete", "relogio", "dado", "estrela", "musica", "jogo", "calendario", "grafico"),
	}
)

var pluginTools = []tool{
	{name: "listar_plugins", title: "Listar plugins", desc: "Lista os plugins da pessoa, os da vitrine ou os instalados num servidor.", params: []param{oneOf("which", "Padrão mine; server pede server_id.", "mine", "catalog", "server"), id("server_id", "")},
		routes: []string{"GET /api/plugins/mine", "GET /api/plugins", "GET " + serverPlugins}, run: listPlugins, shape: each(shapePlugin)},
	{name: "ver_plugin", title: "Ver plugin", desc: "Mostra a ficha de um plugin; com version, também o código daquela versão.", params: []param{pluginID, text("version", "Número da versão.")}, routes: []string{"GET " + aPlugin, "GET " + aPlugin + "/versions", "GET " + aPlugin + "/versions/{version}"}, run: viewPlugin},
	{name: "criar_plugin", title: "Criar plugin", desc: "Cria um plugin: uma página HTML que abre dentro do canal. A pessoa já pode usar e instalar em servidor que ela gerencia.", effect: writes, params: pluginPage, routes: []string{"POST /api/plugins"}, run: publish("POST /api/plugins"), shape: one(shapePlugin)},
	{name: "atualizar_plugin", title: "Atualizar plugin", desc: "Publica uma versão nova de um plugin da pessoa, com a página inteira.", effect: writes, params: append([]param{pluginID}, pluginPage...), routes: []string{"POST " + aPlugin + "/versions"}, run: publish("POST " + aPlugin + "/versions"), shape: one(shapePlugin)},
	{name: "link_do_plugin", title: "Link do plugin", desc: "Liga ou desliga o link que deixa outras pessoas verem e instalarem o plugin.", effect: writes, params: []param{pluginID, flag("link_enabled", "").must()}, routes: []string{"PATCH " + aPlugin}, shape: done},
	{name: "apagar_plugin", title: "Apagar plugin", desc: "Apaga um plugin da pessoa e o tira de todos os servidores.", effect: destroys, params: []param{pluginID}, routes: []string{"DELETE " + aPlugin}, shape: done},
	{name: "pedir_vitrine_do_plugin", title: "Pôr plugin na vitrine", desc: "Pede ao time para mostrar o plugin na vitrine, ou desiste.", effect: writes, params: []param{pluginID, flag("remove", "")}, routes: []string{"POST " + aPlugin + "/listing", "DELETE " + aPlugin + "/listing"}, run: toggle("remove"), shape: done},
	{name: "instalar_plugin", title: "Instalar plugin", desc: "Deixa um plugin disponível num servidor; cada membro liga o seu. Pede Gerenciar servidor.", effect: writes, params: []param{serverID, pluginID}, routes: []string{"PUT " + installedPlugin}, shape: done},
	{name: "desinstalar_plugin", title: "Desinstalar plugin", desc: "Tira um plugin de um servidor.", effect: destroys, params: []param{serverID, pluginID}, routes: []string{"DELETE " + installedPlugin}, shape: done},
	{name: "ligar_plugin", title: "Ligar plugin para mim", desc: "Liga ou desliga, só para a pessoa, um plugin instalado no servidor. Ligar aceita as permissões listadas: confirme com ela.", effect: writes,
		params: []param{serverID, pluginID, flag("enabled", "").must(), list("permissions", "As que a pessoa aceita.", schema{"type": "string", "enum": pluginGrants})}, routes: []string{"PUT " + installedPlugin + "/me"}, shape: done},
}

func shapePlugin(m map[string]any) any {
	return args(m).only("id", "name", "description", "author_username", "status", "source", "version", "live_version", "permissions", "link_enabled", "enabled", "granted", "review_note")
}

func listPlugins(ctx context.Context, c *caller, a args) (any, error) {
	switch a.str("which") {
	case "catalog":
		return c.api(ctx, "GET /api/plugins", nil, url.Values{"hosted": {"1"}}, nil)
	case "server":
		return c.api(ctx, "GET "+serverPlugins, a, url.Values{"hosted": {"1"}}, nil)
	}
	return c.api(ctx, "GET /api/plugins/mine", nil, nil, nil)
}

func viewPlugin(ctx context.Context, c *caller, a args) (any, error) {
	if a.has("version") {
		return c.api(ctx, "GET "+aPlugin+"/versions/{version}", a, nil, nil)
	}
	plugin, err := c.get(ctx, aPlugin, a, nil)
	if err != nil {
		return nil, err
	}
	out := obj(shapePlugin(plugin))
	// Só o autor vê as versões.
	if versions, err := c.api(ctx, "GET "+aPlugin+"/versions", a, nil, nil); err == nil {
		out["versions"] = versions
	}
	return out, nil
}

func publish(route string) func(context.Context, *caller, args) (any, error) {
	return func(ctx context.Context, c *caller, a args) (any, error) {
		body := a.without("plugin_id").plus("source", "hosted")
		if !a.has("permissions") {
			body["permissions"] = []any{}
		}
		return c.api(ctx, route, a, nil, body)
	}
}
