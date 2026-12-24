package richmessage

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/url"
	"strconv"
	"strings"
	"unicode/utf8"
)

// Problem é um erro de formato: o caminho do campo e o que corrigir.
type Problem struct {
	Path    string `json:"path"`
	Message string `json:"message"`
}

// Error junta os problemas achados numa mensagem.
type Error struct{ Problems []Problem }

func (e *Error) Error() string {
	lines := make([]string, len(e.Problems))
	for i, p := range e.Problems {
		lines[i] = p.Path + ": " + p.Message
	}
	return strings.Join(lines, "; ")
}

// Invalid é um erro de um campo só (para quem valida o que não é deste pacote).
func Invalid(path, message string) *Error {
	return &Error{Problems: []Problem{{Path: path, Message: message}}}
}

// Join junta os problemas de várias leituras; nil se não houve nenhum.
func Join(errs ...error) error {
	var all []Problem
	for _, err := range errs {
		var e *Error
		switch {
		case errors.As(err, &e):
			all = append(all, e.Problems...)
		case err != nil:
			return err
		}
	}
	if len(all) == 0 {
		return nil
	}
	return &Error{Problems: all}
}

// maxProblems: além disso a lista não ajuda mais ninguém.
const maxProblems = 20

// report acumula os problemas de uma leitura.
type report struct{ problems []Problem }

func (r *report) add(path, format string, args ...any) {
	if len(r.problems) < maxProblems {
		r.problems = append(r.problems, Problem{Path: path, Message: fmt.Sprintf(format, args...)})
	}
}

func (r *report) err() error {
	if len(r.problems) == 0 {
		return nil
	}
	return &Error{Problems: r.problems}
}

// node é um valor do JSON e o caminho até ele. Os leitores anotam o problema no
// report e devolvem o valor zero, para uma leitura só achar todos os erros.
type node struct {
	report *report
	path   string
	value  any
}

// root lê o JSON de um campo. Ausente ou null: value nil.
func root(raw json.RawMessage, path string) (node, *report) {
	r := &report{}
	n := node{report: r, path: path}
	if len(bytes.TrimSpace(raw)) == 0 {
		return n, r
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	if err := dec.Decode(&n.value); err != nil {
		n.fail("JSON inválido")
	}
	return n, r
}

func (n node) fail(format string, args ...any) { n.report.add(n.path, format, args...) }

func (n node) missing() bool { return n.value == nil }

func (n node) get(key string) node {
	fields, _ := n.value.(map[string]any)
	return node{report: n.report, path: n.path + "." + key, value: fields[key]}
}

// object: o valor é um objeto? Ausente não é erro.
func (n node) object() bool {
	if n.missing() {
		return false
	}
	if _, ok := n.value.(map[string]any); !ok {
		n.fail("precisa ser um objeto, veio %s", kindOf(n.value))
		return false
	}
	return true
}

// list: os itens da lista, no máximo max.
func (n node) list(max int) []node {
	if n.missing() {
		return nil
	}
	items, ok := n.value.([]any)
	if !ok {
		n.fail("precisa ser uma lista, veio %s", kindOf(n.value))
		return nil
	}
	if len(items) > max {
		n.fail("tem %d itens; o máximo é %d", len(items), max)
		return nil
	}
	out := make([]node, len(items))
	for i, item := range items {
		out[i] = node{report: n.report, path: n.path + "[" + strconv.Itoa(i) + "]", value: item}
	}
	return out
}

// text: texto aparado de até max letras. Número e verdadeiro/falso viram texto,
// como no Discord. O NUL sai: o Postgres não o guarda. A marca de data do Discord
// vira a data escrita (timestamp.go).
func (n node) text(max int) string {
	var s string
	switch v := n.value.(type) {
	case nil:
		return ""
	case string:
		s = v
	case json.Number:
		s = v.String()
	case bool:
		s = strconv.FormatBool(v)
	default:
		n.fail("precisa ser um texto, veio %s", kindOf(v))
		return ""
	}
	s = readableTimes(strings.TrimSpace(strings.ReplaceAll(s, "\x00", "")))
	if size := utf8.RuneCountInString(s); size > max {
		n.fail("tem %d letras; o máximo é %d", size, max)
		return ""
	}
	return s
}

// required: como text, mas vazio é problema.
func (n node) required(max int) string {
	before := len(n.report.problems)
	s := n.text(max)
	if s == "" && len(n.report.problems) == before {
		n.fail("é obrigatório")
	}
	return s
}

// integer: número inteiro entre min e max (nil se ausente ou inválido).
func (n node) integer(min, max int) *int {
	if n.missing() {
		return nil
	}
	number, ok := n.value.(json.Number)
	if !ok {
		n.fail("precisa ser um número inteiro, veio %s", kindOf(n.value))
		return nil
	}
	f, err := number.Float64()
	if err != nil || f != math.Trunc(f) || f < float64(min) || f > float64(max) {
		n.fail("precisa ser um número inteiro de %d a %d", min, max)
		return nil
	}
	i := int(f)
	return &i
}

func (n node) boolean() bool {
	if n.missing() {
		return false
	}
	b, ok := n.value.(bool)
	if !ok {
		n.fail("precisa ser true ou false, veio %s", kindOf(n.value))
	}
	return b
}

// link: endereço http(s) com host.
func (n node) link() string {
	raw := n.text(maxURL)
	if raw == "" {
		return ""
	}
	if !IsWebURL(raw) {
		n.fail("precisa ser um endereço que começa com http:// ou https://")
		return ""
	}
	return raw
}

// IsWebURL: http(s), com host e sem usuário nem espaço.
func IsWebURL(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Hostname() != "" && u.User == nil &&
		!strings.ContainsAny(raw, " \t\r\n")
}

func kindOf(v any) string {
	switch v.(type) {
	case nil:
		return "null"
	case string:
		return "um texto"
	case json.Number:
		return "um número"
	case bool:
		return "true ou false"
	case []any:
		return "uma lista"
	}
	return "um objeto"
}

// ParseText lê um texto solto do corpo (content, username), com o mesmo jeito de
// dizer o que está errado. Ausente ou null: "".
func ParseText(raw json.RawMessage, path string, max int) (string, error) {
	n, report := root(raw, path)
	s := n.text(max)
	return s, report.err()
}

// ParseLink é o ParseText de um endereço http(s).
func ParseLink(raw json.RawMessage, path string) (string, error) {
	n, report := root(raw, path)
	s := n.link()
	return s, report.err()
}
