package botrules

import (
	"encoding/json"
	"math"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"testing"
	"unicode/utf8"
)

// Um conferidor de JSON Schema só com o que o regras.schema.json usa. Palavra que
// ele não conhece reprova o teste, para o esquema não ganhar regra sem conferência.

type checker struct {
	t    *testing.T
	root map[string]any
}

func newChecker(t *testing.T) *checker {
	t.Helper()
	c := &checker{t: t}
	if err := json.Unmarshal(Schema, &c.root); err != nil {
		t.Fatal(err)
	}
	return c
}

func (c *checker) valid(raw string) bool {
	c.t.Helper()
	var v any
	if err := json.Unmarshal([]byte(raw), &v); err != nil {
		c.t.Fatalf("%s: %v", raw, err)
	}
	return c.check(c.root, v)
}

func (c *checker) check(schema map[string]any, v any) bool {
	for word, want := range schema {
		if !c.word(schema, word, want, v) {
			return false
		}
	}
	return true
}

func (c *checker) word(schema map[string]any, word string, want, v any) bool {
	switch word {
	case "$schema", "$defs", "title", "description":
		return true
	case "$ref":
		name := strings.TrimPrefix(want.(string), "#/$defs/")
		return c.check(c.root["$defs"].(map[string]any)[name].(map[string]any), v)
	case "type":
		return c.typeOf(want, v)
	case "const":
		return reflect.DeepEqual(want, v)
	case "enum":
		return slices.ContainsFunc(want.([]any), func(o any) bool { return reflect.DeepEqual(o, v) })
	case "anyOf", "oneOf":
		n := 0
		for _, s := range want.([]any) {
			if c.check(s.(map[string]any), v) {
				n++
			}
		}
		return n == 1 || n > 1 && word == "anyOf"
	}
	switch v := v.(type) {
	case map[string]any:
		return c.object(schema, word, want, v)
	case []any:
		return c.list(word, want, v)
	case string:
		return c.text(word, want, v)
	case float64:
		return !(word == "minimum" && v < want.(float64)) && !(word == "maximum" && v > want.(float64))
	}
	return true
}

func (c *checker) typeOf(want, v any) bool {
	names, many := want.([]any)
	if !many {
		names = []any{want}
	}
	kind := map[reflect.Kind]string{reflect.Map: "object", reflect.Slice: "array", reflect.String: "string", reflect.Bool: "boolean", reflect.Float64: "number", reflect.Invalid: "null"}[reflect.ValueOf(v).Kind()]
	f, isNumber := v.(float64)
	return slices.Contains(names, any(kind)) || isNumber && f == math.Trunc(f) && slices.Contains(names, any("integer"))
}

func (c *checker) object(schema map[string]any, word string, want any, v map[string]any) bool {
	props, _ := schema["properties"].(map[string]any)
	switch word {
	case "properties":
		for name, s := range props {
			if field, ok := v[name]; ok && !c.check(s.(map[string]any), field) {
				return false
			}
		}
	case "required":
		for _, name := range want.([]any) {
			if _, ok := v[name.(string)]; !ok {
				return false
			}
		}
	case "additionalProperties":
		for name := range v {
			if _, known := props[name]; !known && want == false {
				return false
			}
		}
	default:
		c.unknown(word)
	}
	return true
}

func (c *checker) list(word string, want any, v []any) bool {
	switch word {
	case "items":
		return !slices.ContainsFunc(v, func(item any) bool { return !c.check(want.(map[string]any), item) })
	case "minItems":
		return float64(len(v)) >= want.(float64)
	case "maxItems":
		return float64(len(v)) <= want.(float64)
	}
	c.unknown(word)
	return true
}

func (c *checker) text(word string, want any, v string) bool {
	switch word {
	case "pattern":
		return regexp.MustCompile(want.(string)).MatchString(v)
	case "minLength":
		return float64(utf8.RuneCountInString(v)) >= want.(float64)
	case "maxLength":
		return float64(utf8.RuneCountInString(v)) <= want.(float64)
	}
	c.unknown(word)
	return true
}

var otherKinds = []string{"properties", "required", "additionalProperties", "items", "minItems", "maxItems", "pattern", "minLength", "maxLength", "minimum", "maximum"}

func (c *checker) unknown(word string) {
	if !slices.Contains(otherKinds, word) {
		c.t.Errorf("o esquema usa %q, que este teste não confere", word)
	}
}
