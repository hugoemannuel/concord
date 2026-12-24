package interaction

import (
	"encoding/json"
	"fmt"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/richmessage"
)

const (
	maxModalTitle  = 45
	maxFieldLabel  = 45
	maxPlaceholder = 100
	maxCustomID    = 100
	maxModalFields = 5
)

// Modal é a janelinha com campos que um bot abre no app de quem usou.
type Modal struct {
	CustomID string       `json:"custom_id"`
	Title    string       `json:"title"`
	Fields   []ModalField `json:"fields"`
}

type ModalField struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Style       string `json:"style"` // short ou long
	Required    bool   `json:"required"`
	Placeholder string `json:"placeholder,omitempty"`
	MaxLength   int    `json:"max_length"`
}

// parseModal valida o modal que o bot mandou; o erro é *richmessage.Error.
func parseModal(d Data) (*Modal, error) {
	fields, problems := richmessage.Read(d.Fields, "data.fields")
	m := &Modal{CustomID: strings.TrimSpace(d.CustomID), Title: strings.TrimSpace(d.Title)}
	seen := map[string]bool{}
	for _, item := range fields.Items(maxModalFields) {
		if item.Object() {
			m.Fields = append(m.Fields, parseField(item, seen))
		}
	}
	err := richmessage.Join(requiredText("data.custom_id", m.CustomID, maxCustomID), requiredText("data.title", m.Title, maxModalTitle), problems())
	if err == nil && len(m.Fields) == 0 {
		err = richmessage.Invalid("data.fields", fmt.Sprintf("precisa ter de 1 a %d campos", maxModalFields))
	}
	return m, err
}

// requiredText: nil se o texto serve.
func requiredText(path, s string, max int) error {
	if s == "" {
		return richmessage.Invalid(path, "é obrigatório")
	}
	if size := utf8.RuneCountInString(s); size > max {
		return richmessage.Invalid(path, fmt.Sprintf("tem %d letras; o máximo é %d", size, max))
	}
	return nil
}

func parseField(n richmessage.Node, seen map[string]bool) ModalField {
	f := ModalField{
		ID:          n.Get("id").Required(maxCustomID),
		Label:       n.Get("label").Required(maxFieldLabel),
		Style:       n.Get("style").Text(20),
		Required:    n.Get("required").Boolean(),
		Placeholder: n.Get("placeholder").Text(maxPlaceholder),
		MaxLength:   botcommand.MaxText,
	}
	if f.ID != "" && seen[f.ID] {
		n.Get("id").Fail("está repetido")
	}
	seen[f.ID] = true
	if f.Style == "" {
		f.Style = "short"
	}
	if f.Style != "short" && f.Style != "long" {
		n.Get("style").Fail("precisa ser short ou long")
	}
	if max := n.Get("max_length").Integer(1, botcommand.MaxText); max != nil {
		f.MaxLength = *max
	}
	return f
}

// read confere o que a pessoa preencheu: todos os campos vão, em branco se for o caso.
func (m *Modal) read(raw json.RawMessage) (map[string]string, error) {
	var given map[string]string
	if err := json.Unmarshal(raw, &given); err != nil {
		return nil, ErrInvalidUse
	}
	out := map[string]string{}
	for _, f := range m.Fields {
		value := strings.TrimSpace(strings.ReplaceAll(given[f.ID], "\x00", ""))
		reason := lengthProblem(value, 0, f.MaxLength)
		if f.Required && value == "" {
			reason = fillThis
		}
		if reason != "" {
			return nil, &InvalidValue{Kind: "field", Name: f.ID, Reason: reason}
		}
		out[f.ID] = value
	}
	for id := range given {
		if _, known := out[id]; !known {
			return nil, &InvalidValue{Kind: "field", Name: id, Reason: "Este campo não existe mais."}
		}
	}
	return out, nil
}
