package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/message"
)

var (
	okAnswer     = []field{flag("ok", "").must()}
	doneAnswer   = []field{text("message", "").must()}
	emojiField   = text("emoji", "Um emoji (👍) ou, do servidor, <:id_do_emoji>.")
	newMessage   = withRich(contentField, text("reply_to_id", "Responde a esta mensagem."), texts("attachment_ids", "Ids de arquivos já enviados em /attachments."), text("sticker_id", "Figurinha do servidor."), text("gif_url", ""), texts("mention_role_ids", "Cargos que o texto menciona com @."))
	editMessage  = withRich(contentField)
	messagePage  = []field{integer("limit", "Padrão 50.").min(1).max(100), text("before", "Só as anteriores a esta mensagem (id)."), text("after", "Só as posteriores."), text("around", "Em volta desta mensagem.")}
	forwardBody  = []field{text("channel_id", "Destino: canal."), text("conversation_id", "Destino: conversa."), text("comment", "Vai depois, como outra mensagem.").max(message.MaxMessageLength)}
	voteBody     = []field{list("answer_ids", "Os answer_id escolhidos; vazia tira o voto.", object{"type": "integer"}).must()}
	uploadedFile = []field{file("file", "Até 100 MB. Acima de 25 MB, no máximo 20 por dia, e imagem vira arquivo para baixar. Fotos e vídeos são guardados sem o local e os dados da câmera.").must()}
	pollBody     = []field{
		text("question", "").max(message.PollQuestionMaxLength).must(),
		list("answers", "De 2 a 10.", fields([]field{text("text", "").max(message.PollAnswerMaxLength).must(), text("emoji", "Só emoji comum."), text("image_url", "https; emoji ou imagem, não os dois.").max(message.PollImageURLMaxLength)})).max(message.PollMaxAnswers).must(),
		integer("duration_hours", "Padrão 24.").with("enum", message.PollDurations), flag("allow_multiselect", "Deixa votar em mais de uma."),
	}
	searchQuery = []field{
		text("q", `Palavras; "entre aspas" busca a frase. Pelo menos um filtro é obrigatório.`), text("from", "@ ou id de quem escreveu."), text("in", "Nome ou id do canal."),
		oneOf("has", "", message.HasLink, message.HasImage, message.HasVideo, message.HasAudio, message.HasFile, message.HasPoll), text("mentions", "@ de quem foi mencionado."),
		text("before", "AAAA-MM-DD."), text("after", "AAAA-MM-DD."), text("during", "AAAA-MM-DD."), flag("pinned", ""),
		oneOf("sort", "", message.SortNewest, message.SortOldest, message.SortRelevance), integer("limit", "").min(1), integer("offset", "").min(0),
	}
)

var messageOps = map[string]op{
	"GET /api/channels/:channelId/messages": {query: messagePage, answer: []message.Message{}, note: "Da mais nova para a mais antiga."},
	"POST /api/channels/:channelId/messages": {body: newMessage, answer: message.Message{}, status: http.StatusCreated,
		note: "Precisa de content, embeds, um anexo, uma figurinha ou um GIF. embeds e components só valem com token de bot (senão, rich_not_allowed). Com token de pessoa, um texto que é comando do app (/play) roda o comando e responde 202."},
	"PATCH /api/channels/:channelId/messages/:messageId":                {body: editMessage, answer: message.Message{}, note: "Campo que não veio fica como está; lista vazia tira."},
	"DELETE /api/channels/:channelId/messages/:messageId":               {fields: doneAnswer, note: "A de outra pessoa pede Gerenciar mensagens."},
	"POST /api/channels/:channelId/messages/:messageId/reactions":       {body: []field{emojiField.must()}, fields: okAnswer},
	"DELETE /api/channels/:channelId/messages/:messageId/reactions":     {query: []field{emojiField.must()}, fields: okAnswer},
	"POST /api/channels/:channelId/messages/:messageId/suppress-embeds": {answer: message.Message{}},
	"POST /api/channels/:channelId/messages/:messageId/forward":         {body: forwardBody, answer: message.ForwardResult{}, status: http.StatusCreated},
	"POST /api/channels/:channelId/polls":                               {body: pollBody, answer: message.Message{}, status: http.StatusCreated},
	"PUT /api/channels/:channelId/messages/:messageId/poll/votes":       {body: voteBody, answer: message.Poll{}},
	"POST /api/channels/:channelId/messages/:messageId/poll/end":        {answer: message.Poll{}},
	"GET /api/channels/:channelId/pins":                                 {answer: []message.PinnedMessage{}},
	"PUT /api/channels/:channelId/pins/:messageId":                      {answer: message.PinnedMessage{}, note: "Pede Gerenciar mensagens."},
	"DELETE /api/channels/:channelId/pins/:messageId":                   {fields: doneAnswer, note: "Pede Gerenciar mensagens."},
	"POST /api/channels/:channelId/attachments":                         {file: uploadedFile, answer: message.Attachment{}, status: http.StatusCreated, note: "Mande o id em attachment_ids na mensagem."},
	"GET /api/servers/:id/messages/search":                              {query: searchQuery, answer: message.SearchPage{}},
	"GET /api/media/token":                                              {fields: []field{text("token", "").must(), text("expires_at", "").must()}, note: "O arquivo abre em /api/media/{id do anexo}?token={token}."},
	"GET /api/forward/targets": {answer: struct {
		Servers []message.ForwardTargetServer `json:"servers"`
	}{}},
}

var groupMembers = texts("user_ids", "Amigos seus.").must()

var conversationOps = map[string]op{
	"GET /api/conversations":                        {answer: []conversation.Summary{}, note: "Da mais recente para a mais antiga."},
	"GET /api/conversations/:id":                    {answer: conversation.Detail{}},
	"GET /api/conversations/with/:userId":           {answer: conversation.Conversation{}, note: "É assim que se manda mensagem direta: pegue o id aqui e mande em /api/conversations/{id}/messages. Um bot só fala com quem divide um servidor com ele."},
	"POST /api/conversations/group":                 {body: []field{groupMembers}, answer: conversation.Conversation{}, status: http.StatusCreated},
	"PUT /api/conversations/:id":                    {body: []field{text("name", "").must()}, answer: conversation.Detail{}},
	"POST /api/conversations/:id/icon":              {file: imageFile, answer: conversation.Detail{}},
	"DELETE /api/conversations/:id/icon":            {answer: conversation.Detail{}},
	"POST /api/conversations/:id/members":           {body: []field{groupMembers}, answer: conversation.Detail{}},
	"DELETE /api/conversations/:id/members/:userId": {fields: doneAnswer, note: "userId \"me\" sai do grupo."},
	"POST /api/conversations/:id/read":              {body: []field{text("message_id", "Até esta; sem ela, tudo.")}},

	"GET /api/conversations/:id/messages":                             {query: messagePage, answer: []message.Message{}, note: "Da mais nova para a mais antiga."},
	"POST /api/conversations/:id/messages":                            {body: newMessage, answer: message.Message{}, status: http.StatusCreated, note: "embeds e components só valem com token de bot."},
	"PATCH /api/conversations/:id/messages/:messageId":                {body: editMessage, answer: message.Message{}, note: "Campo que não veio fica como está; lista vazia tira."},
	"DELETE /api/conversations/:id/messages/:messageId":               {fields: doneAnswer},
	"POST /api/conversations/:id/messages/:messageId/reactions":       {body: []field{emojiField.must()}, fields: okAnswer},
	"DELETE /api/conversations/:id/messages/:messageId/reactions":     {query: []field{emojiField.must()}, fields: okAnswer},
	"POST /api/conversations/:id/messages/:messageId/suppress-embeds": {answer: message.Message{}},
	"POST /api/conversations/:id/messages/:messageId/forward":         {body: forwardBody, answer: message.ForwardResult{}, status: http.StatusCreated},
	"POST /api/conversations/:id/polls":                               {body: pollBody, answer: message.Message{}, status: http.StatusCreated},
	"PUT /api/conversations/:id/messages/:messageId/poll/votes":       {body: voteBody, answer: message.Poll{}},
	"POST /api/conversations/:id/messages/:messageId/poll/end":        {answer: message.Poll{}},
	"POST /api/conversations/:id/attachments":                         {file: uploadedFile, answer: message.Attachment{}, status: http.StatusCreated, note: "Mande o id em attachment_ids na mensagem."},
	"GET /api/conversations/:id/messages/search":                      {query: searchQuery, answer: message.SearchPage{}},
}
