package interaction

import (
	"encoding/json"
	"errors"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

func num(f float64) *float64 { return &f }

type fakePlaces struct{}

func (fakePlaces) hasUser(id string) bool    { return id == "ana" }
func (fakePlaces) hasChannel(id string) bool { return id == "geral" }
func (fakePlaces) hasRole(id string) bool    { return id == "mod" }

func TestReadOptions(t *testing.T) {
	options := []botcommand.Option{
		{Name: "nome", Type: botcommand.String, Required: true, Min: num(2), Max: num(5)},
		{Name: "cor", Type: botcommand.String, Choices: []botcommand.Choice{{Name: "Azul", Value: "azul"}}},
		{Name: "lados", Type: botcommand.Integer, Min: num(2), Max: num(100)},
		{Name: "nota", Type: botcommand.Number, Choices: []botcommand.Choice{{Name: "Meio", Value: 0.5}}},
		{Name: "sim", Type: botcommand.Boolean},
		{Name: "quem", Type: botcommand.User},
		{Name: "onde", Type: botcommand.Channel},
		{Name: "cargo", Type: botcommand.Role},
	}
	read := func(raw string) (map[string]any, error) {
		var given map[string]json.RawMessage
		if err := json.Unmarshal([]byte(raw), &given); err != nil {
			t.Fatal(err)
		}
		return readOptions(options, given, fakePlaces{})
	}
	got, err := read(`{"nome":" Ana ","cor":"azul","lados":6,"nota":0.5,"sim":false,"quem":"ana","onde":"geral","cargo":"mod"}`)
	want := map[string]any{"nome": "Ana", "cor": "azul", "lados": int64(6), "nota": 0.5, "sim": false, "quem": "ana", "onde": "geral", "cargo": "mod"}
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Errorf("readOptions = %v, %v", got, err)
	}
	if got, err := read(`{"nome":"Ana","cor":null,"quem":""}`); err != nil || len(got) != 1 {
		t.Errorf("vazias ficam de fora: %v %v", got, err)
	}
	tests := []struct{ raw, option, reason string }{
		{`{}`, "nome", "Preencha este campo."},
		{`{"nome":"  "}`, "nome", "Preencha este campo."},
		{`{"nome":"A"}`, "nome", "Escreva pelo menos 2 letras."},
		{`{"nome":"Anabela"}`, "nome", "Escreva no máximo 5 letras."},
		{`{"nome":3}`, "nome", "Escreva um texto."},
		{`{"nome":"Ana","cor":"roxo"}`, "cor", "Escolha um item da lista."},
		{`{"nome":"Ana","lados":2.5}`, "lados", "Digite um número inteiro."},
		{`{"nome":"Ana","lados":"6"}`, "lados", "Digite um número inteiro."},
		{`{"nome":"Ana","lados":1}`, "lados", "O menor valor é 2."},
		{`{"nome":"Ana","lados":1e30}`, "lados", "Digite um número inteiro."},
		{`{"nome":"Ana","lados":101}`, "lados", "O maior valor é 100."},
		{`{"nome":"Ana","nota":0.7}`, "nota", "Escolha um item da lista."},
		{`{"nome":"Ana","nota":"x"}`, "nota", "Digite um número."},
		{`{"nome":"Ana","sim":"sim"}`, "sim", "Escolha sim ou não."},
		{`{"nome":"Ana","quem":"bia"}`, "quem", "Escolha uma pessoa daqui."},
		{`{"nome":"Ana","onde":"segredo"}`, "onde", "Escolha um canal que você vê."},
		{`{"nome":"Ana","cargo":7}`, "cargo", "Escolha um cargo deste servidor."},
		{`{"nome":"Ana","outra":1}`, "outra", "Esta opção não existe mais neste comando."},
	}
	for _, tt := range tests {
		_, err := read(tt.raw)
		var invalid *InvalidValue
		if !errors.As(err, &invalid) || invalid.Kind != "option" || invalid.Name != tt.option || invalid.Reason != tt.reason {
			t.Errorf("%s: %+v, quer %s: %s", tt.raw, err, tt.option, tt.reason)
		}
	}
}

func rich(t *testing.T, raw string) message.Message {
	t.Helper()
	rows, err := richmessage.ParseComponents(json.RawMessage(raw), false)
	if err != nil {
		t.Fatal(err)
	}
	return message.Message{Rich: message.Rich{Components: rows}}
}

func TestPressSoOQueExisteNaMensagem(t *testing.T) {
	msg := rich(t, `[{"type":1,"components":[{"type":2,"label":"Ok","custom_id":"ok"},{"type":2,"label":"Não","custom_id":"off","disabled":true},{"type":2,"style":5,"label":"Site","url":"https://ex.com"}]},
		{"type":1,"components":[{"type":3,"custom_id":"cor","min_values":0,"max_values":2,"options":[{"label":"A","value":"a"},{"label":"B","value":"b"},{"label":"C","value":"c"}]}]},
		{"type":1,"components":[{"type":3,"custom_id":"um","options":[{"label":"A","value":"a"}]}]}]`)
	ok := []struct {
		id, values string
		want       ComponentUse
	}{
		{"ok", ``, ComponentUse{"ok", "button", []string{}}},
		{"cor", `[]`, ComponentUse{"cor", "select", []string{}}},
		{"cor", `["c","a"]`, ComponentUse{"cor", "select", []string{"c", "a"}}},
	}
	for _, tt := range ok {
		if got, err := press(msg.Components, tt.id, json.RawMessage(tt.values)); err != nil || !reflect.DeepEqual(*got, tt.want) {
			t.Errorf("press(%s, %s) = %+v, %v", tt.id, tt.values, got, err)
		}
	}
	for id, want := range map[string]error{"inventado": ErrComponentNotFound, "": ErrComponentNotFound, "off": ErrComponentDisabled} {
		if _, err := press(msg.Components, id, nil); !errors.Is(err, want) {
			t.Errorf("press(%q) = %v, quer %v", id, err, want)
		}
	}
	for _, raw := range []string{`["a","b","c"]`, `["z"]`, `["a","a"]`, `"a"`, `[1]`} {
		var invalid *InvalidValue
		if _, err := press(msg.Components, "cor", json.RawMessage(raw)); !errors.As(err, &invalid) || invalid.Reason != "Escolha de 0 a 2 itens da lista." {
			t.Errorf("valores %s passaram: %v", raw, err)
		}
	}
	if _, err := press(msg.Components, "um", nil); err == nil || err.Error() != "Escolha um item da lista." {
		t.Errorf("lista de um sem escolha: %v", err)
	}
}

func TestModal(t *testing.T) {
	data := Data{CustomID: "form", Title: "Conte mais", Fields: json.RawMessage(`[
		{"id":"nome","label":"Nome","required":true,"max_length":5},
		{"id":"texto","label":"Texto","style":"long","placeholder":"Escreva"}]`)}
	m, err := parseModal(data)
	if err != nil || len(m.Fields) != 2 || m.Fields[0].Style != "short" || m.Fields[1].MaxLength != botcommand.MaxText {
		t.Fatalf("parseModal = %+v, %v", m, err)
	}
	got, err := m.read(json.RawMessage(`{"nome":" Ana "}`))
	if err != nil || !reflect.DeepEqual(got, map[string]string{"nome": "Ana", "texto": ""}) {
		t.Errorf("read = %v, %v", got, err)
	}
	for raw, want := range map[string]string{
		`{}`: "Preencha este campo.", `{"nome":"Anabela"}`: "Escreva no máximo 5 letras.", `{"nome":"Ana","x":"y"}`: "Este campo não existe mais.",
	} {
		var invalid *InvalidValue
		if _, err := m.read(json.RawMessage(raw)); !errors.As(err, &invalid) || invalid.Kind != "field" || invalid.Reason != want {
			t.Errorf("%s: %v", raw, err)
		}
	}
	if _, err := m.read(json.RawMessage(`["x"]`)); !errors.Is(err, ErrInvalidUse) {
		t.Errorf("valores que não são objeto: %v", err)
	}
	bad := map[string]Data{
		"data.custom_id: é obrigatório":                    {Title: "t", Fields: json.RawMessage(`[{"id":"a","label":"b"}]`)},
		"data.title: tem 46 letras":                        {CustomID: "a", Title: strings.Repeat("t", 46), Fields: json.RawMessage(`[{"id":"a","label":"b"}]`)},
		"data.fields: precisa ter de 1 a 5 campos":         {CustomID: "a", Title: "t"},
		"data.fields[0].style: precisa ser short ou long":  {CustomID: "a", Title: "t", Fields: json.RawMessage(`[{"id":"a","label":"b","style":"x"}]`)},
		"data.fields[1].id: está repetido":                 {CustomID: "a", Title: "t", Fields: json.RawMessage(`[{"id":"a","label":"b"},{"id":"a","label":"b"}]`)},
		"data.fields[0].label: é obrigatório":              {CustomID: "a", Title: "t", Fields: json.RawMessage(`[{"id":"a"}]`)},
		"data.fields[0]: precisa ser um objeto, veio null": {CustomID: "a", Title: "t", Fields: json.RawMessage(`[null]`)},
		"data.fields[0].max_length: precisa ser um número": {CustomID: "a", Title: "t", Fields: json.RawMessage(`[{"id":"a","label":"b","max_length":"x"}]`)},
	}
	for want, data := range bad {
		if _, err := parseModal(data); err == nil || !strings.HasPrefix(err.Error(), want) {
			t.Errorf("parseModal = %v, quer %s", err, want)
		}
	}
}

func TestContent(t *testing.T) {
	text := "oi"
	c, err := Data{Content: &text, Embeds: json.RawMessage(`[]`), Components: json.RawMessage(`null`)}.content()
	if err != nil || *c.text != "oi" || c.embeds == nil || c.components != nil || c.mentions != nil {
		t.Errorf("content = %+v, %v", c, err)
	}
	_, err = Data{Embeds: json.RawMessage(`[{"title":3},{"color":"x"}]`), Components: json.RawMessage(`[{"type":9}]`)}.content()
	if err == nil || !strings.Contains(err.Error(), "embeds[1].color") || !strings.Contains(err.Error(), "components[0].type") {
		t.Errorf("os erros de todos os campos vêm juntos: %v", err)
	}
}
