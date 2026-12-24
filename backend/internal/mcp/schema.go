package mcp

import (
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"
)

// schema é um JSON Schema (só o pedaço que as ferramentas usam). É o que a IA
// lê e o que confere os argumentos: uma fonte só. Chave que começa com "_" vale
// na conferência e não vai para a IA, que paga por letra.
type schema map[string]any

// public é o esquema sem as chaves internas.
func (s schema) public() schema {
	out := schema{}
	for k, v := range s {
		if strings.HasPrefix(k, "_") {
			continue
		}
		if inner, ok := v.(schema); ok {
			v = inner.public()
		}
		out[k] = v
	}
	return out
}

// hidden esconde da IA uma regra comprida que ela já leu em outra ferramenta.
func (s schema) hidden(keys ...string) schema {
	out := schema{}
	for k, v := range s {
		if slices.Contains(keys, k) {
			k = "_" + k
		}
		out[k] = v
	}
	return out
}

// rule lê uma regra, escondida ou não.
func (s schema) rule(key string) any {
	if v, ok := s[key]; ok {
		return v
	}
	return s["_"+key]
}

// param é um argumento de uma ferramenta.
type param struct {
	name     string
	schema   schema
	required bool
	// query: vai na URL mesmo quando a rota tem corpo.
	query bool
}

func (p param) must() param    { p.required = true; return p }
func (p param) inQuery() param { p.query = true; return p }

// with acrescenta uma regra ao esquema.
func (p param) with(key string, value any) param { p.schema = p.schema.with(key, value); return p }

func (s schema) with(key string, value any) schema {
	out := schema{}
	maps.Copy(out, s)
	out[key] = value
	return out
}

func (p param) max(n int) param {
	switch p.schema["type"] {
	case "string":
		return p.with("maxLength", n)
	case "array":
		return p.with("maxItems", n)
	}
	return p.with("maximum", n)
}

func (p param) min(n int) param { return p.with("minimum", n) }

func typed(name, kind, desc string) param {
	s := schema{"type": kind}
	if desc != "" {
		s["description"] = desc
	}
	return param{name: name, schema: s}
}

func text(name, desc string) param    { return typed(name, "string", desc) }
func integer(name, desc string) param { return typed(name, "integer", desc) }
func flag(name, desc string) param    { return typed(name, "boolean", desc) }

// id é um UUID da Salinha.
func id(name, desc string) param { return text(name, desc).with("_format", "uuid") }

func oneOf(name, desc string, options ...any) param {
	kind := "string"
	if _, ok := options[0].(int); ok {
		kind = "integer"
	}
	return typed(name, kind, desc).with("enum", options)
}

func list(name, desc string, items schema) param {
	return typed(name, "array", desc).with("items", items)
}

func ids(name, desc string) param {
	return list(name, desc, schema{"type": "string", "_format": "uuid"})
}

func texts(name, desc string) param { return list(name, desc, schema{"type": "string"}) }

func object(name, desc string, fields ...param) param {
	s := objectSchema(fields...)
	if desc != "" {
		s["description"] = desc
	}
	return param{name: name, schema: s}
}

// anything é um objeto que a API confere (regras do bot, componentes).
func anything(name, desc string) param { return typed(name, "object", desc) }

func objectSchema(fields ...param) schema {
	properties, required := schema{}, []string{}
	for _, f := range fields {
		properties[f.name] = f.schema
		if f.required {
			required = append(required, f.name)
		}
	}
	s := schema{"type": "object", "properties": properties, "_closed": true}
	if len(required) > 0 {
		s["required"] = required
	}
	return s
}

var uuidFormat = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

// check confere o valor e devolve o que corrigir, um problema por linha.
func (s schema) check(path string, v any) []string {
	switch s["type"] {
	case "string":
		return s.checkString(path, v)
	case "integer", "number":
		return s.checkNumber(path, v)
	case "boolean":
		if _, ok := v.(bool); !ok {
			return []string{path + ": use true ou false"}
		}
	case "array":
		return s.checkArray(path, v)
	case "object":
		return s.checkObject(path, v)
	}
	return nil
}

func (s schema) checkString(path string, v any) []string {
	str, ok := v.(string)
	if !ok {
		return []string{path + ": precisa ser um texto"}
	}
	if s["_format"] == "uuid" && !uuidFormat.MatchString(str) {
		return []string{path + ": precisa ser o id (UUID), não o nome; pegue-o numa ferramenta que lista"}
	}
	if limit, ok := s["maxLength"].(int); ok && utf8.RuneCountInString(str) > limit {
		return []string{fmt.Sprintf("%s: no máximo %d caracteres (tem %d)", path, limit, utf8.RuneCountInString(str))}
	}
	return s.checkEnum(path, str)
}

// maxNumber: o maior inteiro que o JSON leva sem perder (2^53).
const maxNumber = 1 << 53

func (s schema) checkNumber(path string, v any) []string {
	n, ok := v.(float64)
	if !ok || math.IsNaN(n) || math.Abs(n) > maxNumber || (s["type"] == "integer" && n != math.Trunc(n)) {
		return []string{path + ": precisa ser um número"}
	}
	if low, ok := s["minimum"].(int); ok && n < float64(low) {
		return []string{fmt.Sprintf("%s: no mínimo %d", path, low)}
	}
	if high, ok := s["maximum"].(int); ok && n > float64(high) {
		return []string{fmt.Sprintf("%s: no máximo %d", path, high)}
	}
	return s.checkEnum(path, int(n))
}

func (s schema) checkEnum(path string, v any) []string {
	options, ok := s.rule("enum").([]any)
	if !ok || slices.Contains(options, v) {
		return nil
	}
	names := make([]string, len(options))
	for i, o := range options {
		names[i] = fmt.Sprint(o)
	}
	return []string{fmt.Sprintf("%s: %q não vale; use %s", path, fmt.Sprint(v), strings.Join(names, ", "))}
}

func (s schema) checkArray(path string, v any) []string {
	items, ok := v.([]any)
	if !ok {
		return []string{path + ": precisa ser uma lista"}
	}
	if limit, ok := s["maxItems"].(int); ok && len(items) > limit {
		return []string{fmt.Sprintf("%s: no máximo %d itens (tem %d)", path, limit, len(items))}
	}
	var problems []string
	item, _ := s["items"].(schema)
	for i, v := range items {
		problems = append(problems, item.check(path+"["+strconv.Itoa(i)+"]", v)...)
	}
	return problems
}

func (s schema) checkObject(path string, v any) []string {
	fields, ok := v.(map[string]any)
	if !ok {
		return []string{path + ": precisa ser um objeto"}
	}
	properties, closed := s.rule("properties").(schema)
	if !closed {
		return nil
	}
	var problems []string
	required, _ := s.rule("required").([]string)
	for _, name := range required {
		if fields[name] == nil {
			problems = append(problems, "falta "+join(path, name))
		}
	}
	for _, name := range sortedKeys(fields) {
		field, known := properties[name].(schema)
		if !known {
			problems = append(problems, fmt.Sprintf("%s não existe; os campos são %s", join(path, name), strings.Join(sortedKeys(properties), ", ")))
			continue
		}
		if fields[name] != nil {
			problems = append(problems, field.check(join(path, name), fields[name])...)
		}
	}
	return problems
}

func join(path, name string) string {
	if path == "" {
		return name
	}
	return path + "." + name
}

func sortedKeys[M ~map[string]V, V any](m M) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}

// coerce aceita o "10" e o "true" que algumas IAs mandam entre aspas.
func (s schema) coerce(v any) any {
	switch value := v.(type) {
	case string:
		return s.coerceText(value)
	case []any:
		if item, ok := s["items"].(schema); ok {
			for i := range value {
				value[i] = item.coerce(value[i])
			}
		}
	case map[string]any:
		if properties, ok := s.rule("properties").(schema); ok {
			for name, field := range properties {
				if v, present := value[name]; present {
					value[name] = field.(schema).coerce(v)
				}
			}
		}
	}
	return v
}

func (s schema) coerceText(value string) any {
	switch s["type"] {
	case "integer", "number":
		if n, err := strconv.ParseFloat(strings.TrimSpace(value), 64); err == nil {
			return n
		}
	case "boolean":
		if b, err := strconv.ParseBool(strings.TrimSpace(value)); err == nil {
			return b
		}
	}
	return value
}
