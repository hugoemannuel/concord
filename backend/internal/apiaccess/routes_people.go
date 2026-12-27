package apiaccess

import cred "gin-quickstart/backend/internal/apicredential"

// O bot muda nome, foto e banner em /api/bots/@me, que confere o nome e devolve o
// bot aprovado à fila da vitrine.
var profileRoutes = []Route{
	both("GET", "/api/users/me", cred.ScopeProfileRead, "Mostra a sua conta (sem o e-mail)"),
	both("GET", "/api/users/:id/profile", cred.ScopeProfileRead, "Mostra o perfil de alguém"),
	both("GET", "/api/users/:id/badges", cred.ScopeProfileRead, "Lista as insígnias de alguém"),
	person("PUT", "/api/users/me/profile", cred.ScopeProfileEdit, "Muda nome, bio, pronomes, cores, links e estilo do nome"),
	both("PUT", "/api/users/me/status", cred.ScopeProfileEdit, "Muda o seu status"),
	person("PUT", "/api/users/me/status-text", cred.ScopeProfileEdit, "Muda a nota do seu perfil"),
	person("POST", "/api/users/me/avatar", cred.ScopeProfileEdit, "Troca a sua foto"),
	person("DELETE", "/api/users/me/avatar", cred.ScopeProfileEdit, "Tira a sua foto"),
	person("POST", "/api/users/me/banner", cred.ScopeProfileEdit, "Troca o seu banner"),
	person("DELETE", "/api/users/me/banner", cred.ScopeProfileEdit, "Tira o seu banner"),
	person("POST", "/api/users/me/nameplate", cred.ScopeProfileEdit, "Envia a imagem da sua faixa"),
	person("DELETE", "/api/users/me/nameplate", cred.ScopeProfileEdit, "Tira a imagem da sua faixa"),
	person("PUT", "/api/users/me/nameplate-mode", cred.ScopeProfileEdit, "Escolhe a sua faixa"),
	person("PUT", "/api/users/me/decoration", cred.ScopeProfileEdit, "Escolhe a moldura da sua foto"),
	person("DELETE", "/api/users/me/decoration", cred.ScopeProfileEdit, "Tira a moldura da sua foto"),

	person("GET", "/api/servers/:id/my-profile", cred.ScopeProfileRead, "Mostra o seu perfil num servidor"),
	person("PATCH", "/api/servers/:id/my-profile", cred.ScopeProfileEdit, "Muda o seu perfil num servidor"),
	person("DELETE", "/api/servers/:id/my-profile", cred.ScopeProfileEdit, "Volta ao seu perfil comum num servidor"),
	person("POST", "/api/servers/:id/my-profile/avatar", cred.ScopeProfileEdit, "Troca a sua foto num servidor"),
	person("DELETE", "/api/servers/:id/my-profile/avatar", cred.ScopeProfileEdit, "Volta à sua foto comum num servidor"),
	person("POST", "/api/servers/:id/my-profile/banner", cred.ScopeProfileEdit, "Troca o seu banner num servidor"),
	person("DELETE", "/api/servers/:id/my-profile/banner", cred.ScopeProfileEdit, "Volta ao seu banner comum num servidor"),
	person("POST", "/api/servers/:id/my-profile/nameplate", cred.ScopeProfileEdit, "Troca a sua faixa num servidor"),
	person("DELETE", "/api/servers/:id/my-profile/nameplate", cred.ScopeProfileEdit, "Volta à sua faixa comum num servidor"),
}

// Bot não tem amizade.
var friendRoutes = []Route{
	person("GET", "/api/friends", cred.ScopeFriendsRead, "Lista os seus amigos"),
	person("GET", "/api/friends/pending", cred.ScopeFriendsRead, "Lista os pedidos de amizade"),
	person("GET", "/api/friends/blocked", cred.ScopeFriendsRead, "Lista quem você bloqueou"),
	person("GET", "/api/users/:id/relationship", cred.ScopeFriendsRead, "Mostra a sua relação com alguém"),
	person("GET", "/api/users/search", cred.ScopeFriendsRead, "Busca pessoas pelo @"),
	person("POST", "/api/friends/request", cred.ScopeFriendsManage, "Manda um pedido de amizade"),
	person("DELETE", "/api/friends/request/:username", cred.ScopeFriendsManage, "Cancela um pedido que você mandou"),
	person("PUT", "/api/friends/:username/accept", cred.ScopeFriendsManage, "Aceita um pedido de amizade"),
	person("PUT", "/api/friends/:username/decline", cred.ScopeFriendsManage, "Recusa um pedido de amizade"),
	person("DELETE", "/api/friends/:username", cred.ScopeFriendsManage, "Desfaz uma amizade"),
	person("PUT", "/api/users/:id/block", cred.ScopeFriendsManage, "Bloqueia alguém"),
	person("DELETE", "/api/users/:id/block", cred.ScopeFriendsManage, "Desbloqueia alguém"),
}
