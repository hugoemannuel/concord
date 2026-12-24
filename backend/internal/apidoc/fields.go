package apidoc

import "maps"

// field é um campo do corpo, da busca (query) ou da resposta.
type field struct {
	name     string
	schema   object
	required bool
}

func typed(name, kind, desc string) field {
	s := object{"type": kind}
	if desc != "" {
		s["description"] = desc
	}
	return field{name: name, schema: s}
}

func text(name, desc string) field    { return typed(name, "string", desc) }
func integer(name, desc string) field { return typed(name, "integer", desc) }
func number(name, desc string) field  { return typed(name, "number", desc) }
func flag(name, desc string) field    { return typed(name, "boolean", desc) }

// file é o arquivo de um formulário.
func file(name, desc string) field { return text(name, desc).with("format", "binary") }

func oneOf(name, desc string, options ...any) field {
	return text(name, desc).with("enum", options)
}

func list(name, desc string, items object) field {
	return typed(name, "array", desc).with("items", items)
}

func texts(name, desc string) field { return list(name, desc, object{"type": "string"}) }

// nested é um objeto com campos.
func nested(name, desc string, inner ...field) field {
	s := fields(inner)
	if desc != "" {
		s["description"] = desc
	}
	return field{name: name, schema: s}
}

// refers é um campo com um formato que já tem nome (ex.: Embed).
func refers(name, schema string) field { return field{name: name, schema: ref(schema)} }

func (f field) with(key string, value any) field {
	s := maps.Clone(f.schema)
	s[key] = value
	f.schema = s
	return f
}

func (f field) must() field { f.required = true; return f }

// orNull: mandar null tem um sentido próprio (tirar, limpar).
func (f field) orNull() field { return f.with("type", []any{f.schema["type"], "null"}) }

func (f field) max(n int) field {
	switch f.schema["type"] {
	case "string":
		return f.with("maxLength", n)
	case "array":
		return f.with("maxItems", n)
	}
	return f.with("maximum", n)
}

func (f field) min(n int) field { return f.with("minimum", n) }

func fields(list []field) object {
	properties, required := object{}, []string{}
	for _, f := range list {
		properties[f.name] = f.schema
		if f.required {
			required = append(required, f.name)
		}
	}
	s := object{"type": "object", "properties": properties}
	if len(required) > 0 {
		s["required"] = required
	}
	return s
}

func ref(name string) object { return object{"$ref": "#/components/schemas/" + name} }

func listOf(items object) object { return object{"type": "array", "items": items} }
