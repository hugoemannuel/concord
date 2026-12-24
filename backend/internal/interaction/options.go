package interaction

import (
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/botcommand"
)

// places: o que existe onde o comando foi usado, visto por quem usou.
type places interface {
	hasUser(id string) bool
	hasChannel(id string) bool
	hasRole(id string) bool
}

// readOptions confere cada opção com o que o bot registrou. Só as preenchidas vão
// para o bot. O erro é *InvalidValue, com a primeira que não serve.
func readOptions(options []botcommand.Option, given map[string]json.RawMessage, p places) (map[string]any, error) {
	out := map[string]any{}
	known := map[string]bool{}
	for _, o := range options {
		known[o.Name] = true
		value, reason := readOption(o, given[o.Name], p)
		if reason != "" {
			return nil, &InvalidValue{Kind: "option", Name: o.Name, Reason: reason}
		}
		if value != nil {
			out[o.Name] = value
		}
	}
	for name := range given {
		if !known[name] {
			return nil, &InvalidValue{Kind: "option", Name: name, Reason: "Esta opção não existe mais neste comando."}
		}
	}
	return out, nil
}

const fillThis = "Preencha este campo."

// readOption devolve o valor (nil = em branco) ou por que não serve.
func readOption(o botcommand.Option, raw json.RawMessage, p places) (value any, reason string) {
	v := decode(raw)
	if v == nil {
		if o.Required {
			return nil, fillThis
		}
		return nil, ""
	}
	switch o.Type {
	case botcommand.String:
		return readText(o, v)
	case botcommand.Integer, botcommand.Number:
		return readNumber(o, v)
	case botcommand.Boolean:
		if b, ok := v.(bool); ok {
			return b, ""
		}
		return nil, "Escolha sim ou não."
	}
	return readPlace(o.Type, v, p)
}

// decode lê o valor; ausente, null e texto em branco valem nil.
func decode(raw json.RawMessage) any {
	var v any
	if json.Unmarshal(raw, &v) != nil {
		return nil
	}
	if s, ok := v.(string); ok {
		if s = strings.TrimSpace(strings.ReplaceAll(s, "\x00", "")); s == "" {
			return nil
		}
		return s
	}
	return v
}

func readText(o botcommand.Option, v any) (any, string) {
	s, ok := v.(string)
	if !ok {
		return nil, "Escreva um texto."
	}
	if len(o.Choices) > 0 {
		return readChoice(o, s)
	}
	least, most := 0.0, float64(botcommand.MaxText)
	if o.Min != nil {
		least = *o.Min
	}
	if o.Max != nil {
		most = *o.Max
	}
	return s, lengthProblem(s, int(least), int(most))
}

func lengthProblem(s string, least, most int) string {
	switch size := utf8.RuneCountInString(s); {
	case size < least:
		return fmt.Sprintf("Escreva pelo menos %d letras.", least)
	case size > most:
		return fmt.Sprintf("Escreva no máximo %d letras.", most)
	}
	return ""
}

func readChoice(o botcommand.Option, v any) (any, string) {
	for _, c := range o.Choices {
		if c.Value == v {
			return v, ""
		}
	}
	return nil, "Escolha um item da lista."
}

// maxExact: acima disso o float64 do JSON não guarda o inteiro certo.
const maxExact = 1 << 53

func readNumber(o botcommand.Option, v any) (any, string) {
	f, ok := v.(float64)
	whole := o.Type == botcommand.Integer
	switch {
	case whole && (!ok || f != math.Trunc(f) || math.Abs(f) > maxExact):
		return nil, "Digite um número inteiro."
	case !ok:
		return nil, "Digite um número."
	case o.Min != nil && f < *o.Min:
		return nil, fmt.Sprintf("O menor valor é %s.", plain(*o.Min))
	case o.Max != nil && f > *o.Max:
		return nil, fmt.Sprintf("O maior valor é %s.", plain(*o.Max))
	}
	if len(o.Choices) > 0 {
		if _, reason := readChoice(o, f); reason != "" {
			return nil, reason
		}
	}
	if whole {
		return int64(f), ""
	}
	return f, ""
}

// plain escreve o número como no Brasil, sem notação científica.
func plain(f float64) string {
	raw, _ := json.Marshal(f)
	return strings.Replace(string(raw), ".", ",", 1)
}

func readPlace(typ string, v any, p places) (any, string) {
	id, _ := v.(string)
	switch typ {
	case botcommand.User:
		if !p.hasUser(id) {
			return nil, "Escolha uma pessoa daqui."
		}
	case botcommand.Channel:
		if !p.hasChannel(id) {
			return nil, "Escolha um canal que você vê."
		}
	default:
		if !p.hasRole(id) {
			return nil, "Escolha um cargo deste servidor."
		}
	}
	return id, ""
}
