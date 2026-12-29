package botrules

import (
	"bytes"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/google/uuid"
)

// Leitura das regras. Quem escreve pode ser uma pessoa ou uma IA: cada problema
// sai com o caminho do campo e o que pôr no lugar, todos de uma vez. O
// regras.schema.json descreve o mesmo formato (schema_test.go confere os dois).

// Parse lê a lista de regras: `[...]` ou `{"rules":[...]}`. O erro é
// *richmessage.Error.
func Parse(raw json.RawMessage) ([]Rule, error) {
	raw, err := unwrap(raw)
	if err != nil {
		return nil, err
	}
	list, problems := richmessage.Read(raw, "rules")
	if list.Missing() {
		return nil, richmessage.Invalid("rules", "mande a lista de regras (vazia, [], apaga todas)")
	}
	r := newReader()
	rules := []Rule{}
	for _, item := range list.Items(MaxRules) {
		if item.Object() {
			rules = append(rules, r.rule(item))
		}
	}
	if err := problems(); err != nil {
		return nil, err
	}
	return rules, checkSize(rules)
}

// ParseOne lê uma regra avulsa ("Testar agora").
func ParseOne(raw json.RawMessage) (Rule, error) {
	n, problems := richmessage.Read(raw, "rule")
	if !n.Object() {
		return Rule{}, problems()
	}
	rule := newReader().rule(n)
	return rule, problems()
}

func unwrap(raw json.RawMessage) (json.RawMessage, error) {
	if trimmed := bytes.TrimSpace(raw); len(trimmed) == 0 || trimmed[0] != '{' {
		return raw, nil
	}
	var body struct {
		Rules json.RawMessage `json:"rules"`
	}
	if err := json.Unmarshal(raw, &body); err != nil {
		return nil, richmessage.Invalid("rules", "JSON inválido")
	}
	return body.Rules, nil
}

func checkSize(rules []Rule) error {
	if raw, _ := json.Marshal(rules); len(raw) > maxRulesBytes {
		return richmessage.Invalid("rules", "todas as regras juntas passam de 128 KB: use textos menores ou menos regras")
	}
	if botcommand.TooBig(Commands(rules)) {
		return richmessage.Invalid("rules", "os comandos juntos passam de 64 KB: use menos escolhas ou descrições menores")
	}
	return nil
}

// Commands são os comandos com barra das regras ligadas.
func Commands(rules []Rule) []botcommand.Command {
	commands := []botcommand.Command{}
	for _, r := range rules {
		if r.Enabled && r.Trigger.Type == OnCommand {
			commands = append(commands, botcommand.Command{Name: r.Trigger.Name, Description: r.Trigger.Description, Options: append([]botcommand.Option{}, r.Trigger.Options...)})
		}
	}
	return commands
}

// reader acusa o que se repete entre as regras de uma lista.
type reader struct {
	ids, commands, buttons map[string]bool
	schedules              int
}

func newReader() *reader {
	return &reader{ids: map[string]bool{}, commands: map[string]bool{}, buttons: map[string]bool{}}
}

func once(seen map[string]bool, n richmessage.Node, value, problem string) {
	if value != "" && seen[value] {
		n.Fail("%s", problem)
	}
	seen[value] = true
}

func (r *reader) rule(n richmessage.Node) Rule {
	only(n, "", "id", "name", "enabled", "trigger", "conditions", "actions", "status")
	rule := Rule{ID: readID(n.Get("id"), "regra (tire o campo se a regra é nova)"), Name: n.Get("name").Text(maxName), Enabled: true}
	once(r.ids, n.Get("id"), rule.ID, "está repetido: cada regra tem o seu")
	if enabled := n.Get("enabled"); !enabled.Missing() {
		rule.Enabled = enabled.Boolean()
	}
	rule.Trigger = r.trigger(n.Get("trigger"))
	rule.Conditions = readConditions(n.Get("conditions"), rule.Trigger.Type)
	rule.Actions = readActions(n.Get("actions"), rule.Trigger)
	return rule
}

// only acusa campo que o objeto não tem: um nome errado passaria sem efeito.
func only(n richmessage.Node, what string, fields ...string) {
	object, _ := n.Value().(map[string]any)
	names := make([]string, 0, len(object))
	for name := range object {
		if !slices.Contains(fields, name) {
			names = append(names, name)
		}
	}
	slices.Sort(names)
	for _, name := range names {
		if what == "" {
			n.Get(name).Fail("este campo não existe; use %s", strings.Join(fields, ", "))
		} else {
			n.Get(name).Fail("este campo não existe em %s; use %s", what, strings.Join(fields, ", "))
		}
	}
}

// choose lê um campo obrigatório com valores fechados ("" se não serve).
func choose(n richmessage.Node, values []string) string {
	s, _ := n.Value().(string)
	if !slices.Contains(values, s) {
		n.Fail("precisa ser %s", oneOf(values))
		return ""
	}
	return s
}

func oneOf(values []string) string {
	if len(values) == 1 {
		return values[0]
	}
	last := len(values) - 1
	return strings.Join(values[:last], ", ") + " ou " + values[last]
}

// readID lê um UUID; vazio se não veio.
func readID(n richmessage.Node, what string) string {
	id := n.Text(100)
	if id != "" && !isID(id) {
		n.Fail("precisa ser o id de %s, como 3f2c8a50-6f0e-4a57-9d0b-6a1f0d5e7c11", what)
		return ""
	}
	return strings.ToLower(id)
}

func isID(s string) bool { return len(s) == 36 && uuid.Validate(s) == nil }

func requiredID(n richmessage.Node, what string) string {
	if n.Missing() {
		n.Fail("é obrigatório: o id de %s", what)
		return ""
	}
	return readID(n, what)
}

// withoutPlace: gatilhos que não acontecem num canal nem têm quem já tenha cargo.
var withoutPlace = []string{OnMemberJoin, OnMemberLeave, OnSchedule}

func readConditions(n richmessage.Node, trigger string) Conditions {
	c := Conditions{ChannelIDs: []string{}, RoleIDs: []string{}}
	if n.Missing() || !n.Object() {
		return c
	}
	only(n, "conditions", "channel_ids", "role_ids", "managers_only", "cooldown_seconds")
	c.ChannelIDs = readIDs(n.Get("channel_ids"), "um canal")
	c.RoleIDs = readIDs(n.Get("role_ids"), "um cargo")
	c.ManagersOnly = n.Get("managers_only").Boolean()
	if slices.Contains(withoutPlace, trigger) {
		c.rejectPlace(n, trigger)
	}
	if seconds := n.Get("cooldown_seconds").Integer(0, MaxCooldown); seconds != nil {
		c.CooldownSeconds = *seconds
	}
	return c
}

// rejectPlace acusa o que só vale para quem usa a regra num canal.
func (c Conditions) rejectPlace(n richmessage.Node, trigger string) {
	if len(c.ChannelIDs) > 0 {
		n.Get("channel_ids").Fail("não vale em %s, que não acontece num canal; onde o bot escreve vai em channel_id da ação", trigger)
	}
	if len(c.RoleIDs) > 0 {
		n.Get("role_ids").Fail("não vale em %s, que não tem cargo para conferir", trigger)
	}
	if c.ManagersOnly {
		n.Get("managers_only").Fail("não vale em %s, que ninguém usa", trigger)
	}
}

func readIDs(n richmessage.Node, what string) []string {
	ids := []string{}
	for _, item := range n.Items(maxTargets) {
		if id := requiredID(item, what); id != "" && !slices.Contains(ids, id) {
			ids = append(ids, id)
		}
	}
	return ids
}

// checkText confere as variáveis de um texto da regra.
func checkText(n richmessage.Node, trigger Trigger) {
	text, ok := n.Value().(string)
	if !ok || len(text) > 4*maxDescription {
		return // o tamanho já foi acusado
	}
	pieces, err := parseTemplate(text)
	if err != nil {
		n.Fail("%v", err)
		return
	}
	walk(pieces, func(p piece) {
		if problem := misused(p, trigger); problem != "" {
			n.Fail("%s", problem)
		}
	})
}

// misused: a variável não tem valor neste gatilho.
func misused(p piece, trigger Trigger) string {
	switch {
	case trigger.Type == "":
		return "" // o gatilho já foi acusado
	case p.name == varOption && !hasOption(trigger, p.arg):
		return fmt.Sprintf("{opcao.%s}: o comando não tem esta opção em trigger.options", p.arg)
	case (p.name == varUser || p.name == varUserName) && trigger.Type == OnSchedule:
		return fmt.Sprintf("{%s} não vale em schedule: ninguém disparou a regra", p.name)
	case p.name == varMessage && trigger.Type != OnMessage && trigger.Type != OnMention:
		return "{mensagem} só vale em message e mention"
	}
	return ""
}

func hasOption(trigger Trigger, name string) bool {
	return slices.ContainsFunc(trigger.Options, func(o botcommand.Option) bool { return o.Name == name })
}
