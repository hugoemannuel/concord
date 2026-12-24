// Package apiaccess diz o que a API pública abre: uma tabela declarativa das
// rotas que aceitam token de bot, pessoal ou de OAuth. Nega por padrão: rota
// fora da tabela responde 403 a qualquer credencial de API, e a sessão do app
// não passa por aqui. A documentação sai desta mesma tabela.
package apiaccess

import (
	"slices"
	"strings"
)

// Route é uma linha da tabela. As permissões da pessoa ou do bot no servidor
// continuam sendo conferidas por quem atende a rota.
type Route struct {
	Method string `json:"method"`
	// Path é o caminho como está no roteador (FullPath do gin), sem barra no fim.
	Path string `json:"path"`
	// Bot: aceita token de bot.
	Bot bool `json:"bot"`
	// Scope: o que o token pessoal ou de OAuth precisa ter ("" = não aceita nenhum).
	Scope string `json:"scope,omitempty"`
	// Reads: mostra mensagens de canal; o bot só passa com "ler mensagens" ligado.
	Reads bool `json:"reads_messages,omitempty"`
	// Shows: a resposta traz mensagem que pode ser de outra pessoa, então o token
	// de pessoa também precisa do escopo de ler.
	Shows bool `json:"shows_messages,omitempty"`
	// Sends: manda mensagem; conta também no limite por canal.
	Sends bool `json:"sends_message,omitempty"`
	// Summary: o que a rota faz, para a documentação.
	Summary string `json:"summary"`
}

// both: bot e pessoa (com o escopo).
func both(method, path, scope, summary string) Route {
	return Route{Method: method, Path: path, Bot: true, Scope: scope, Summary: summary}
}

// person: só token pessoal ou de OAuth, com o escopo.
func person(method, path, scope, summary string) Route {
	return Route{Method: method, Path: path, Scope: scope, Summary: summary}
}

// reading: a rota devolve mensagens de canal.
func (r Route) reading() Route { r.Reads, r.Shows = true, true; return r }

// showing: a rota devolve uma mensagem de conversa.
func (r Route) showing() Route { r.Shows = true; return r }

// sending: a rota manda mensagem.
func (r Route) sending() Route { r.Sends = true; return r }

// routes é a tabela inteira. Área nova: um arquivo com a lista dela e uma linha aqui.
var routes = slices.Concat(messageRoutes, conversationRoutes, topicRoutes, serverRoutes, memberRoutes, channelRoutes, roleRoutes, eventRoutes, expressionRoutes, profileRoutes, friendRoutes, botRoutes, webhookRoutes, pluginRoutes)

// Routes devolve uma cópia da tabela (documentação e testes).
func Routes() []Route { return slices.Clone(routes) }

type routeKey struct{ method, path string }

var byKey = index(routes)

func index(list []Route) map[routeKey]Route {
	m := make(map[routeKey]Route, len(list))
	for _, r := range list {
		m[routeKey{r.Method, r.Path}] = r
	}
	return m
}

// Lookup acha a rota aberta pelo método e pelo FullPath (com ou sem barra no fim).
func Lookup(method, fullPath string) (Route, bool) {
	r, ok := byKey[routeKey{method, strings.TrimSuffix(fullPath, "/")}]
	return r, ok
}
