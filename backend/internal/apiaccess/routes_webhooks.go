package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

// webhookRoutes: cuidar dos webhooks. A lista traz o endereço completo, que é um
// segredo, então até ler pede o escopo de gerenciar. O uso do webhook é sem login.
var webhookRoutes = []Route{
	person("GET", "/api/channels/:channelId/webhooks", cred.ScopeServersManage, "Lista os webhooks do canal, com o endereço de cada um"),
	person("POST", "/api/channels/:channelId/webhooks", cred.ScopeServersManage, "Cria um webhook no canal"),
	person("GET", "/api/servers/:id/webhooks", cred.ScopeServersManage, "Lista os webhooks do servidor, com o endereço de cada um"),
	person("PATCH", "/api/webhooks/:id", cred.ScopeServersManage, "Troca o nome ou o canal do webhook"),
	person("DELETE", "/api/webhooks/:id", cred.ScopeServersManage, "Apaga o webhook"),
	person("POST", "/api/webhooks/:id/token", cred.ScopeServersManage, "Gera um endereço novo para o webhook"),
	person("POST", "/api/webhooks/:id/avatar", cred.ScopeServersManage, "Troca a foto do webhook"),
	person("DELETE", "/api/webhooks/:id/avatar", cred.ScopeServersManage, "Tira a foto do webhook"),
}
