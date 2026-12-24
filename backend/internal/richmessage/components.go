package richmessage

import (
	"encoding/json"
)

// ParseComponents lê e valida o campo components (linhas de botões e listas).
// Com linksOnly só passa botão de link: é o que um webhook pode mandar, já que
// ninguém responderia ao clique.
func ParseComponents(raw json.RawMessage, linksOnly bool) ([]Row, error) {
	n, report := root(raw, "components")
	out := readComponents(n, linksOnly)
	if err := report.err(); err != nil {
		return nil, err
	}
	return out, nil
}

func readComponents(n node, linksOnly bool) []Row {
	p := &componentParser{linksOnly: linksOnly, ids: map[string]bool{}}
	var out []Row
	for _, item := range n.list(MaxRows) {
		if row, ok := p.row(item); ok {
			out = append(out, row)
		}
	}
	return out
}

type componentParser struct {
	linksOnly bool
	// ids: os custom_id já usados; repetido, o bot não saberia qual foi usado.
	ids map[string]bool
}

func (p *componentParser) row(n node) (Row, bool) {
	if !n.component(TypeRow, "precisa ser 1 (linha); botões e listas vão dentro de components") {
		return Row{}, false
	}
	list := n.get("components")
	before := len(n.report.problems)
	items := list.list(MaxButtonsInRow)
	if len(items) == 0 {
		if len(n.report.problems) == before {
			list.fail("precisa ter ao menos um botão ou uma lista")
		}
		return Row{}, false
	}
	row := Row{Type: TypeRow}
	for _, item := range items {
		if c, ok := p.component(item); ok {
			row.Components = append(row.Components, c)
		}
	}
	if len(row.Components) > 1 && hasSelect(row.Components) {
		list.fail("a lista (type 3) ocupa a linha inteira: coloque-a sozinha")
	}
	return row, true
}

func hasSelect(components []Component) bool {
	for _, c := range components {
		if c.Type == TypeSelect {
			return true
		}
	}
	return false
}

// component: é um objeto com o type esperado?
func (n node) component(want int, message string) bool {
	if n.missing() {
		n.fail("precisa ser um objeto, veio null")
	}
	if !n.object() {
		return false
	}
	if got := n.get("type").integer(1, 100); got == nil || *got != want {
		n.get("type").fail("%s", message)
		return false
	}
	return true
}

func (p *componentParser) component(n node) (Component, bool) {
	if n.missing() {
		n.fail("precisa ser um objeto, veio null")
	}
	if !n.object() {
		return Component{}, false
	}
	kind := 0
	if v := n.get("type").integer(0, 100); v != nil {
		kind = *v
	}
	switch {
	case kind == TypeButton:
		return p.button(n), true
	case kind == TypeSelect && !p.linksOnly:
		return p.selectMenu(n), true
	case p.linksOnly:
		n.get("type").fail("webhook só aceita botão de link (type 2, style 5)")
	default:
		n.get("type").fail("precisa ser 2 (botão) ou 3 (lista)")
	}
	return Component{}, false
}

func (p *componentParser) button(n node) Component {
	c := Component{
		Type:     TypeButton,
		Style:    1,
		Label:    n.get("label").text(maxLabel),
		Emoji:    parseEmoji(n.get("emoji")),
		Disabled: n.get("disabled").boolean(),
	}
	if style := n.get("style").integer(1, StyleLink); style != nil {
		c.Style = *style
	}
	if c.Label == "" && c.Emoji == "" {
		n.get("label").fail("é obrigatório quando não há emoji")
	}
	switch {
	case c.Style == StyleLink:
		c.URL = n.get("url").link()
		if n.get("url").missing() {
			n.get("url").fail("é obrigatório no botão de link (style 5)")
		}
	case p.linksOnly:
		n.get("style").fail("webhook só aceita botão de link (style 5)")
	default:
		c.CustomID = p.customID(n)
	}
	return c
}

func (p *componentParser) customID(n node) string {
	id := n.get("custom_id")
	value := id.required(maxCustomID)
	if value != "" && p.ids[value] {
		id.fail("está repetido: cada botão ou lista precisa do seu")
	}
	p.ids[value] = true
	return value
}

func (p *componentParser) selectMenu(n node) Component {
	c := Component{
		Type:        TypeSelect,
		CustomID:    p.customID(n),
		Placeholder: n.get("placeholder").text(maxPlaceholder),
		Disabled:    n.get("disabled").boolean(),
		MinValues:   n.get("min_values").integer(0, MaxOptions),
		MaxValues:   n.get("max_values").integer(1, MaxOptions),
		Options:     parseOptions(n.get("options")),
	}
	checkRange(n, c)
	return c
}

// checkRange: min_values e max_values fazem sentido com as opções dadas?
func checkRange(n node, c Component) {
	least, most := orOne(c.MinValues), orOne(c.MaxValues)
	if least > most {
		n.get("min_values").fail("não pode passar de max_values (%d)", most)
	}
	if len(c.Options) > 0 && most > len(c.Options) {
		n.get("max_values").fail("não pode passar do número de opções (%d)", len(c.Options))
	}
}

func orOne(v *int) int {
	if v == nil {
		return 1
	}
	return *v
}

func parseOptions(n node) []Option {
	items := n.list(MaxOptions)
	if len(items) == 0 {
		if _, isList := n.value.([]any); isList || n.missing() {
			n.fail("precisa ter de 1 a %d opções", MaxOptions)
		}
		return nil
	}
	seen := map[string]bool{}
	out := make([]Option, 0, len(items))
	for _, item := range items {
		if item.missing() {
			item.fail("precisa ser um objeto, veio null")
		}
		if !item.object() {
			continue
		}
		o := Option{
			Label:       item.get("label").required(maxOptionText),
			Value:       item.get("value").required(maxOptionText),
			Description: item.get("description").text(maxOptionText),
			Emoji:       parseEmoji(item.get("emoji")),
			Default:     item.get("default").boolean(),
		}
		if o.Value != "" && seen[o.Value] {
			item.get("value").fail("está repetido: cada opção precisa do seu")
		}
		seen[o.Value] = true
		out = append(out, o)
	}
	return out
}

// parseEmoji: o emoji em texto ("🎉") ou como o Discord manda ({"name":"🎉"}).
func parseEmoji(n node) string {
	if _, ok := n.value.(map[string]any); ok {
		return n.get("name").text(maxEmoji)
	}
	return n.text(maxEmoji)
}
