package interaction

import (
	"encoding/json"
	"fmt"
	"slices"

	"gin-quickstart/backend/internal/richmessage"
)

// press confere que o botão ou a lista existe mesmo nesta mensagem, está ligado e
// que as escolhas são da lista.
func press(rows []richmessage.Row, customID string, rawValues json.RawMessage) (*ComponentUse, error) {
	c := findComponent(rows, customID)
	switch {
	case c == nil:
		return nil, ErrComponentNotFound
	case c.Disabled:
		return nil, ErrComponentDisabled
	case c.Type != richmessage.TypeSelect:
		return &ComponentUse{CustomID: customID, Kind: "button", Values: []string{}}, nil
	}
	values, ok := chosen(*c, rawValues)
	if !ok {
		return nil, &InvalidValue{Kind: "values", Reason: howMany(*c)}
	}
	return &ComponentUse{CustomID: customID, Kind: "select", Values: values}, nil
}

func findComponent(rows []richmessage.Row, customID string) *richmessage.Component {
	if customID == "" { // o botão de link não tem custom_id
		return nil
	}
	for _, row := range rows {
		for i := range row.Components {
			if row.Components[i].CustomID == customID {
				return &row.Components[i]
			}
		}
	}
	return nil
}

func chosen(c richmessage.Component, raw json.RawMessage) ([]string, bool) {
	values := []string{}
	if len(raw) > 0 && json.Unmarshal(raw, &values) != nil {
		return nil, false
	}
	least, most := selectRange(c)
	if len(values) < least || len(values) > most {
		return nil, false
	}
	for i, v := range values {
		known := slices.ContainsFunc(c.Options, func(o richmessage.Option) bool { return o.Value == v })
		if !known || slices.Contains(values[:i], v) {
			return nil, false
		}
	}
	return append([]string{}, values...), true
}

// selectRange: quantos itens a lista aceita (sem dizer, um).
func selectRange(c richmessage.Component) (least, most int) {
	least, most = 1, 1
	if c.MinValues != nil {
		least = *c.MinValues
	}
	if c.MaxValues != nil {
		most = *c.MaxValues
	}
	return least, most
}

func howMany(c richmessage.Component) string {
	least, most := selectRange(c)
	switch {
	case least == 1 && most == 1:
		return "Escolha um item da lista."
	case least == most:
		return fmt.Sprintf("Escolha %d itens da lista.", most)
	}
	return fmt.Sprintf("Escolha de %d a %d itens da lista.", least, most)
}
