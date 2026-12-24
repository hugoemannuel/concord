package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/plugin"
)

var (
	hostedToo   = []field{oneOf("hosted", "1 inclui os plugins com a página na Salinha; sem ele, vêm só os de panel_url.", "1")}
	pluginSheet = []field{
		text("name", "").max(40).must(), text("description", "").max(120).must(),
		oneOf("icon", "Padrão quebra-cabeca.", plugin.IconPuzzle, plugin.IconBall, "enquete", "relogio", "dado", "estrela", "musica", "jogo", "calendario", "grafico"),
	}
	pluginPermissions = list("permissions", "O que o plugin pede a quem o liga.", object{"type": "string", "enum": plugin.AllPermissions})
	pluginPage        = text("html", "A página inteira, até 512 KB.")
)

// withSheet junta os campos da ficha aos próprios.
func withSheet(own ...field) []field { return append(own, pluginSheet...) }

const verifiedEmail = "Pede e-mail confirmado."

var pluginOps = map[string]op{
	"GET /api/plugins":      {query: hostedToo, answer: []plugin.Plugin{}},
	"GET /api/plugins/mine": {answer: []plugin.Plugin{}, note: "Todos, em qualquer estado."},
	"POST /api/plugins": {
		body: withSheet(oneOf("source", "hosted: a página fica na Salinha (html). url: fica no seu endereço (panel_url). Sem ele, url.", string(plugin.SourceHosted), string(plugin.SourceURL)),
			pluginPage, pluginPermissions, text("panel_url", "Endereço https; só com source url.").max(2048)),
		answer: plugin.Plugin{}, status: http.StatusCreated,
		note: "Com source hosted, html é obrigatório e o plugin nasce como rascunho, que você já pode instalar. Com url, panel_url é obrigatório, permissions é ignorado e o plugin vai direto para a revisão do time da Salinha. Até 10 por conta. " + verifiedEmail},
	"GET /api/plugins/:pluginId": {answer: plugin.Plugin{}, note: "Abre os seus, os da vitrine e os que têm o link ligado."},
	"PATCH /api/plugins/:pluginId": {body: []field{flag("link_enabled", "Quem tem o link pode instalar.").must()}, answer: plugin.Plugin{},
		note: "Só em plugin hosted. " + verifiedEmail},
	"DELETE /api/plugins/:pluginId":                {note: "Sai de todos os servidores, e não tem volta."},
	"GET /api/plugins/:pluginId/versions":          {answer: []plugin.Version{}, note: "Da mais nova para a mais antiga, sem o html. Ficam guardadas as 10 últimas, a que está no ar e a que está em revisão."},
	"GET /api/plugins/:pluginId/versions/:version": {answer: plugin.Version{}, note: "version é o número da versão."},
	"POST /api/plugins/:pluginId/versions": {body: withSheet(pluginPage.must(), pluginPermissions), answer: plugin.Plugin{}, status: http.StatusCreated,
		note: "Só em plugin hosted. Mande a ficha inteira: sem icon volta o padrão, e sem permissions o plugin não pede nenhuma. A versão vale na hora, menos em plugin da vitrine: nele, peça a vitrine de novo para o time conferir. " + verifiedEmail},
	"POST /api/plugins/:pluginId/listing":   {answer: plugin.Plugin{}, note: "Só em plugin hosted. Vai a última versão publicada; o time da Salinha confere. " + verifiedEmail},
	"DELETE /api/plugins/:pluginId/listing": {answer: plugin.Plugin{}, note: "O que já está na vitrine continua nela."},

	"GET /api/servers/:id/plugins": {query: hostedToo, answer: []plugin.ServerPlugin{}, note: "enabled e granted são a sua escolha: se você ligou o plugin e o que aceitou."},
	"PUT /api/servers/:id/plugins/:pluginId": {
		note: "Pede Gerenciar servidor. Vale para os seus plugins, os da vitrine e os que têm o link ligado. Cada membro ainda precisa ligar o plugin para si, no app."},
	"DELETE /api/servers/:id/plugins/:pluginId": {note: "Pede Gerenciar servidor. Apaga também o que o plugin guardou no servidor."},
}
