package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/channelcategory"
	"gin-quickstart/backend/internal/permission"
)

// overwriteGone: o que apagar a regra de um canal devolve.
type overwriteGone = struct {
	Message  string               `json:"message"`
	Previous permission.Overwrite `json:"previous"`
}

const (
	needsManageChannels = "Pede Gerenciar canais."
	fixedChannel        = " Não vale para canal de sistema (avisos e musica) nem de evento."
	deletedChannel      = " Vale também para avisos e musica, que não voltam: sem avisos, o servidor fica sem boas-vindas; sem musica, o Maestro responde no canal do pedido. Não vale para canal de evento."
	overwriteTarget     = " type é role ou member, e targetId é o id do cargo ou da pessoa."
	overwriteRule       = overwriteTarget + " Você só mexe em permissões que tem."
	categoryRule        = "Pede Gerenciar canais e Gerenciar cargos."
	linkedChannels      = " Os canais que seguem a categoria mudam junto."
)

var (
	channelName   = text("name", "").max(100).must()
	withForum     = []field{oneOf("include", "Sem ele, os canais de fórum não aparecem.", "forum")}
	userLimit     = integer("user_limit", "Máximo de pessoas; só em canal de voz. 0: sem limite.").min(0).max(channel.MaxUserLimit)
	ageRestricted = flag("age_restricted", "Canal 18+.")
	overwriteBody = []field{
		integer("allow", "Permissões liberadas (soma dos bits). Sem ele, 0."),
		integer("deny", "Permissões negadas (soma dos bits). Sem ele, 0. O mesmo bit não pode estar nos dois."),
	}
	categoryBody = []field{
		text("name", "").max(100).must(), flag("private", "Só quem foi escolhido vê."),
		texts("role_ids", "Cargos que veem; só com private true."), texts("member_ids", "Pessoas que veem; só com private true."),
	}
	layoutBody = []field{
		text("revision", "A que veio em GET /categories.").must(),
		texts("categories", "Os ids de todas as categorias que você vê, na ordem nova.").must(),
		list("channels", "Todos os canais que você vê, uma vez cada.", fields([]field{
			text("channel_id", "").must(), text("category_id", "null ou sem o campo: fora de categoria.").orNull(),
			integer("position", "Ordem dentro da categoria. Sem ele em nenhum, vale a ordem da lista."),
		})).must(),
	}
)

var channelOps = map[string]op{
	"GET /api/servers/:id/channels": {query: withForum, answer: []channel.Channel{}, note: "A categoria e a ordem de cada canal na tela vêm em GET /categories."},
	"POST /api/servers/:id/channels": {body: []field{
		channelName, oneOf("type", "Padrão text.", channel.TypeText, channel.TypeVoice, channel.TypeForum), flag("private", "Só você e os cargos de role_ids veem."),
		texts("role_ids", "Cargos que veem o canal; só com private true."), text("category_id", ""), userLimit, ageRestricted,
	}, answer: channel.Channel{}, status: http.StatusCreated, note: needsManageChannels + " Numa categoria, o canal que não é private nasce com as permissões dela."},
	"PUT /api/servers/:id/channels/:channelId": {body: []field{
		channelName, integer("slowmode_seconds", "Modo lento: espera entre as mensagens de cada pessoa. 0 desliga.").with("enum", []int{0, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 21600}),
		integer("disappearing_seconds", "Apaga as mensagens depois de 24 horas, 7 dias ou 90 dias. 0 desliga.").with("enum", []int{0, 86400, 604800, 7776000}),
		flag("allow_view_once", "Aceita mensagem de visualização única."), userLimit, ageRestricted,
	}, answer: channel.Channel{}, note: needsManageChannels + " name é sempre obrigatório, mesmo sem mudar; os outros campos, se não vierem, ficam como estão." + fixedChannel},
	"DELETE /api/servers/:id/channels/:channelId": {fields: doneAnswer, note: needsManageChannels + deletedChannel},
	"PUT /api/servers/:id/channels/order": {body: []field{
		oneOf("type", "", channel.TypeText, channel.TypeVoice).must(), texts("channel_ids", "Todos os canais desse tipo no servidor, na ordem nova.").must(),
		text("request_id", "Volta igual no evento, para você reconhecer o próprio pedido.").max(channel.MaxRequestIDLength),
	}, fields: []field{text("type", "").must(), texts("channel_ids", "").must()}, note: needsManageChannels + " A lista inclui até os canais que você não vê: faltando um, responde 400. Para mudar a ordem dentro das categorias, use PUT /categories/layout."},
	"PUT /api/servers/:id/channels/:channelId/overwrites/:type/:targetId":    {body: overwriteBody, answer: permission.Overwrite{}, note: "Pede Gerenciar cargos no canal. Troca a regra inteira desse cargo ou pessoa." + overwriteRule + fixedChannel},
	"DELETE /api/servers/:id/channels/:channelId/overwrites/:type/:targetId": {answer: overwriteGone{}, note: "Pede Gerenciar cargos no canal. previous é a regra que saiu." + overwriteRule + fixedChannel},

	"GET /api/servers/:id/categories":  {query: withForum, answer: channelcategory.Layout{}, note: "channels diz a categoria e a posição de cada canal; synced: o canal segue as permissões da categoria."},
	"POST /api/servers/:id/categories": {body: categoryBody, note: needsManageChannels + " Não devolve a categoria: o id dela aparece em GET /categories."},
	"PUT /api/servers/:id/categories/:categoryId": {body: categoryBody,
		note: needsManageChannels + " name é sempre obrigatório. Sem private, quem vê a categoria não muda. Com private, pede também Gerenciar cargos, e role_ids e member_ids trocam a lista inteira de quem vê." + linkedChannels},
	"DELETE /api/servers/:id/categories/:categoryId":                            {note: needsManageChannels + " Os canais dela não são apagados: ficam fora de categoria."},
	"PUT /api/servers/:id/categories/:categoryId/order":                         {body: []field{oneOf("direction", "", "up", "down").must()}, note: needsManageChannels + " Anda uma posição por vez."},
	"PUT /api/servers/:id/categories/:categoryId/overwrites/:type/:targetId":    {body: overwriteBody, note: categoryRule + " Troca a regra inteira desse cargo ou pessoa." + linkedChannels + overwriteRule},
	"DELETE /api/servers/:id/categories/:categoryId/overwrites/:type/:targetId": {note: categoryRule + linkedChannels + overwriteRule},
	"PUT /api/servers/:id/categories/channels/:channelId": {body: []field{
		text("category_id", "null ou sem o campo: tira o canal da categoria.").orNull(), text("before_id", "Canal da mesma categoria que fica logo depois. Sem ele, o canal vai para o fim.").orNull(),
	}, note: needsManageChannels + " Canal que seguia a categoria antiga passa a seguir a nova, mas mudar de lugar nunca abre um canal privado."},
	"POST /api/servers/:id/categories/channels/:channelId/sync": {note: categoryRule + " As permissões próprias do canal são perdidas." + fixedChannel},
	"PUT /api/servers/:id/categories/layout": {query: withForum, body: layoutBody, fields: []field{text("revision", "A revisão nova.").must()},
		note: needsManageChannels + " Use o mesmo include do GET. Se alguém mudou a lista depois que você a leu, responde 409 (layout_conflict): leia de novo."},
}
