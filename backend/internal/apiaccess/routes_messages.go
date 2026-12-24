package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

var messageRoutes = []Route{
	both("GET", "/api/channels/:channelId/messages", cred.ScopeMessagesRead, "Lista as mensagens de um canal").reading(),
	both("POST", "/api/channels/:channelId/messages", cred.ScopeMessagesSend, "Manda uma mensagem num canal").sending(),
	both("PATCH", "/api/channels/:channelId/messages/:messageId", cred.ScopeMessagesSend, "Edita uma mensagem sua"),
	both("DELETE", "/api/channels/:channelId/messages/:messageId", cred.ScopeMessagesSend, "Apaga uma mensagem"),
	both("POST", "/api/channels/:channelId/messages/:messageId/reactions", cred.ScopeMessagesSend, "Reage a uma mensagem"),
	both("DELETE", "/api/channels/:channelId/messages/:messageId/reactions", cred.ScopeMessagesSend, "Tira a sua reação"),
	both("POST", "/api/channels/:channelId/messages/:messageId/suppress-embeds", cred.ScopeMessagesSend, "Tira as prévias de link de uma mensagem sua"),
	both("POST", "/api/channels/:channelId/messages/:messageId/forward", cred.ScopeMessagesSend, "Encaminha uma mensagem de canal").reading().sending(),
	both("POST", "/api/channels/:channelId/polls", cred.ScopeMessagesSend, "Cria uma enquete num canal").sending(),
	person("PUT", "/api/channels/:channelId/messages/:messageId/poll/votes", cred.ScopeMessagesSend, "Vota numa enquete do canal").reading(),
	both("POST", "/api/channels/:channelId/messages/:messageId/poll/end", cred.ScopeMessagesSend, "Encerra uma enquete sua no canal").reading(),
	both("GET", "/api/channels/:channelId/pins", cred.ScopeMessagesRead, "Lista as mensagens fixadas").reading(),
	both("PUT", "/api/channels/:channelId/pins/:messageId", cred.ScopeMessagesSend, "Fixa uma mensagem").reading(),
	both("DELETE", "/api/channels/:channelId/pins/:messageId", cred.ScopeMessagesSend, "Desafixa uma mensagem"),
	both("POST", "/api/channels/:channelId/attachments", cred.ScopeMessagesSend, "Envia um arquivo para anexar a uma mensagem do canal"),
	both("GET", "/api/servers/:id/messages/search", cred.ScopeMessagesRead, "Busca mensagens nos canais que você vê").reading(),
	both("GET", "/api/media/token", cred.ScopeMessagesRead, "Pega o token curto que abre os anexos"),
	person("GET", "/api/forward/targets", cred.ScopeMessagesRead, "Lista os canais para onde dá para encaminhar"),
}

// As conversas do bot são as DMs dele: ler não pede "ler mensagens".
var conversationRoutes = []Route{
	both("GET", "/api/conversations", cred.ScopeMessagesRead, "Lista as conversas diretas e os grupos"),
	both("GET", "/api/conversations/:id", cred.ScopeMessagesRead, "Mostra uma conversa"),
	both("GET", "/api/conversations/with/:userId", cred.ScopeMessagesSend, "Abre (ou cria) a conversa direta com uma pessoa"),
	person("POST", "/api/conversations/group", cred.ScopeMessagesSend, "Cria um grupo com amigos"),
	person("PUT", "/api/conversations/:id", cred.ScopeMessagesSend, "Muda o nome de um grupo"),
	person("POST", "/api/conversations/:id/icon", cred.ScopeMessagesSend, "Troca a imagem de um grupo"),
	person("DELETE", "/api/conversations/:id/icon", cred.ScopeMessagesSend, "Tira a imagem de um grupo"),
	person("POST", "/api/conversations/:id/members", cred.ScopeMessagesSend, "Põe amigos num grupo"),
	person("DELETE", "/api/conversations/:id/members/:userId", cred.ScopeMessagesSend, "Tira alguém de um grupo ou sai dele (me)"),
	person("POST", "/api/conversations/:id/read", cred.ScopeMessagesRead, "Marca uma conversa como lida"),
	both("GET", "/api/conversations/:id/messages", cred.ScopeMessagesRead, "Lista as mensagens de uma conversa"),
	both("POST", "/api/conversations/:id/messages", cred.ScopeMessagesSend, "Manda uma mensagem numa conversa").sending(),
	both("PATCH", "/api/conversations/:id/messages/:messageId", cred.ScopeMessagesSend, "Edita uma mensagem sua na conversa"),
	both("DELETE", "/api/conversations/:id/messages/:messageId", cred.ScopeMessagesSend, "Apaga uma mensagem sua na conversa"),
	both("POST", "/api/conversations/:id/messages/:messageId/reactions", cred.ScopeMessagesSend, "Reage a uma mensagem da conversa"),
	both("DELETE", "/api/conversations/:id/messages/:messageId/reactions", cred.ScopeMessagesSend, "Tira a sua reação na conversa"),
	both("POST", "/api/conversations/:id/messages/:messageId/suppress-embeds", cred.ScopeMessagesSend, "Tira as prévias de link de uma mensagem sua na conversa"),
	both("POST", "/api/conversations/:id/messages/:messageId/forward", cred.ScopeMessagesSend, "Encaminha uma mensagem da conversa").showing().sending(),
	both("POST", "/api/conversations/:id/polls", cred.ScopeMessagesSend, "Cria uma enquete na conversa").sending(),
	person("PUT", "/api/conversations/:id/messages/:messageId/poll/votes", cred.ScopeMessagesSend, "Vota numa enquete da conversa").showing(),
	both("POST", "/api/conversations/:id/messages/:messageId/poll/end", cred.ScopeMessagesSend, "Encerra uma enquete sua na conversa").showing(),
	both("POST", "/api/conversations/:id/attachments", cred.ScopeMessagesSend, "Envia um arquivo para anexar a uma mensagem da conversa"),
	both("GET", "/api/conversations/:id/messages/search", cred.ScopeMessagesRead, "Busca mensagens numa conversa"),
}

// O tópico só tem nome e contagem; a lista de posts do fórum traz o texto de cada um.
var topicRoutes = []Route{
	both("GET", "/api/servers/:id/topics", cred.ScopeMessagesRead, "Lista os tópicos ativos dos canais que você vê; dos fóruns, só os que você segue"),
	both("GET", "/api/channels/:channelId/topics", cred.ScopeMessagesRead, "Lista os tópicos de um canal"),
	both("POST", "/api/channels/:channelId/topics", cred.ScopeMessagesSend, "Abre um tópico num canal").sending(),
	both("GET", "/api/topics/:id", cred.ScopeMessagesRead, "Mostra um tópico"),
	both("PATCH", "/api/topics/:id", cred.ScopeMessagesSend, "Muda o nome, fecha, reabre, fixa ou marca um tópico"),
	both("DELETE", "/api/topics/:id", cred.ScopeMessagesSend, "Apaga um tópico"),
	both("GET", "/api/topics/:id/members", cred.ScopeMessagesRead, "Lista quem participa de um tópico"),
	both("PUT", "/api/topics/:id/members/me", cred.ScopeMessagesSend, "Segue um tópico"),
	both("DELETE", "/api/topics/:id/members/me", cred.ScopeMessagesSend, "Deixa de seguir um tópico"),
	both("GET", "/api/forums/:channelId", cred.ScopeMessagesRead, "Mostra as opções e as etiquetas de um fórum"),
	both("PUT", "/api/forums/:channelId", cred.ScopeServersManage, "Muda as opções e as etiquetas de um fórum"),
	both("GET", "/api/forums/:channelId/posts", cred.ScopeMessagesRead, "Lista os posts de um fórum").reading(),
	both("POST", "/api/forums/:channelId/posts", cred.ScopeMessagesSend, "Publica um post num fórum").sending(),
	both("POST", "/api/forums/:channelId/attachments", cred.ScopeMessagesSend, "Envia um arquivo para um post do fórum"),
}
