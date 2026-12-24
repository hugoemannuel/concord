package botcommand

import (
	"bytes"
	"encoding/json"
	"regexp"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/richmessage"
)

// Parse lê a lista de comandos que um bot registra: `[...]` ou
// `{"commands":[...]}`. O erro é *richmessage.Error, com o caminho de cada campo.
func Parse(raw json.RawMessage) ([]Command, error) {
	raw, err := unwrap(raw)
	if err != nil {
		return nil, err
	}
	list, problems := richmessage.Read(raw, "commands")
	if list.Missing() {
		return nil, richmessage.Invalid("commands", "mande a lista de comandos (vazia, [], tira todos)")
	}
	commands := []Command{}
	names := unique{}
	for _, item := range list.Items(MaxCommands) {
		if item.Object() {
			commands = append(commands, parseCommand(item, names))
		}
	}
	if err := problems(); err != nil {
		return nil, err
	}
	if TooBig(commands) {
		return nil, richmessage.Invalid("commands", "a lista inteira tem mais de 64 KB: use menos escolhas ou descrições menores")
	}
	return commands, nil
}

// TooBig: a lista inteira passa do que cabe no menu de um canal.
func TooBig(commands []Command) bool {
	raw, _ := json.Marshal(commands)
	return len(raw) > maxListBytes
}

// ParseOne lê um comando que está dentro de outro formato (o gatilho de uma regra
// do bot sem código). Os erros vão para n.
func ParseOne(n richmessage.Node) Command { return parseCommand(n, unique{}) }

// unwrap tira a lista de dentro de {"commands": [...]}.
func unwrap(raw json.RawMessage) (json.RawMessage, error) {
	if trimmed := bytes.TrimSpace(raw); len(trimmed) == 0 || trimmed[0] != '{' {
		return raw, nil
	}
	var body struct {
		Commands json.RawMessage `json:"commands"`
	}
	if err := json.Unmarshal(raw, &body); err != nil {
		return nil, richmessage.Invalid("commands", "JSON inválido")
	}
	return body.Commands, nil
}

// unique acusa o valor repetido numa lista.
type unique map[any]bool

func (u unique) check(n richmessage.Node, value any) {
	if u[value] {
		n.Fail("está repetido")
	}
	u[value] = true
}

func parseCommand(n richmessage.Node, names unique) Command {
	c := Command{Name: parseName(n.Get("name"), names), Description: n.Get("description").Required(maxDescription), Options: []Option{}}
	options := unique{}
	for _, item := range n.Get("options").Items(MaxOptions) {
		if item.Object() {
			c.Options = append(c.Options, parseOption(item, options))
		}
	}
	return c
}

// validName: como no Discord, em minúsculas.
var validName = regexp.MustCompile(`^[-_\p{L}\p{M}\p{N}]{1,32}$`)

func parseName(n richmessage.Node, names unique) string {
	name := n.Text(200)
	if !validName.MatchString(name) || strings.ToLower(name) != name {
		n.Fail("precisa ter de 1 a 32 letras minúsculas, números, - ou _, sem espaço")
		return name
	}
	names.check(n, name)
	return name
}

func parseOption(n richmessage.Node, names unique) Option {
	o := Option{
		Name:        parseName(n.Get("name"), names),
		Description: n.Get("description").Required(maxDescription),
		Type:        parseType(n.Get("type")),
		Required:    n.Get("required").Boolean(),
	}
	lowest, highest := limitsOf(o.Type)
	if min := firstOf(n, "min", "min_value", "min_length"); writable(o.Type, min) {
		o.Min = min.Number(lowest, highest)
	}
	if max := firstOf(n, "max", "max_value", "max_length"); writable(o.Type, max) {
		o.Max = max.Number(lowest, highest)
	}
	if o.Min != nil && o.Max != nil && *o.Min > *o.Max {
		n.Get("min").Fail("não pode passar de max (%v)", *o.Max)
	}
	if choices := n.Get("choices"); writable(o.Type, choices) {
		o.Choices = parseChoices(choices, o.Type)
	}
	return o
}

// firstOf: o campo por um dos nomes (o nosso e os do Discord).
func firstOf(n richmessage.Node, keys ...string) richmessage.Node {
	for _, key := range keys {
		if field := n.Get(key); !field.Missing() {
			return field
		}
	}
	return n.Get(keys[0])
}

// writable: escolhas, mínimo e máximo só valem no que a pessoa escreve.
func writable(typ string, n richmessage.Node) bool {
	if n.Missing() {
		return false
	}
	if typ != "" && typ != String && typ != Integer && typ != Number {
		n.Fail("só vale em string, integer e number")
		return false
	}
	return true
}

// limitsOf: até onde min e max podem ir.
func limitsOf(typ string) (lowest, highest float64) {
	if typ == String {
		return 0, MaxText
	}
	return -maxInteger, maxInteger
}

// discordTypes: o número de cada tipo no Discord.
var discordTypes = map[json.Number]string{"3": String, "4": Integer, "5": Boolean, "6": User, "7": Channel, "8": Role, "10": Number}

func parseType(n richmessage.Node) string {
	switch v := n.Value().(type) {
	case string:
		if slices.Contains(types, v) {
			return v
		}
	case json.Number:
		if typ := discordTypes[v]; typ != "" {
			return typ
		}
	}
	n.Fail("precisa ser string, integer, number, boolean, user, channel ou role")
	return ""
}

func parseChoices(n richmessage.Node, typ string) []Choice {
	var out []Choice
	values := unique{}
	for _, item := range n.Items(MaxChoices) {
		if !item.Object() {
			continue
		}
		c := Choice{Name: item.Get("name").Required(maxChoiceText), Value: choiceValue(item.Get("value"), typ)}
		if c.Value != nil {
			values.check(item.Get("value"), c.Value)
		}
		out = append(out, c)
	}
	return out
}

// choiceValue lê o valor no tipo da opção; nil se não serve (já anotado).
func choiceValue(n richmessage.Node, typ string) any {
	if typ == String {
		if s := n.Required(maxChoiceText); s != "" {
			return s
		}
		return nil
	}
	if n.Missing() {
		n.Fail("é obrigatório")
		return nil
	}
	v := n.Number(-maxInteger, maxInteger)
	if v == nil {
		return nil
	}
	if typ == Integer && *v != float64(int64(*v)) {
		n.Fail("precisa ser um número inteiro")
		return nil
	}
	return *v
}
