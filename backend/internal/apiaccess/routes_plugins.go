package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

// pluginRoutes: criar e cuidar dos próprios plugins, e instalar em servidor. Ligar
// para si (/me) fica fora: aceitar o que o plugin pode ler é um ato da pessoa no
// app, e um texto malicioso faria uma IA aceitar por ela.
var pluginRoutes = []Route{
	person("GET", "/api/plugins", cred.ScopeServersRead, "Lista os plugins da vitrine"),
	person("GET", "/api/plugins/mine", cred.ScopeBotsManage, "Lista os seus plugins"),
	person("POST", "/api/plugins", cred.ScopeBotsManage, "Cria um plugin"),
	person("GET", "/api/plugins/:pluginId", cred.ScopeServersRead, "Mostra um plugin"),
	person("PATCH", "/api/plugins/:pluginId", cred.ScopeBotsManage, "Liga ou desliga o link de um plugin seu"),
	person("DELETE", "/api/plugins/:pluginId", cred.ScopeBotsManage, "Apaga um plugin seu"),
	person("GET", "/api/plugins/:pluginId/versions", cred.ScopeBotsManage, "Lista as versões de um plugin seu"),
	person("GET", "/api/plugins/:pluginId/versions/:version", cred.ScopeBotsManage, "Mostra o código de uma versão de um plugin seu"),
	person("POST", "/api/plugins/:pluginId/versions", cred.ScopeBotsManage, "Publica uma versão de um plugin seu"),
	person("POST", "/api/plugins/:pluginId/listing", cred.ScopeBotsManage, "Pede para um plugin seu entrar na vitrine"),
	person("DELETE", "/api/plugins/:pluginId/listing", cred.ScopeBotsManage, "Desiste do pedido de vitrine"),
	person("GET", "/api/servers/:id/plugins", cred.ScopeServersRead, "Lista os plugins de um servidor"),
	person("PUT", "/api/servers/:id/plugins/:pluginId", cred.ScopeServersManage, "Instala um plugin num servidor"),
	person("DELETE", "/api/servers/:id/plugins/:pluginId", cred.ScopeServersManage, "Tira um plugin de um servidor"),
}
