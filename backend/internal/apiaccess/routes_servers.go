package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

// Apagar o servidor e passar a posse ficam de fora: não têm volta.
var serverRoutes = []Route{
	both("GET", "/api/servers", cred.ScopeServersRead, "Lista os seus servidores"),
	person("POST", "/api/servers", cred.ScopeServersManage, "Cria um servidor"),
	both("GET", "/api/servers/:id", cred.ScopeServersRead, "Mostra um servidor, com membros e cargos"),
	both("PUT", "/api/servers/:id", cred.ScopeServersManage, "Muda o nome de um servidor"),
	both("POST", "/api/servers/:id/icon", cred.ScopeServersManage, "Troca o ícone do servidor"),
	both("DELETE", "/api/servers/:id/icon", cred.ScopeServersManage, "Tira o ícone do servidor"),
	both("PUT", "/api/servers/:id/primary-channel", cred.ScopeServersManage, "Escolhe o canal principal do servidor"),
	both("GET", "/api/servers/:id/card", cred.ScopeServersRead, "Mostra o cartão do servidor"),
	both("PUT", "/api/servers/:id/profile", cred.ScopeServersManage, "Muda a descrição e o visual do cartão do servidor"),
	both("POST", "/api/servers/:id/profile/image", cred.ScopeServersManage, "Troca a imagem do cartão do servidor"),
	both("GET", "/api/servers/:id/audit-log", cred.ScopeServersManage, "Mostra o registro de auditoria"),
	both("GET", "/api/servers/:id/boas-vindas/config", cred.ScopeServersManage, "Mostra as regras e as perguntas de entrada"),
	both("PUT", "/api/servers/:id/boas-vindas/config", cred.ScopeServersManage, "Muda as regras e as perguntas de entrada"),

	person("GET", "/api/invites", cred.ScopeServersRead, "Lista os convites que você recebeu"),
	person("POST", "/api/invites/join", cred.ScopeServersManage, "Entra num servidor pelo código do convite"),
	person("POST", "/api/invites/:id/accept", cred.ScopeServersManage, "Aceita um convite"),
	person("POST", "/api/invites/:id/decline", cred.ScopeServersManage, "Recusa um convite"),
	person("POST", "/api/servers/:id/invite", cred.ScopeServersManage, "Convida um amigo para o servidor"),
	both("GET", "/api/servers/:id/invites", cred.ScopeServersRead, "Lista os convites mandados pelo servidor"),
	both("GET", "/api/servers/:id/invite-code", cred.ScopeServersRead, "Mostra o código de convite do servidor"),
	both("POST", "/api/servers/:id/invite-code/reset", cred.ScopeServersManage, "Troca o código de convite do servidor"),
	both("GET", "/api/servers/:id/invite-links", cred.ScopeServersRead, "Lista os links de convite"),
	both("POST", "/api/servers/:id/invite-links", cred.ScopeServersManage, "Cria um link de convite"),
	both("DELETE", "/api/servers/:id/invite-links/:linkId", cred.ScopeServersManage, "Apaga um link de convite"),
	person("GET", "/api/servers/:id/invite-name", cred.ScopeServersRead, "Mostra o nome do link de convite"),
	person("GET", "/api/servers/:id/invite-name/check", cred.ScopeServersManage, "Confere se um nome de link está livre"),
	person("PUT", "/api/servers/:id/invite-name", cred.ScopeServersManage, "Escolhe o nome do link de convite"),
	person("DELETE", "/api/servers/:id/invite-name", cred.ScopeServersManage, "Tira o nome do link de convite"),
	both("GET", "/api/servers/:id/join-requests", cred.ScopeServersManage, "Lista os pedidos de entrada"),
	both("POST", "/api/servers/:id/join-requests/:requestId/approve", cred.ScopeServersManage, "Aprova um pedido de entrada"),
	both("POST", "/api/servers/:id/join-requests/:requestId/decline", cred.ScopeServersManage, "Recusa um pedido de entrada"),
}

var memberRoutes = []Route{
	both("DELETE", "/api/servers/:id/members/:userId", cred.ScopeServersManage, "Expulsa um membro"),
	both("PUT", "/api/servers/:id/members/:userId/nickname", cred.ScopeServersManage, "Muda o apelido de um membro"),
	both("PUT", "/api/servers/:id/members/:userId/roles/:roleId", cred.ScopeServersManage, "Dá um cargo a um membro"),
	both("DELETE", "/api/servers/:id/members/:userId/roles/:roleId", cred.ScopeServersManage, "Tira um cargo de um membro"),
	both("POST", "/api/servers/:id/leave", cred.ScopeServersManage, "Sai do servidor"),
	both("GET", "/api/servers/:id/bans", cred.ScopeServersManage, "Lista os banidos"),
	both("POST", "/api/servers/:id/bans", cred.ScopeServersManage, "Bane alguém do servidor"),
	both("DELETE", "/api/servers/:id/bans/:userId", cred.ScopeServersManage, "Tira o banimento de alguém"),
	both("GET", "/api/servers/:id/castigos", cred.ScopeServersManage, "Lista os castigos em andamento"),
	both("POST", "/api/servers/:id/castigos", cred.ScopeServersManage, "Põe um membro de castigo"),
	both("DELETE", "/api/servers/:id/castigos/:userId", cred.ScopeServersManage, "Tira um membro do castigo"),
	both("GET", "/api/users/me/server-roles", cred.ScopeServersRead, "Lista os seus cargos em cada servidor"),
	both("GET", "/api/presence", cred.ScopeServersRead, "Mostra quem está online, pelos ids"),
}

var channelRoutes = []Route{
	both("GET", "/api/servers/:id/channels", cred.ScopeServersRead, "Lista os canais que você vê"),
	both("POST", "/api/servers/:id/channels", cred.ScopeServersManage, "Cria um canal"),
	both("PUT", "/api/servers/:id/channels/:channelId", cred.ScopeServersManage, "Muda um canal"),
	both("DELETE", "/api/servers/:id/channels/:channelId", cred.ScopeServersManage, "Apaga um canal"),
	both("PUT", "/api/servers/:id/channels/order", cred.ScopeServersManage, "Muda a ordem dos canais"),
	both("PUT", "/api/servers/:id/channels/:channelId/overwrites/:type/:targetId", cred.ScopeServersManage, "Muda as permissões de um cargo ou membro no canal"),
	both("DELETE", "/api/servers/:id/channels/:channelId/overwrites/:type/:targetId", cred.ScopeServersManage, "Tira as permissões próprias de um cargo ou membro no canal"),
	both("GET", "/api/servers/:id/categories", cred.ScopeServersRead, "Lista as categorias"),
	both("POST", "/api/servers/:id/categories", cred.ScopeServersManage, "Cria uma categoria"),
	both("PUT", "/api/servers/:id/categories/:categoryId", cred.ScopeServersManage, "Muda uma categoria"),
	both("DELETE", "/api/servers/:id/categories/:categoryId", cred.ScopeServersManage, "Apaga uma categoria"),
	both("PUT", "/api/servers/:id/categories/:categoryId/order", cred.ScopeServersManage, "Muda a posição de uma categoria"),
	both("PUT", "/api/servers/:id/categories/:categoryId/overwrites/:type/:targetId", cred.ScopeServersManage, "Muda as permissões de um cargo ou membro na categoria"),
	both("DELETE", "/api/servers/:id/categories/:categoryId/overwrites/:type/:targetId", cred.ScopeServersManage, "Tira as permissões próprias de um cargo ou membro na categoria"),
	both("PUT", "/api/servers/:id/categories/channels/:channelId", cred.ScopeServersManage, "Põe um canal numa categoria"),
	both("POST", "/api/servers/:id/categories/channels/:channelId/sync", cred.ScopeServersManage, "Copia as permissões da categoria para o canal"),
	both("PUT", "/api/servers/:id/categories/layout", cred.ScopeServersManage, "Grava a ordem inteira de canais e categorias"),
}

var roleRoutes = []Route{
	both("GET", "/api/servers/:id/roles", cred.ScopeServersRead, "Lista os cargos"),
	both("POST", "/api/servers/:id/roles", cred.ScopeServersManage, "Cria um cargo"),
	both("PATCH", "/api/servers/:id/roles/:roleId", cred.ScopeServersManage, "Muda um cargo e as permissões dele"),
	both("DELETE", "/api/servers/:id/roles/:roleId", cred.ScopeServersManage, "Apaga um cargo"),
	both("PUT", "/api/servers/:id/roles/order", cred.ScopeServersManage, "Muda a ordem dos cargos"),
	both("POST", "/api/servers/:id/roles/:roleId/icon", cred.ScopeServersManage, "Envia o ícone de um cargo"),
	both("PUT", "/api/servers/:id/roles/:roleId/icon", cred.ScopeServersManage, "Usa um emoji como ícone do cargo"),
	both("DELETE", "/api/servers/:id/roles/:roleId/icon", cred.ScopeServersManage, "Tira o ícone de um cargo"),
}

// Quem mexe em evento por cargo (events/roles) é decisão só do dono: fica no app.
var eventRoutes = []Route{
	both("GET", "/api/servers/:id/events", cred.ScopeServersRead, "Lista os eventos do servidor"),
	both("GET", "/api/servers/:id/events/access", cred.ScopeServersRead, "Mostra o que você pode fazer com eventos"),
	both("GET", "/api/servers/:id/events/:eventId/rsvps", cred.ScopeServersRead, "Lista quem vai a um evento"),
	both("POST", "/api/servers/:id/events", cred.ScopeServersManage, "Cria um evento"),
	both("PATCH", "/api/servers/:id/events/:eventId", cred.ScopeServersManage, "Muda um evento"),
	both("DELETE", "/api/servers/:id/events/:eventId", cred.ScopeServersManage, "Cancela um evento"),
	both("POST", "/api/servers/:id/events/banner", cred.ScopeServersManage, "Envia a imagem de um evento"),
	person("PUT", "/api/servers/:id/events/:eventId/rsvp", cred.ScopeServersManage, "Diz se você vai a um evento"),
	person("DELETE", "/api/servers/:id/events/:eventId/rsvp", cred.ScopeServersManage, "Tira a sua resposta a um evento"),
}

var expressionRoutes = []Route{
	both("GET", "/api/emojis", cred.ScopeServersRead, "Lista os emojis dos seus servidores"),
	both("POST", "/api/servers/:id/emojis", cred.ScopeServersManage, "Envia um emoji"),
	both("PATCH", "/api/servers/:id/emojis/:emojiId", cred.ScopeServersManage, "Muda o nome de um emoji"),
	both("DELETE", "/api/servers/:id/emojis/:emojiId", cred.ScopeServersManage, "Apaga um emoji"),
	both("GET", "/api/stickers", cred.ScopeServersRead, "Lista as figurinhas dos seus servidores"),
	both("GET", "/api/servers/:id/stickers", cred.ScopeServersRead, "Lista as figurinhas de um servidor"),
	both("POST", "/api/servers/:id/stickers", cred.ScopeServersManage, "Envia uma figurinha"),
	both("PATCH", "/api/servers/:id/stickers/:stickerId", cred.ScopeServersManage, "Muda o nome de uma figurinha"),
	both("DELETE", "/api/servers/:id/stickers/:stickerId", cred.ScopeServersManage, "Apaga uma figurinha"),
	both("POST", "/api/expressions/resolve", cred.ScopeServersRead, "Mostra emojis e figurinhas pelos ids"),
}
