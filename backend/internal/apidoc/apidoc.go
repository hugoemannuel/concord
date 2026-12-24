// Package apidoc escreve a referência da API pública (OpenAPI 3.1). O que abre e
// para quem sai da tabela de apiaccess; aqui fica só o que ela não sabe: os campos
// do corpo, da busca e da resposta. O arquivo publicado é site/dev/openapi.json,
// gerado por `go run ./cmd openapi`; um teste falha se ele estiver velho.
package apidoc

import (
	"bytes"
	"encoding/json"
	"fmt"
	"maps"
	"net/http"
	"regexp"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
)

// object é um pedaço de JSON; o encoding/json escreve as chaves em ordem, então
// o arquivo sai sempre igual.
type object = map[string]any

// op completa uma rota da tabela.
type op struct {
	query []field
	body  []field
	// bodyIs: o corpo quando ele não é um objeto com campos (ex.: uma lista).
	bodyIs object
	// file: o corpo é um formulário com este arquivo.
	file []field
	// answer: um valor do tipo que a rota devolve.
	answer any
	// fields: os campos da resposta, quando ela não tem um tipo próprio.
	fields []field
	// status de sucesso; 0 = 200, ou 204 sem resposta.
	status int
	note   string
}

// openRoute é uma rota sem login: o segredo está no próprio endereço.
type openRoute struct {
	method, path, summary string
}

// OpenRoutes são as rotas sem login da referência, como "MÉTODO /caminho" (o
// teste do cmd confere que o roteador as tem).
func OpenRoutes() []string {
	out := make([]string, len(openRoutes))
	for i, r := range openRoutes {
		out[i] = r.method + " " + r.path
	}
	return out
}

// tables: as fichas de cada área. Área nova: um arquivo com o mapa dela e uma linha aqui.
var tables = []map[string]op{messageOps, conversationOps, topicOps, serverOps, memberOps, channelOps, roleOps, eventOps, expressionOps, profileOps, friendOps, botOps, webhookOps, pluginOps, openOps}

func ops() map[string]op {
	all := map[string]op{}
	for _, table := range tables {
		maps.Copy(all, table)
	}
	return all
}

// JSON é o documento pronto para gravar.
func JSON() ([]byte, error) {
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", " ")
	if err := enc.Encode(document()); err != nil {
		return nil, fmt.Errorf("escrever o openapi: %w", err)
	}
	return out.Bytes(), nil
}

func document() object {
	types, known, paths := newTypes(), ops(), object{}
	add := func(method, path string, operation object) {
		key := braces(path)
		item, ok := paths[key].(object)
		if !ok {
			item = object{}
			paths[key] = item
		}
		item[strings.ToLower(method)] = operation
	}
	for _, r := range apiaccess.Routes() {
		add(r.Method, r.Path, operation(r, known[r.Method+" "+r.Path], types))
	}
	for _, r := range openRoutes {
		add(r.method, r.path, openOperation(r, known[r.method+" "+r.path], types))
	}
	types.events()
	return object{
		"openapi": "3.1.0",
		"info": object{
			"title":       "API da Salinha",
			"version":     "1",
			"description": "Bots, webhooks, plugins e tokens da Salinha. Gerado do código do servidor. O guia, com exemplos, está em https://salinha.bhrx.com.br/dev/ e, para IA, em https://salinha.bhrx.com.br/dev/llms-full.txt.",
		},
		"servers": []any{object{"url": "https://app-salinha.bhrx.com.br"}},
		"paths":   paths,
		"components": object{
			"securitySchemes": object{
				"bot":    object{"type": "http", "scheme": "bearer", "description": "Token de bot (sb_). Vale também \"Authorization: Bot <token>\"."},
				"pessoa": object{"type": "http", "scheme": "bearer", "description": "Token pessoal (sp_) ou de OAuth (so_), com os escopos da rota. " + scopeList()},
			},
			"schemas": types.named,
		},
	}
}

func scopeList() string {
	parts := make([]string, len(apicredential.Scopes))
	for i, s := range apicredential.Scopes {
		parts[i] = s.ID + ": " + s.Summary
	}
	return "Escopos: " + strings.Join(parts, "; ") + "."
}

var slot = regexp.MustCompile(`:(\w+)`)

// braces: ":id" do gin vira "{id}" do OpenAPI.
func braces(path string) string { return slot.ReplaceAllString(path, "{$1}") }

// operation é uma rota da tabela, com quem pode chamá-la.
func operation(r apiaccess.Route, o op, types *types) object {
	security := []any{}
	if r.Bot {
		security = append(security, object{"bot": []string{}})
	}
	if r.Scope != "" {
		security = append(security, object{"pessoa": scopesOf(r)})
	}
	out := describe(r.Path, r.Summary, o, types)
	out["tags"] = []string{area(r.Path)}
	out["security"] = security
	if notes := rules(r, o.note); notes != "" {
		out["description"] = notes
	}
	return out
}

func openOperation(r openRoute, o op, types *types) object {
	out := describe(r.path, r.summary, o, types)
	out["tags"], out["security"] = []string{area(r.path)}, []any{}
	out["description"] = strings.TrimSpace("Sem login. " + o.note)
	return out
}

func scopesOf(r apiaccess.Route) []string {
	scopes := []string{r.Scope}
	if r.Shows && r.Scope != apicredential.ScopeMessagesRead {
		scopes = append(scopes, apicredential.ScopeMessagesRead)
	}
	return scopes
}

// rules diz em português o que as marcas da tabela querem dizer.
func rules(r apiaccess.Route, note string) string {
	var out []string
	if note != "" {
		out = append(out, note)
	}
	if r.Bot && r.Reads {
		out = append(out, "O bot precisa ter a leitura de mensagens ligada neste servidor.")
	}
	if r.Sends {
		out = append(out, "Conta no limite de 5 mensagens a cada 5 segundos por canal.")
	}
	return strings.Join(out, " ")
}

func describe(path, summary string, o op, types *types) object {
	out := object{"summary": summary, "responses": responses(o, types)}
	if params := parameters(path, o.query); len(params) > 0 {
		out["parameters"] = params
	}
	switch {
	case len(o.file) > 0:
		out["requestBody"] = content("multipart/form-data", fields(o.file))
	case o.bodyIs != nil:
		out["requestBody"] = content("application/json", o.bodyIs)
	case len(o.body) > 0:
		out["requestBody"] = content("application/json", fields(o.body))
	}
	return out
}

func content(kind string, schema object) object {
	return object{"required": true, "content": object{kind: object{"schema": schema}}}
}

func parameters(path string, query []field) []any {
	var out []any
	for _, m := range slot.FindAllStringSubmatch(path, -1) {
		out = append(out, object{"name": m[1], "in": "path", "required": true, "schema": object{"type": "string"}})
	}
	for _, f := range query {
		p := object{"name": f.name, "in": "query", "schema": f.schema}
		if f.required {
			p["required"] = true
		}
		out = append(out, p)
	}
	return out
}

func responses(o op, types *types) object {
	schema := answerSchema(o, types)
	status := o.status
	if status == 0 {
		status = http.StatusOK
		if schema == nil {
			status = http.StatusNoContent
		}
	}
	ok := object{"description": "Deu certo."}
	if schema != nil {
		ok["content"] = object{"application/json": object{"schema": schema}}
	}
	return object{fmt.Sprint(status): ok, "default": object{
		"description": "Erro: error (texto para gente) e code (para o programa).",
		"content":     object{"application/json": object{"schema": ref("Erro")}},
	}}
}

func answerSchema(o op, types *types) object {
	if o.answer != nil {
		return types.of(o.answer)
	}
	if len(o.fields) > 0 {
		return fields(o.fields)
	}
	return nil
}

// areas: o grupo de cada rota, pelo começo mais específico do caminho.
var areas = []struct{ prefix, name string }{
	{"/api/servers/:id/bots", "Bots"}, {"/api/bots", "Bots"}, {"/api/interactions", "Comandos e botões"},
	{"/api/servers/:id/webhooks", "Webhooks"}, {"/api/channels/:channelId/webhooks", "Webhooks"}, {"/api/webhooks", "Webhooks"},
	{"/api/servers/:id/plugins", "Plugins"}, {"/api/plugins", "Plugins"},
	{"/api/servers/:id/topics", "Tópicos e fóruns"}, {"/api/channels/:channelId/topics", "Tópicos e fóruns"}, {"/api/topics", "Tópicos e fóruns"}, {"/api/forums", "Tópicos e fóruns"},
	{"/api/servers/:id/messages", "Mensagens"}, {"/api/channels", "Mensagens"}, {"/api/media", "Mensagens"}, {"/api/forward", "Mensagens"},
	{"/api/conversations", "Conversas diretas"},
	{"/api/servers/:id/channels", "Canais"}, {"/api/servers/:id/categories", "Canais"},
	{"/api/servers/:id/roles", "Cargos"}, {"/api/users/me/server-roles", "Cargos"},
	{"/api/servers/:id/events", "Eventos"},
	{"/api/servers/:id/emojis", "Emojis e figurinhas"}, {"/api/servers/:id/stickers", "Emojis e figurinhas"}, {"/api/emojis", "Emojis e figurinhas"}, {"/api/stickers", "Emojis e figurinhas"}, {"/api/expressions", "Emojis e figurinhas"},
	{"/api/servers/:id/members", "Membros"}, {"/api/servers/:id/bans", "Membros"}, {"/api/servers/:id/castigos", "Membros"}, {"/api/servers/:id/join-requests", "Membros"}, {"/api/presence", "Membros"},
	{"/api/servers/:id/invite", "Convites"}, {"/api/invites", "Convites"},
	{"/api/servers/:id/my-profile", "Perfil"}, {"/api/servers", "Servidores"},
	{"/api/friends", "Amigos"}, {"/api/users/search", "Amigos"}, {"/api/users/:id/relationship", "Amigos"}, {"/api/users/:id/block", "Amigos"}, {"/api/users", "Perfil"},
}

func area(path string) string {
	i := slices.IndexFunc(areas, func(a struct{ prefix, name string }) bool { return strings.HasPrefix(path, a.prefix) })
	if i < 0 {
		return ""
	}
	return areas[i].name
}
