package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

// onlyBot: só o token do próprio bot.
func onlyBot(method, path, summary string) Route {
	return Route{Method: method, Path: path, Bot: true, Summary: summary}
}

// Trocar o token do bot e revisar a vitrine só com a sessão do app.
var botRoutes = []Route{
	onlyBot("GET", "/api/bots/@me", "Mostra a ficha do próprio bot"),
	onlyBot("PATCH", "/api/bots/@me", "Muda nome, descrição, bio e cor do próprio bot"),
	onlyBot("POST", "/api/bots/@me/avatar", "Troca a foto do próprio bot"),
	onlyBot("DELETE", "/api/bots/@me/avatar", "Tira a foto do próprio bot"),
	onlyBot("POST", "/api/bots/@me/banner", "Troca o banner do próprio bot"),
	onlyBot("DELETE", "/api/bots/@me/banner", "Tira o banner do próprio bot"),
	onlyBot("GET", "/api/bots/@me/servers", "Lista os servidores onde o bot está"),
	onlyBot("GET", "/api/bots/@me/commands", "Lista os comandos com barra do bot"),
	onlyBot("PUT", "/api/bots/@me/commands", "Troca a lista inteira de comandos com barra do bot"),
	onlyBot("GET", "/api/bots/@me/gateway", "Pega o endereço e o ticket do gateway de eventos"),

	person("GET", "/api/bots", cred.ScopeBotsManage, "Lista os seus bots"),
	person("POST", "/api/bots", cred.ScopeBotsManage, "Cria um bot (o token fica para gerar no app)"),
	person("GET", "/api/bots/directory", cred.ScopeServersRead, "Lista os bots da vitrine"),
	person("GET", "/api/bots/:botId", cred.ScopeServersRead, "Mostra um bot seu ou um bot público"),
	person("GET", "/api/bots/:botId/servers", cred.ScopeServersManage, "Lista os servidores em que você pode pôr um bot"),
	person("PATCH", "/api/bots/:botId", cred.ScopeBotsManage, "Muda um bot seu"),
	person("DELETE", "/api/bots/:botId", cred.ScopeBotsManage, "Apaga um bot seu"),
	person("GET", "/api/bots/:botId/commands", cred.ScopeBotsManage, "Lista os comandos com barra de um bot seu"),
	person("PUT", "/api/bots/:botId/commands", cred.ScopeBotsManage, "Troca a lista inteira de comandos de um bot seu"),
	person("GET", "/api/bots/:botId/rules", cred.ScopeBotsManage, "Lista as regras de um bot sem código seu"),
	person("PUT", "/api/bots/:botId/rules", cred.ScopeBotsManage, "Troca a lista inteira de regras de um bot seu"),
	person("POST", "/api/bots/:botId/rules/validate", cred.ScopeBotsManage, "Confere regras sem salvar e diz o que corrigir"),
	person("POST", "/api/bots/:botId/avatar", cred.ScopeBotsManage, "Troca a foto de um bot seu"),
	person("DELETE", "/api/bots/:botId/avatar", cred.ScopeBotsManage, "Tira a foto de um bot seu"),
	person("POST", "/api/bots/:botId/banner", cred.ScopeBotsManage, "Troca o banner de um bot seu"),
	person("DELETE", "/api/bots/:botId/banner", cred.ScopeBotsManage, "Tira o banner de um bot seu"),
	person("POST", "/api/bots/:botId/listing", cred.ScopeBotsManage, "Pede para um bot seu entrar na vitrine"),
	person("DELETE", "/api/bots/:botId/listing", cred.ScopeBotsManage, "Tira um bot seu da vitrine"),

	person("GET", "/api/servers/:id/bots", cred.ScopeServersManage, "Lista os bots de um servidor"),
	person("PUT", "/api/servers/:id/bots/:botId", cred.ScopeServersManage, "Põe um bot no servidor ou muda o que ele pode"),
	person("DELETE", "/api/servers/:id/bots/:botId", cred.ScopeServersManage, "Tira um bot do servidor"),
}
