package mcp

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"

	"github.com/gin-gonic/gin"
)

// effect diz à IA (e ao programa, que pode pedir confirmação) o que a
// ferramenta faz com os dados.
type effect int

const (
	reads effect = iota
	writes
	// destroys: apaga, expulsa, bane, troca uma lista inteira ou muda quem vê o
	// quê: o programa deve confirmar com a pessoa.
	destroys
)

// tool é uma linha da tabela de ferramentas. As rotas dizem tudo o que ela pode
// chamar: delas saem os escopos exigidos, e sem elas no roteador a ferramenta
// some da lista.
type tool struct {
	name   string
	title  string
	desc   string
	effect effect
	params []param
	// routes: "MÉTODO /caminho/{argumento}". Sem run, a primeira cujos argumentos
	// vieram é a chamada.
	routes []string
	// example: argumentos de exemplo, em JSON, com … no lugar dos ids. Vai na
	// descrição e o teste confere.
	example string
	run     func(ctx context.Context, c *caller, a args) (any, error)
	// shape enxuga a resposta da API.
	shape func(any) any
}

func (t tool) schema() schema { return objectSchema(t.params...) }

// perform faz e enxuga.
func (t tool) perform(ctx context.Context, c *caller, a args) content {
	run := t.run
	if run == nil {
		run = t.direct
	}
	value, err := run(ctx, c, a)
	if err != nil {
		return explain(t.name, err)
	}
	if t.shape != nil && value != nil {
		value = t.shape(value)
	}
	return success(value, t.effect)
}

// direct faz o pedido da ferramenta sem run.
func (t tool) direct(ctx context.Context, c *caller, a args) (any, error) {
	route, err := t.pick(a)
	if err != nil {
		return nil, err
	}
	rest := a.without(t.pathArgs()...)
	method, _, _ := strings.Cut(route, " ")
	if method == "GET" || method == "DELETE" {
		return c.api(ctx, route, a, toQuery(rest), nil)
	}
	query := args{}
	for _, p := range t.params {
		if p.query && rest.has(p.name) {
			query[p.name] = rest[p.name]
			delete(rest, p.name)
		}
	}
	return c.api(ctx, route, a, toQuery(query), rest)
}

// pick escolhe a rota cujos argumentos do caminho vieram todos.
func (t tool) pick(a args) (string, error) {
	var choices []string
	for _, route := range t.routes {
		names := slots(route)
		if !slices.ContainsFunc(names, func(name string) bool { return !a.has(name) }) {
			return route, nil
		}
		choices = append(choices, strings.Join(names, " + "))
	}
	return "", errors.New("falta dizer onde: mande " + strings.Join(choices, ", ou "))
}

func slots(route string) []string {
	var names []string
	for _, m := range placeholder.FindAllStringSubmatch(route, -1) {
		names = append(names, m[1])
	}
	return names
}

// pathArgs: os argumentos que são caminho em alguma das rotas.
func (t tool) pathArgs() []string {
	var names []string
	for _, route := range t.routes {
		names = append(names, slots(route)...)
	}
	return names
}

// describe é a ferramenta como a IA a lê.
func (t tool) describe() map[string]any {
	desc := t.desc
	if t.example != "" {
		desc += " Ex.: " + t.example
	}
	hints := map[string]any{"readOnlyHint": true}
	if t.effect != reads {
		hints = map[string]any{"destructiveHint": t.effect == destroys}
	}
	return map[string]any{"name": t.name, "title": t.title, "description": desc, "inputSchema": t.schema().public(), "annotations": hints}
}

// catalog é a tabela pronta para este roteador.
type catalog struct {
	tools  []tool
	byName map[string]tool
	scopes map[string][]string
	// paths: o caminho como o gin o registrou (alguns têm barra no fim).
	slash map[string]bool
	// missing: rotas que a tabela usa e que o roteador ou a API pública não têm.
	missing []string
}

// newCatalog junta a tabela com o que o roteador tem e a API pública abre.
func newCatalog(all []tool, registered gin.RoutesInfo) *catalog {
	cat := &catalog{byName: map[string]tool{}, scopes: map[string][]string{}, slash: map[string]bool{}}
	known := map[string]bool{}
	for _, r := range registered {
		key := normalized(r.Method + " " + r.Path)
		known[key] = true
		cat.slash[key] = strings.HasSuffix(r.Path, "/")
	}
	open := map[string]apiaccess.Route{}
	for _, r := range apiaccess.Routes() {
		open[normalized(r.Method+" "+r.Path)] = r
	}
	for _, t := range all {
		var scopes []string
		complete := true
		for _, route := range t.routes {
			r, ok := open[normalized(route)]
			if !ok || r.Scope == "" || !known[normalized(route)] {
				cat.missing = append(cat.missing, route)
				complete = false
				continue
			}
			scopes = append(scopes, r.Scope)
			// Rota que devolve mensagem pede também o escopo de ler.
			if r.Shows {
				scopes = append(scopes, apicredential.ScopeMessagesRead)
			}
		}
		if complete {
			cat.tools = append(cat.tools, t)
			cat.byName[t.name] = t
			cat.scopes[t.name] = ordered(scopes)
		}
	}
	slices.Sort(cat.missing)
	cat.missing = slices.Compact(cat.missing)
	return cat
}

// ordered: sem repetir, na ordem em que os escopos aparecem para a pessoa.
func ordered(scopes []string) []string {
	var out []string
	for _, s := range apicredential.Scopes {
		if slices.Contains(scopes, s.ID) {
			out = append(out, s.ID)
		}
	}
	return out
}

// lacking: os escopos da ferramenta que a credencial não tem.
func (cat *catalog) lacking(name string, cred apicredential.Credential) []string {
	return slices.DeleteFunc(slices.Clone(cat.scopes[name]), func(s string) bool { return slices.Contains(cred.Scopes, s) })
}

// list: só o que a pessoa permitiu. Ferramenta que daria erro só gasta contexto.
func (cat *catalog) list(cred apicredential.Credential) []map[string]any {
	out := []map[string]any{}
	for _, t := range cat.tools {
		if len(cat.lacking(t.name, cred)) == 0 {
			out = append(out, t.describe())
		}
	}
	return out
}

// decode lê os argumentos do pedido e diz tudo o que está errado de uma vez.
func (t tool) decode(raw map[string]any) (args, error) {
	if raw == nil {
		raw = map[string]any{}
	}
	s := t.schema()
	// Alguns programas mandam null em todo campo opcional: null é "não mandei".
	value, _ := s.coerce(withoutNulls(raw)).(map[string]any)
	if problems := s.check("", value); len(problems) > 0 {
		return nil, errors.New("Corrija os argumentos:\n- " + strings.Join(problems, "\n- "))
	}
	// As rotas querem o @ sem o "@".
	if name, ok := value["username"].(string); ok {
		value["username"] = strings.TrimPrefix(strings.TrimSpace(name), "@")
	}
	return value, nil
}

// compact é o JSON sem espaço. O json.Marshal escreve "<" como \u003c: é o que
// impede um texto de fora de fechar a marca de conteúdo de terceiros.
func compact(v any) string {
	raw, err := json.Marshal(v)
	if err != nil {
		return "{}"
	}
	return string(raw)
}
