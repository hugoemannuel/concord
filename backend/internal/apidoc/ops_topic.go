package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/forum"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/topic"
)

var (
	topicCursor   = text("cursor", "O next_cursor da página anterior.")
	topicLimit    = integer("limit", "Padrão 25; acima de 50, volta a 25.").min(1).max(topic.MaxPageSize)
	autoArchive   = integer("auto_archive_minutes", "Minutos parado até sair da lista de ativos: 1 hora, 1, 3 ou 7 dias.").with("enum", []int{60, 1440, 4320, 10080})
	postTags      = texts("tag_ids", "Etiquetas do fórum.").max(forum.MaxPostTags)
	forumSettings = []field{
		text("guidelines", "As diretrizes do fórum.").max(forum.MaxGuidelines),
		oneOf("default_sort", "Sem ele, activity.", forum.SortActivity, forum.SortCreated),
		flag("require_tag", "Todo post precisa de uma etiqueta."),
		list("tags", "", fields([]field{text("id", "O da etiqueta que já existe; sem ele, cria outra."), text("name", "Não pode repetir.").max(forum.MaxTagName).must(), text("emoji", "Um emoji (👍) ou, do servidor, <:id_do_emoji>.")})).max(forum.MaxTags),
	}
)

var topicOps = map[string]op{
	"GET /api/servers/:id/topics": {answer: struct {
		Topics []topic.Topic `json:"topics"`
	}{}, note: "Traz os tópicos ativos de todos os canais de texto que você vê e, dos fóruns, só os posts que você segue. Até 200."},
	"GET /api/channels/:channelId/topics": {query: []field{oneOf("status", "Padrão active.", "active", "archived"), topicCursor, topicLimit}, answer: topic.Page{},
		note: "Do mais movimentado agora para o mais parado. Sem next_cursor, acabou. Os arquivados pedem Ver histórico; sem ela, a lista vem vazia."},
	"POST /api/channels/:channelId/topics": {body: []field{text("name", "").max(topic.MaxNameLength).must(), text("source_message_id", "A mensagem do canal que abre o tópico."), autoArchive}, answer: topic.Topic{}, status: http.StatusCreated,
		note: "Só em canal de texto; num fórum, publique um post. O id do tópico vale como channelId para ler e mandar mensagens nele. Se a mensagem já tem um tópico, responde 409 (topic_exists) com ele em topic. Até 20 tópicos e posts novos a cada 10 minutos."},
	"GET /api/topics/:id": {answer: topic.Topic{}},
	"PATCH /api/topics/:id": {body: []field{text("name", "").max(topic.MaxNameLength), autoArchive, flag("closed", "true fecha; false reabre."), flag("pinned", "Só em post de fórum."), postTags}, answer: topic.Topic{},
		note: "Campo que não veio fica como está; tag_ids troca a lista inteira e só vale em post de fórum. Quem criou muda tudo, menos pinned; o resto pede Gerenciar mensagens. Fechado por quem tem essa permissão, só quem a tem reabre."},
	"DELETE /api/topics/:id":            {fields: doneAnswer, note: "Pede Gerenciar mensagens, até no tópico que você criou. Apaga também as mensagens dele."},
	"GET /api/topics/:id/members":       {fields: []field{texts("user_ids", "De quem entrou primeiro para o último; até 100.").must()}},
	"PUT /api/topics/:id/members/me":    {answer: topic.Topic{}},
	"DELETE /api/topics/:id/members/me": {answer: topic.Topic{}, note: "Escrever no tópico ou ser mencionado nele faz seguir de novo."},

	"GET /api/forums/:channelId": {answer: forum.Settings{}},
	"PUT /api/forums/:channelId": {body: forumSettings, answer: forum.Settings{},
		note: "Pede Gerenciar canais. Troca tudo: campo que não veio volta ao padrão, e etiqueta que não veio é apagada. Mande o id das que ficam."},
	"GET /api/forums/:channelId/posts": {
		query:  []field{oneOf("sort", "Padrão activity, mesmo que o fórum tenha outra ordem.", forum.SortActivity, forum.SortCreated), text("tag", "Id de uma etiqueta."), text("q", "Parte do título."), topicCursor, topicLimit},
		answer: forum.Page{}, note: "Os fixados vêm em pinned, só na primeira página. Use o cursor com o mesmo sort. Sem Ver histórico, a lista vem vazia."},
	"POST /api/forums/:channelId/posts": {
		body: []field{text("title", "").max(topic.MaxNameLength).must(), contentField, texts("attachment_ids", "Ids de arquivos já enviados em /attachments deste fórum."), postTags,
			text("sticker_id", "Figurinha do servidor."), text("gif_url", ""), texts("mention_role_ids", "Cargos que o texto menciona com @.")},
		answer: forum.Post{}, status: http.StatusCreated,
		note: "Precisa de content, um anexo, uma figurinha ou um GIF. Não aceita embeds nem components: mande depois, com o id do post como channelId. Até 20 tópicos e posts novos a cada 10 minutos."},
	"POST /api/forums/:channelId/attachments": {file: uploadedFile, answer: message.Attachment{}, status: http.StatusCreated, note: "Mande o id em attachment_ids no post."},
}
