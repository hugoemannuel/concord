package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/botrules"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/webhook"
)

var (
	imageFile  = []field{file("file", "PNG, JPEG, WebP ou GIF.").must(), file("static", "O quadro parado, quando file é um GIF.")}
	ownProfile = []field{text("name", "Nome que aparece.").max(32), text("description", "O que o bot faz.").max(400), text("bio", "").max(190), text("accent_color", "#rrggbb.")}
	commands   = object{"type": "array", "maxItems": botcommand.MaxCommands, "items": ref("NovoComando")}
	ruleList   = list("rules", "O formato está em https://salinha.bhrx.com.br/dev/regras.schema.json.", object{"type": "object"}).max(botrules.MaxRules).must()
	permBits   = integer("permissions", "Soma dos bits de permissão.")
)

var botOps = map[string]op{
	"GET /api/bots/@me":           {answer: botapp.Bot{}},
	"PATCH /api/bots/@me":         {body: ownProfile, answer: botapp.Bot{}},
	"POST /api/bots/@me/avatar":   {file: imageFile, answer: botapp.Bot{}},
	"DELETE /api/bots/@me/avatar": {answer: botapp.Bot{}},
	"POST /api/bots/@me/banner":   {file: imageFile, answer: botapp.Bot{}},
	"DELETE /api/bots/@me/banner": {answer: botapp.Bot{}},
	"GET /api/bots/@me/servers":   {answer: []botapp.BotServer{}},
	"GET /api/bots/@me/commands":  {answer: []botcommand.Command{}},
	"PUT /api/bots/@me/commands":  {bodyIs: commands, answer: []botcommand.Command{}, note: "Troca a lista inteira; [] tira todos."},
	"GET /api/bots/@me/gateway": {fields: []field{text("url", "Endereço do WebSocket, sem o ticket.").must(), text("ticket", "").must(), integer("expires_in", "Segundos.").must()},
		note: "Conecte em url + \"?ticket=\" + ticket. O ticket vale uma vez, por 30 segundos. Até 10 por minuto."},

	"GET /api/bots":                        {answer: []botapp.Bot{}},
	"POST /api/bots":                       {body: []field{text("name", "").max(32).must(), text("username", "O @; sem ele, sai do nome.").max(32), text("description", "").max(400)}, fields: []field{refers("bot", "Bot").must()}, status: http.StatusCreated, note: "Até 10 bots por conta. Pede e-mail confirmado."},
	"GET /api/bots/directory":              {query: []field{text("q", "Parte do nome ou da descrição.")}, answer: []botapp.PublicBot{}},
	"GET /api/bots/:botId":                 {answer: botapp.PublicBot{}, note: "O dono recebe a ficha completa (Bot)."},
	"GET /api/bots/:botId/servers":         {answer: []botapp.Target{}, note: "permissions é o máximo que você pode dar ao bot em cada servidor."},
	"PATCH /api/bots/:botId":               {body: append(ownProfile[:len(ownProfile):len(ownProfile)], oneOf("visibility", "", "private", "public"), flag("reads_messages", "Pede para ler as mensagens dos canais."), integer("default_permissions", "Sugeridas a quem instala."), text("interactions_url", "Endereço https que recebe as interações; \"\" tira.")), answer: botapp.Bot{}},
	"DELETE /api/bots/:botId":              {},
	"GET /api/bots/:botId/commands":        {answer: []botcommand.Command{}},
	"PUT /api/bots/:botId/commands":        {bodyIs: commands, answer: []botcommand.Command{}, note: "Troca a lista inteira; [] tira todos."},
	"GET /api/bots/:botId/rules":           {fields: []field{ruleList}, note: "status traz a última vez que a regra rodou e o motivo da última falha."},
	"PUT /api/bots/:botId/rules":           {body: []field{ruleList}, fields: []field{ruleList}, note: "Troca a lista inteira. Mande o id das regras que continuam. Erro: invalid_rules, com errors."},
	"POST /api/bots/:botId/rules/validate": {body: []field{ruleList}, answer: botrules.Report{}, note: "Não salva nada."},
	"POST /api/bots/:botId/avatar":         {file: imageFile, answer: botapp.Bot{}},
	"DELETE /api/bots/:botId/avatar":       {answer: botapp.Bot{}},
	"POST /api/bots/:botId/banner":         {file: imageFile, answer: botapp.Bot{}},
	"DELETE /api/bots/:botId/banner":       {answer: botapp.Bot{}},
	"POST /api/bots/:botId/listing":        {answer: botapp.Bot{}, note: "O bot precisa ser público e ter descrição. O time da Salinha confere."},
	"DELETE /api/bots/:botId/listing":      {answer: botapp.Bot{}},
	"GET /api/servers/:id/bots":            {answer: []botapp.Installed{}},
	"PUT /api/servers/:id/bots/:botId":     {body: []field{permBits.must(), flag("reads_messages", "O aceite de quem instala para o bot ler as mensagens. Sem ele, o bot não lê neste servidor. Com token de API, pede também mensagens.ler.")}, answer: botapp.Installed{}, note: "Pede Gerenciar servidor. As permissões não passam das de quem instala. Até 25 bots por servidor."},
	"DELETE /api/servers/:id/bots/:botId":  {},
}

var webhookOps = map[string]op{
	"GET /api/channels/:channelId/webhooks":  {answer: []webhook.Webhook{}},
	"POST /api/channels/:channelId/webhooks": {body: []field{text("name", "Sem ele, \"Webhook\".").max(webhook.MaxName)}, answer: webhook.Webhook{}, status: http.StatusCreated, note: "Só em canal de texto comum. Até 15 por canal. O endereço é a origem da API mais path."},
	"GET /api/servers/:id/webhooks":          {answer: []webhook.Webhook{}},
	"PATCH /api/webhooks/:id":                {body: []field{text("name", "").max(webhook.MaxName), text("channel_id", "Outro canal do mesmo servidor.")}, answer: webhook.Webhook{}},
	"DELETE /api/webhooks/:id":               {fields: okAnswer},
	"POST /api/webhooks/:id/token":           {answer: webhook.Webhook{}, note: "O endereço antigo para na hora."},
	"POST /api/webhooks/:id/avatar":          {file: imageFile, answer: webhook.Webhook{}},
	"DELETE /api/webhooks/:id/avatar":        {answer: webhook.Webhook{}},
}

// openRoutes: sem login; o segredo é o token no próprio endereço. O teste do cmd
// confere que existem no roteador.
var openRoutes = []openRoute{
	{"POST", "/api/interactions/:id/:token/callback", "Responde a uma interação (em até 3 segundos)"},
	{"POST", "/api/interactions/:id/:token/messages", "Manda outra mensagem da mesma interação"},
	{"PATCH", "/api/interactions/:id/:token/messages/@original", "Edita a resposta (ou manda a que foi adiada)"},
	{"DELETE", "/api/interactions/:id/:token/messages/@original", "Apaga a resposta"},
	{"GET", "/api/webhooks/:id/:token", "Mostra o nome e o canal do webhook"},
	{"POST", "/api/webhooks/:id/:token", "Manda uma mensagem pelo webhook"},
	{"POST", "/api/webhooks/:id/:token/github", "Recebe um evento do GitHub e o publica como cartão"},
	{"PATCH", "/api/webhooks/:id/:token/messages/:messageId", "Edita uma mensagem do webhook"},
	{"DELETE", "/api/webhooks/:id/:token/messages/:messageId", "Apaga uma mensagem do webhook"},
}

var (
	answerData = withRich(contentField, flag("ephemeral", "Só quem usou vê."),
		text("custom_id", "Do modal.").max(100), text("title", "Do modal.").max(45), list("fields", "Do modal.", ref("CampoDeModal")).max(5))
	thread      = text("thread_id", "Tópico do canal.")
	webhookBody = withRich(contentField, text("username", "Nome só desta mensagem.").max(webhook.MaxUsername), text("avatar_url", "Foto só desta mensagem."))
)

var openOps = map[string]op{
	"POST /api/interactions/:id/:token/callback": {
		body:   []field{oneOf("type", "defer: a resposta vem depois, em até 15 minutos. update e defer_update: só botão e lista.", interaction.Reply, interaction.Defer, interaction.Update, interaction.DeferUpdate, interaction.OpenModal).must(), nested("data", "", answerData...)},
		fields: []field{{name: "message", schema: nullable(ref("Mensagem"))}},
	},
	"POST /api/interactions/:id/:token/messages":             {body: withRich(contentField, flag("ephemeral", "Só quem usou vê.")), answer: message.Message{}, note: "Até 20 mensagens por interação."},
	"PATCH /api/interactions/:id/:token/messages/@original":  {body: editMessage, answer: message.Message{}},
	"DELETE /api/interactions/:id/:token/messages/@original": {},
	"GET /api/webhooks/:id/:token":                           {fields: []field{text("id", "").must(), integer("type", "Sempre 1.").must(), text("name", "").must(), text("avatar", "").orNull(), text("channel_id", "").must(), text("server_id", "").must()}},
	"POST /api/webhooks/:id/:token": {query: []field{flag("wait", "true devolve 200 e a mensagem; sem ele, 204."), thread}, body: webhookBody,
		note: "Aceita também multipart/form-data, com payload_json e até 10 arquivos (25 MB cada, 30 MB somados). Com wait=true responde 200 com a mensagem. Limite: 5 a cada 2 segundos e 30 por minuto."},
	"POST /api/webhooks/:id/:token/github":                {bodyIs: object{"type": "object", "description": "O corpo que o GitHub manda, com o cabeçalho X-GitHub-Event."}},
	"PATCH /api/webhooks/:id/:token/messages/:messageId":  {query: []field{thread}, body: withRich(contentField), answer: message.Message{}},
	"DELETE /api/webhooks/:id/:token/messages/:messageId": {query: []field{thread}},
}
