package mcp

import (
	"fmt"
	"maps"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

// args são os argumentos já conferidos de uma chamada.
type args map[string]any

func (a args) has(name string) bool { return a[name] != nil }

func (a args) str(name string) string { return str(a, name) }

func (a args) strs(name string) []string {
	items, _ := a[name].([]any)
	out := make([]string, 0, len(items))
	for _, item := range items {
		if s, ok := item.(string); ok {
			out = append(out, s)
		}
	}
	return out
}

func (a args) flag(name string) bool { b, _ := a[name].(bool); return b }

func (a args) number(name string, fallback int) int {
	if n, ok := a[name].(float64); ok {
		return int(n)
	}
	return fallback
}

// objects: uma lista de objetos.
func (a args) objects(name string) []args {
	items, _ := a[name].([]any)
	out := make([]args, 0, len(items))
	for _, item := range items {
		if m, ok := item.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

// only fica com os campos pedidos que vieram.
func (a args) only(names ...string) map[string]any {
	out := map[string]any{}
	for _, name := range names {
		if v, ok := a[name]; ok && v != nil {
			out[name] = v
		}
	}
	return out
}

// without devolve uma cópia sem estes campos.
func (a args) without(names ...string) args {
	out := maps.Clone(a)
	for _, name := range names {
		delete(out, name)
	}
	return out
}

// plus devolve uma cópia com mais um campo.
func (a args) plus(name string, value any) args {
	out := maps.Clone(a)
	if out == nil {
		out = args{}
	}
	out[name] = value
	return out
}

// withoutNulls tira os nulos, também de dentro de listas e objetos. Sem isso, um
// null chegaria às rotas que trocam tudo e apagaria o que a pessoa tinha.
func withoutNulls(v any) any {
	switch value := v.(type) {
	case map[string]any:
		out := map[string]any{}
		for k, item := range value {
			if item != nil {
				out[k] = withoutNulls(item)
			}
		}
		return out
	case []any:
		out := make([]any, 0, len(value))
		for _, item := range value {
			if item != nil {
				out = append(out, withoutNulls(item))
			}
		}
		return out
	}
	return v
}

func str[M ~map[string]any](m M, name string) string { s, _ := m[name].(string); return s }

func obj(v any) map[string]any { m, _ := v.(map[string]any); return m }

func items(v any) []any { l, _ := v.([]any); return l }

var placeholder = regexp.MustCompile(`\{([a-z_]+)\}`)

// fill põe os argumentos no caminho; devolve os nomes que usou.
func fill(template string, a args) (path string, used []string, err error) {
	path = placeholder.ReplaceAllStringFunc(template, func(slot string) string {
		name := slot[1 : len(slot)-1]
		value := a.str(name)
		switch {
		case value == "":
			err = fmt.Errorf("falta %s", name)
		case value == "." || value == ".." || strings.ContainsAny(value, "/\\?#"):
			// Senão o argumento escolheria outra rota.
			err = fmt.Errorf("%s: valor inválido", name)
		}
		used = append(used, name)
		return url.PathEscape(value)
	})
	return path, used, err
}

// toQuery vira os argumentos em parâmetros de URL; lista repete o nome.
func toQuery(a args) url.Values {
	query := url.Values{}
	for name, value := range a {
		switch v := value.(type) {
		case nil:
		case []any:
			for _, item := range v {
				query.Add(name, plain(item))
			}
		default:
			query.Set(name, plain(v))
		}
	}
	return query
}

// plain escreve o valor na URL; número grande não vira 1.2e+06.
func plain(v any) string {
	if n, ok := v.(float64); ok {
		return strconv.FormatFloat(n, 'f', -1, 64)
	}
	return fmt.Sprint(v)
}

// normalized iguala o caminho daqui ({server_id}) e o do gin (:id).
func normalized(route string) string {
	method, path, _ := strings.Cut(route, " ")
	parts := strings.Split(strings.TrimSuffix(path, "/"), "/")
	for i, part := range parts {
		if strings.HasPrefix(part, ":") || strings.HasPrefix(part, "{") {
			parts[i] = "*"
		}
	}
	return method + " " + strings.Join(parts, "/")
}
