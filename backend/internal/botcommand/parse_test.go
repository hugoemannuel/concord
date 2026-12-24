package botcommand

import (
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/richmessage"
)

func TestParseAceitaAListaEOObjeto(t *testing.T) {
	const list = `[{"name":"dado","description":"Rola um dado","options":[
		{"name":"lados","description":"Quantos lados","type":"integer","required":true,"min":2,"max":100},
		{"name":"cor","description":"A cor","type":3,"choices":[{"name":"Azul","value":"azul"},{"name":"Verde","value":"verde"}]},
		{"name":"peso","description":"Peso","type":"number","choices":[{"name":"Meio","value":0.5}]},
		{"name":"quem","description":"Quem","type":6},{"name":"nota","description":"Nota","type":"string","min_length":1,"max_length":20}]},
		{"name":"configuração_2","description":"Só o nome","options":null}]`
	for _, raw := range []string{list, `{"commands":` + list + `}`} {
		commands, err := Parse(json.RawMessage(raw))
		if err != nil || len(commands) != 2 {
			t.Fatalf("Parse = %+v, %v", commands, err)
		}
		dado := commands[0]
		if len(dado.Options) != 5 || dado.Options[0].Type != Integer || !dado.Options[0].Required || *dado.Options[0].Max != 100 {
			t.Errorf("dado = %+v", dado)
		}
		if dado.Options[1].Type != String || dado.Options[1].Choices[1].Value != "verde" || dado.Options[2].Choices[0].Value != 0.5 {
			t.Errorf("escolhas = %+v", dado.Options)
		}
		if dado.Options[3].Type != User || *dado.Options[4].Min != 1 || *dado.Options[4].Max != 20 {
			t.Errorf("tipos do Discord = %+v", dado.Options[3:])
		}
		if commands[1].Options == nil {
			t.Error("options vazio precisa sair como lista")
		}
	}
	if commands, err := Parse(json.RawMessage(`[]`)); err != nil || len(commands) != 0 {
		t.Errorf("lista vazia tira todos: %v %v", commands, err)
	}
}

func TestParseDizOCaminhoDeCadaErro(t *testing.T) {
	option := func(s string) string {
		return `[{"name":"a","description":"b","options":[` + s + `]}]`
	}
	tests := []struct{ name, raw, want string }{
		{"não é lista", `3`, "commands: precisa ser uma lista"},
		{"sem lista", `{}`, "commands: mande a lista de comandos"},
		{"nada", ``, "commands: mande a lista de comandos"},
		{"maiúscula", `[{"name":"Ola","description":"b"}]`, "commands[0].name: precisa ter de 1 a 32 letras minúsculas, números, - ou _, sem espaço"},
		{"com barra", `[{"name":"/ola","description":"b"}]`, "commands[0].name: precisa ter"},
		{"sem descrição", `[{"name":"ola"}]`, "commands[0].description: é obrigatório"},
		{"repetido", `[{"name":"ola","description":"b"},{"name":"ola","description":"b"}]`, "commands[1].name: está repetido"},
		{"tipo inventado", option(`{"name":"x","description":"y","type":"data"}`), "commands[0].options[0].type: precisa ser string, integer, number, boolean, user, channel ou role"},
		{"subcomando", option(`{"name":"x","description":"y","type":1}`), "commands[0].options[0].type: precisa ser"},
		{"opção repetida", option(`{"name":"x","description":"y","type":3},{"name":"x","description":"y","type":3}`), "commands[0].options[1].name: está repetido"},
		{"escolha em pessoa", option(`{"name":"x","description":"y","type":"user","choices":[{"name":"a","value":"b"}]}`), "commands[0].options[0].choices: só vale em string, integer e number"},
		{"escolha de outro tipo", option(`{"name":"x","description":"y","type":"integer","choices":[{"name":"a","value":"b"}]}`), "commands[0].options[0].choices[0].value: precisa ser um número"},
		{"escolha quebrada", option(`{"name":"x","description":"y","type":"integer","choices":[{"name":"a","value":1.5}]}`), "commands[0].options[0].choices[0].value: precisa ser um número inteiro"},
		{"escolha repetida", option(`{"name":"x","description":"y","type":"string","choices":[{"name":"a","value":"b"},{"name":"c","value":"b"}]}`), "commands[0].options[0].choices[1].value: está repetido"},
		{"min acima do max", option(`{"name":"x","description":"y","type":"number","min":3,"max":2}`), "commands[0].options[0].min: não pode passar de max (2)"},
		{"min em sim ou não", option(`{"name":"x","description":"y","type":"boolean","min":3}`), "commands[0].options[0].min: só vale em string, integer e number"},
		{"tamanho negativo", option(`{"name":"x","description":"y","type":"string","min":-1}`), "commands[0].options[0].min: precisa ser um número"},
		{"item nulo", `[null]`, "commands[0]: precisa ser um objeto, veio null"},
		{"opção nula", option(`null`), "commands[0].options[0]: precisa ser um objeto, veio null"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := Parse(json.RawMessage(tt.raw))
			var invalid *richmessage.Error
			if !errors.As(err, &invalid) || !strings.HasPrefix(err.Error(), tt.want) {
				t.Errorf("erro = %v, quer %q", err, tt.want)
			}
		})
	}
}

func TestParseTetos(t *testing.T) {
	many := func(n int, item string) string {
		items := make([]string, n)
		for i := range items {
			items[i] = fmt.Sprintf(item, i)
		}
		return "[" + strings.Join(items, ",") + "]"
	}
	if _, err := Parse(json.RawMessage(many(MaxCommands, `{"name":"c%d","description":"d"}`))); err != nil {
		t.Errorf("50 comandos: %v", err)
	}
	if _, err := Parse(json.RawMessage(many(MaxCommands+1, `{"name":"c%d","description":"d"}`))); err == nil {
		t.Error("51 comandos passaram")
	}
	choices := many(MaxChoices, `{"name":"`+strings.Repeat("n", 90)+`%d","value":"`+strings.Repeat("v", 90)+`%[1]d"}`)
	options := many(20, `{"name":"o%d","description":"d","type":"string","choices":`+choices+`}`)
	_, err := Parse(json.RawMessage(`[{"name":"a","description":"b","options":` + options + `}]`))
	if err == nil || !strings.Contains(err.Error(), "a lista inteira tem") {
		t.Errorf("lista gigante: %v", err)
	}
}

func TestMergeAsRegrasGanham(t *testing.T) {
	got := merge([]Command{{Name: "ola", Description: "regra"}}, []Command{{Name: "ola", Description: "api"}, {Name: "dado"}})
	if len(got) != 2 || got[0].Description != "regra" || got[1].Name != "dado" {
		t.Errorf("merge = %+v", got)
	}
}
