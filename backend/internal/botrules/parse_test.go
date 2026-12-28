package botrules

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/richmessage"
)

const (
	aChannel = "3f2c8a50-6f0e-4a57-9d0b-6a1f0d5e7c11"
	aRole    = "77777777-6f0e-4a57-9d0b-6a1f0d5e7c11"
)

// rule monta uma regra com este gatilho e estas ações.
func ruleJSON(trigger string, actions ...string) string {
	return fmt.Sprintf(`{"trigger":%s,"actions":[%s]}`, trigger, strings.Join(actions, ","))
}

const (
	join    = `{"type":"member_join"}`
	command = `{"type":"command","name":"ola","description":"Diz oi","options":[{"name":"quem","description":"Quem","type":"user"}]}`
	hears   = `{"type":"message","match":"contains","text":"oi"}`
	button  = `{"type":"button","custom_id":"quero"}`
	greet   = `{"type":"send_message","channel_id":"` + aChannel + `","content":"Oi, {usuario}!"}`
	reply   = `{"type":"reply","content":"oi"}`
)

func cooldown(n string) string {
	return `{"trigger":` + join + `,"conditions":{"cooldown_seconds":` + n + `},"actions":[` + greet + `]}`
}

// Listas que valem nos dois.
var good = map[string]string{
	"vazia":       `[]`,
	"boas-vindas": `[` + ruleJSON(join, greet) + `]`,
	"completa": `[{"id":"` + aRole + `","name":"Oi","enabled":false,"trigger":` + command + `,"conditions":{"channel_ids":["` + aChannel + `"],"role_ids":[],"cooldown_seconds":30},
		"actions":[{"type":"reply","content":"Oi, {opcao.quem}","ephemeral":true},{"type":"toggle_role","role_id":"` + aRole + `"}],"status":null}]`,
	"comando sem opções":    `[` + ruleJSON(`{"type":"command","name":"regras","description":"Mostra as regras"}`, reply) + `]`,
	"responde e apaga":      `[` + ruleJSON(hears, reply, `{"type":"delete_message"}`, `{"type":"react","emoji":"👍"}`) + `]`,
	"menção com {mensagem}": `[` + ruleJSON(`{"type":"mention"}`, `{"type":"random_reply","options":["{mensagem}?","{aleatorio:sim|não}"]}`) + `]`,
	"saída":                 `[` + ruleJSON(`{"type":"member_leave"}`, greet) + `]`,
	"reação":                `[` + ruleJSON(`{"type":"reaction","emoji":"✅","message_id":"`+aChannel+`"}`, `{"type":"add_role","role_id":"`+aRole+`"}`) + `]`,
	"emoji do servidor":     `[` + ruleJSON(`{"type":"reaction","emoji":"<:`+aRole+`>"}`, `{"type":"remove_role","role_id":"`+aRole+`"}`) + `]`,
	"botão":                 `[` + ruleJSON(button, `{"type":"dm","content":"oi"}`) + `]`,
	"a cada 5 minutos":      `[` + ruleJSON(`{"type":"schedule","every_minutes":5}`, `{"type":"send_message","channel_id":"`+aChannel+`","content":"{contador:dias}"}`) + `]`,
	"quinta às 18h":         `[` + ruleJSON(`{"type":"schedule","daily_at":"18:00","weekdays":[4]}`, `{"type":"send_message","channel_id":"`+aChannel+`","content":"futebol"}`) + `]`,
	"só embed":              `[` + ruleJSON(join, `{"type":"dm","embeds":[{"title":"Oi, {usuario.nome}","color":"#ff0000","fields":[{"name":"a","value":"{servidor}"}]}]}`) + `]`,
	"com botões":            `[` + ruleJSON(join, `{"type":"send_message","channel_id":"`+aChannel+`","content":"x","components":[{"type":1,"components":[{"type":2,"style":3,"label":"Quero","custom_id":"quero"},{"type":2,"style":5,"label":"Site","url":"https://ex.com"}]}]}`) + `]`,
	"ticket":                `[` + ruleJSON(button, `{"type":"open_ticket","content":"Oi, {usuario}!","components":[{"type":1,"components":[{"type":2,"style":4,"label":"Fechar","custom_id":"fechar"}]}]}`) + `,` + ruleJSON(`{"type":"button","custom_id":"fechar"}`, `{"type":"close_ticket"}`) + `]`,
	"ticket com equipe":     `[` + ruleJSON(command, `{"type":"open_ticket","role_ids":["`+aRole+`"],"embeds":[{"title":"Oi"}]}`) + `]`,
	"só quem gerencia":      `[{"trigger":` + command + `,"conditions":{"managers_only":true},"actions":[` + reply + `]}]`,
	"espera no máximo":      `[` + cooldown("86400") + `]`,
	"opção com escolhas":    `[` + ruleJSON(`{"type":"command","name":"cor","description":"x","options":[{"name":"qual","description":"x","type":"string","required":true,"choices":[{"name":"Azul","value":"azul"}]}]}`, reply) + `]`,
}

// Listas que os dois recusam, e o caminho do primeiro erro.
var bad = map[string]struct{ list, path string }{
	"não é lista":                 {`"oi"`, "rules"},
	"regra não é objeto":          {`["oi"]`, "rules[0]"},
	"sem gatilho":                 {`[{"actions":[` + greet + `]}]`, "rules[0].trigger"},
	"gatilho desconhecido":        {`[` + ruleJSON(`{"type":"boost"}`, greet) + `]`, "rules[0].trigger.type"},
	"sem ação":                    {`[` + ruleJSON(join) + `]`, "rules[0].actions"},
	"sem o campo das ações":       {`[{"trigger":` + join + `}]`, "rules[0].actions"},
	"ações demais":                {`[` + ruleJSON(join, greet, greet, greet, greet, greet, greet) + `]`, "rules[0].actions"},
	"ação desconhecida":           {`[` + ruleJSON(join, `{"type":"ban"}`) + `]`, "rules[0].actions[0].type"},
	"campo que não existe":        {`[` + ruleJSON(join, `{"type":"dm","message":"oi","content":"a"}`) + `]`, "rules[0].actions[0].message"},
	"campo de outro gatilho":      {`[` + ruleJSON(`{"type":"member_join","text":"x"}`, greet) + `]`, "rules[0].trigger.text"},
	"campo solto na regra":        {`[{"cooldown":5,"trigger":` + join + `,"actions":[` + greet + `]}]`, "rules[0].cooldown"},
	"campo solto na condição":     {`[{"trigger":` + join + `,"conditions":{"channels":[]},"actions":[` + greet + `]}]`, "rules[0].conditions.channels"},
	"canal pelo nome":             {`[` + ruleJSON(join, `{"type":"send_message","channel_id":"geral","content":"oi"}`) + `]`, "rules[0].actions[0].channel_id"},
	"sem canal":                   {`[` + ruleJSON(join, `{"type":"send_message","content":"oi"}`) + `]`, "rules[0].actions[0].channel_id"},
	"sem cargo":                   {`[` + ruleJSON(button, `{"type":"add_role"}`) + `]`, "rules[0].actions[0].role_id"},
	"mensagem vazia":              {`[` + ruleJSON(button, `{"type":"reply"}`) + `]`, "rules[0].actions[0].content"},
	"mensagem em branco":          {`[` + ruleJSON(button, `{"type":"reply","content":""}`) + `]`, "rules[0].actions[0].content"},
	"texto longo demais":          {`[` + ruleJSON(button, `{"type":"reply","content":"`+strings.Repeat("a", 4001)+`"}`) + `]`, "rules[0].actions[0].content"},
	"comando com maiúscula":       {`[` + ruleJSON(`{"type":"command","name":"Olá","description":"x"}`, reply) + `]`, "rules[0].trigger.name"},
	"comando sem descrição":       {`[` + ruleJSON(`{"type":"command","name":"ola"}`, reply) + `]`, "rules[0].trigger.description"},
	"opção sem tipo":              {`[` + ruleJSON(`{"type":"command","name":"ola","description":"x","options":[{"name":"a","description":"x"}]}`, reply) + `]`, "rules[0].trigger.options[0].type"},
	"match errado":                {`[` + ruleJSON(`{"type":"message","match":"regex","text":"x"}`, reply) + `]`, "rules[0].trigger.match"},
	"mensagem sem texto":          {`[` + ruleJSON(`{"type":"message","match":"equals"}`, reply) + `]`, "rules[0].trigger.text"},
	"emoji com espaço":            {`[` + ruleJSON(`{"type":"reaction","emoji":"a b"}`, greet) + `]`, "rules[0].trigger.emoji"},
	"botão sem custom_id":         {`[` + ruleJSON(`{"type":"button"}`, reply) + `]`, "rules[0].trigger.custom_id"},
	"de 1 em 1 minuto":            {`[` + ruleJSON(`{"type":"schedule","every_minutes":1}`, greet) + `]`, "rules[0].trigger.every_minutes"},
	"horário sem nada":            {`[` + ruleJSON(`{"type":"schedule"}`, greet) + `]`, "rules[0].trigger"},
	"horário com os dois":         {`[` + ruleJSON(`{"type":"schedule","every_minutes":5,"daily_at":"09:00"}`, greet) + `]`, "rules[0].trigger"},
	"hora que não existe":         {`[` + ruleJSON(`{"type":"schedule","daily_at":"9h"}`, greet) + `]`, "rules[0].trigger.daily_at"},
	"dia que não existe":          {`[` + ruleJSON(`{"type":"schedule","daily_at":"09:00","weekdays":[7]}`, greet) + `]`, "rules[0].trigger.weekdays[0]"},
	"dias sem hora":               {`[` + ruleJSON(`{"type":"schedule","every_minutes":5,"weekdays":[1]}`, greet) + `]`, "rules[0].trigger.weekdays"},
	"espera negativa":             {`[` + cooldown("-1") + `]`, "rules[0].conditions.cooldown_seconds"},
	"espera de dois dias":         {`[` + cooldown("172800") + `]`, "rules[0].conditions.cooldown_seconds"},
	"sorteio sem opções":          {`[` + ruleJSON(button, `{"type":"random_reply","options":[]}`) + `]`, "rules[0].actions[0].options"},
	"enabled em texto":            {`[{"enabled":"sim","trigger":` + join + `,"actions":[` + greet + `]}]`, "rules[0].enabled"},
	"lista de escolha":            {`[` + ruleJSON(button, `{"type":"reply","content":"x","components":[{"type":1,"components":[{"type":3,"custom_id":"a","options":[{"label":"a","value":"a"}]}]}]}`) + `]`, "rules[0].actions[0].components"},
	"botão sem custom_id nem url": {`[` + ruleJSON(button, `{"type":"reply","content":"x","components":[{"type":1,"components":[{"type":2,"label":"a"}]}]}`) + `]`, "rules[0].actions[0].components[0].components[0].custom_id"},
	"ticket sem mensagem":         {`[` + ruleJSON(button, `{"type":"open_ticket"}`) + `]`, "rules[0].actions[0].content"},
	"ticket com cargo torto":      {`[` + ruleJSON(button, `{"type":"open_ticket","content":"x","role_ids":["mod"]}`) + `]`, "rules[0].actions[0].role_ids[0]"},
	"fechar com texto":            {`[` + ruleJSON(button, `{"type":"close_ticket","content":"x"}`) + `]`, "rules[0].actions[0].content"},
	"managers_only em texto":      {`[{"trigger":` + button + `,"conditions":{"managers_only":"sim"},"actions":[` + reply + `]}]`, "rules[0].conditions.managers_only"},
	"título longo no embed":       {`[` + ruleJSON(button, `{"type":"reply","embeds":[{"title":"`+strings.Repeat("a", 257)+`"}]}`) + `]`, "rules[0].actions[0].embeds[0].title"},
}

// O que só o validador vê: depende de outro campo ou de outra regra.
var beyond = map[string]struct{ list, path string }{
	"reply em member_join":        {`[` + ruleJSON(join, reply) + `]`, "rules[0].actions[0].type"},
	"dm em schedule":              {`[` + ruleJSON(`{"type":"schedule","every_minutes":5}`, `{"type":"dm","content":"x"}`) + `]`, "rules[0].actions[0].type"},
	"cargo de quem saiu":          {`[` + ruleJSON(`{"type":"member_leave"}`, `{"type":"add_role","role_id":"`+aRole+`"}`) + `]`, "rules[0].actions[0].type"},
	"apagar sem mensagem":         {`[` + ruleJSON(button, `{"type":"delete_message"}`) + `]`, "rules[0].actions[0].type"},
	"duas respostas":              {`[` + ruleJSON(button, reply, `{"type":"random_reply","options":["a"]}`) + `]`, "rules[0].actions[1].type"},
	"efêmera em message":          {`[` + ruleJSON(hears, `{"type":"reply","content":"x","ephemeral":true}`) + `]`, "rules[0].actions[0].ephemeral"},
	"variável que não existe":     {`[` + ruleJSON(join, `{"type":"dm","content":"{user}"}`) + `]`, "rules[0].actions[0].content"},
	"opção que o comando não tem": {`[` + ruleJSON(command, `{"type":"reply","content":"{opcao.outra}"}`) + `]`, "rules[0].actions[0].content"},
	"{mensagem} sem mensagem":     {`[` + ruleJSON(join, `{"type":"dm","content":"{aleatorio:a|{mensagem}}"}`) + `]`, "rules[0].actions[0].content"},
	"{usuario} no horário":        {`[` + ruleJSON(`{"type":"schedule","every_minutes":5}`, greet) + `]`, "rules[0].actions[0].content"},
	"variável errada no embed":    {`[` + ruleJSON(join, `{"type":"dm","embeds":[{"title":"a","fields":[{"name":"{x}","value":"b"}]}]}`) + `]`, "rules[0].actions[0].embeds[0].fields[0].name"},
	"variável errada no sorteio":  {`[` + ruleJSON(button, `{"type":"random_reply","options":["a","{x}"]}`) + `]`, "rules[0].actions[0].options[1]"},
	"canal em member_join":        {`[{"trigger":` + join + `,"conditions":{"channel_ids":["` + aChannel + `"]},"actions":[` + greet + `]}]`, "rules[0].conditions.channel_ids"},
	"cargo em member_leave":       {`[{"trigger":{"type":"member_leave"},"conditions":{"role_ids":["` + aRole + `"]},"actions":[` + greet + `]}]`, "rules[0].conditions.role_ids"},
	"ticket numa mensagem":        {`[` + ruleJSON(hears, `{"type":"open_ticket","content":"x"}`) + `]`, "rules[0].actions[0].type"},
	"fechar no horário":           {`[` + ruleJSON(`{"type":"schedule","every_minutes":5}`, `{"type":"close_ticket"}`) + `]`, "rules[0].actions[0].type"},
	"variável errada no ticket":   {`[` + ruleJSON(button, `{"type":"open_ticket","content":"{user}"}`) + `]`, "rules[0].actions[0].content"},
	"managers_only na entrada":    {`[{"trigger":` + join + `,"conditions":{"managers_only":true},"actions":[` + greet + `]}]`, "rules[0].conditions.managers_only"},
	"comando repetido":            {`[` + ruleJSON(command, reply) + `,` + ruleJSON(command, reply) + `]`, "rules[1].trigger.name"},
	"botão repetido":              {`[` + ruleJSON(button, reply) + `,` + ruleJSON(button, reply) + `]`, "rules[1].trigger.custom_id"},
	"id repetido":                 {`[{"id":"` + aRole + `","trigger":` + join + `,"actions":[` + greet + `]},{"id":"` + aRole + `","trigger":` + join + `,"actions":[` + greet + `]}]`, "rules[1].id"},
	"horários demais":             {`[` + strings.Repeat(ruleJSON(`{"type":"schedule","every_minutes":5}`, say(aChannel, "a"))+",", MaxSchedules) + ruleJSON(`{"type":"schedule","every_minutes":5}`, say(aChannel, "a")) + `]`, "rules[10].trigger.type"},
	"texto só de espaços":         {`[` + ruleJSON(button, `{"type":"reply","content":"  "}`) + `]`, "rules[0].actions[0].content"},
	"gatilho invisível":           {`[` + ruleJSON(`{"type":"message","match":"contains","text":"\u200b"}`, reply) + `]`, "rules[0].trigger.text"},
}

func pathsOf(t *testing.T, err error) []string {
	t.Helper()
	var invalid *richmessage.Error
	if !errors.As(err, &invalid) {
		t.Fatalf("erro = %v; quero os campos", err)
	}
	var paths []string
	for _, p := range invalid.Problems {
		paths = append(paths, p.Path)
	}
	return paths
}

func TestValidadorEEsquemaConcordam(t *testing.T) {
	c := newChecker(t)
	for name, list := range good {
		if _, err := Parse([]byte(list)); err != nil {
			t.Errorf("%s: o validador recusou: %v", name, err)
		}
		if !c.valid(list) {
			t.Errorf("%s: o esquema recusou", name)
		}
	}
	for name, tt := range bad {
		_, err := Parse([]byte(tt.list))
		if err == nil {
			t.Errorf("%s: o validador aceitou", name)
			continue
		}
		if paths := pathsOf(t, err); !slices.Contains(paths, tt.path) {
			t.Errorf("%s: erros em %v; quero %s", name, paths, tt.path)
		}
		if c.valid(tt.list) {
			t.Errorf("%s: o esquema aceitou", name)
		}
	}
	for name, tt := range beyond {
		_, err := Parse([]byte(tt.list))
		if err == nil {
			t.Errorf("%s: o validador aceitou", name)
		} else if paths := pathsOf(t, err); !slices.Contains(paths, tt.path) {
			t.Errorf("%s: erros em %v; quero %s", name, paths, tt.path)
		}
	}
}

// O que a API devolve entra de novo igual: exportar e importar não muda nada.
func TestIdaEVolta(t *testing.T) {
	c := newChecker(t)
	for name, list := range good {
		first, _ := Parse([]byte(list))
		raw, _ := json.Marshal(map[string]any{"rules": first})
		second, err := Parse(raw)
		if err != nil || !reflect.DeepEqual(first, second) {
			t.Errorf("%s: %v\n%+v\n%+v", name, err, first, second)
		}
		exported, _ := json.Marshal(first)
		if !c.valid(string(exported)) {
			t.Errorf("%s: o esquema recusa o que a API devolve: %s", name, exported)
		}
	}
}

func TestParsePadroes(t *testing.T) {
	rules, err := Parse([]byte(good["boas-vindas"]))
	if err != nil || !rules[0].Enabled || rules[0].Conditions.ChannelIDs == nil {
		t.Errorf("= %+v, %v", rules, err)
	}
	for _, raw := range []string{"", "null", "{}", `{"rules":`, `{"rules":null}`} {
		if _, err := Parse([]byte(raw)); err == nil {
			t.Errorf("%q passou", raw)
		}
	}
	if len(pathsOf(t, func() error {
		_, err := Parse([]byte(`[` + ruleJSON(`{"type":"message"}`, `{"type":"dm"}`, `{"type":"x"}`) + `]`))
		return err
	}())) != 4 {
		t.Error("os erros não vieram todos de uma vez")
	}
}

func TestListaGrandeDemais(t *testing.T) {
	many := make([]string, 40)
	for i := range many {
		many[i] = ruleJSON(join, `{"type":"dm","content":"`+strings.Repeat("a", 3900)+`"}`)
	}
	if _, err := Parse([]byte(`[` + strings.Join(many, ",") + `]`)); err == nil || !strings.Contains(err.Error(), "128 KB") {
		t.Errorf("erro = %v", err)
	}
	if _, err := Parse([]byte(`[` + strings.Repeat(ruleJSON(join, greet)+",", 50) + ruleJSON(join, greet) + `]`)); err == nil {
		t.Error("51 regras passaram")
	}
	choices := make([]string, 25)
	for i := range choices {
		choices[i] = fmt.Sprintf(`{"name":"%s","value":"%d%s"}`, strings.Repeat("a", 100), i+10, strings.Repeat("b", 90))
	}
	for i := range many[:15] {
		many[i] = ruleJSON(fmt.Sprintf(`{"type":"command","name":"c%d","description":"x","options":[{"name":"a","description":"x","type":"string","choices":[%s]}]}`, i, strings.Join(choices, ",")), reply)
	}
	if _, err := Parse([]byte(`[` + strings.Join(many[:15], ",") + `]`)); err == nil || !strings.Contains(err.Error(), "64 KB") {
		t.Errorf("comandos grandes: %v", err)
	}
}

func TestComandosDasRegras(t *testing.T) {
	rules, _ := Parse([]byte(`[` + ruleJSON(command, reply) + `,` + ruleJSON(join, greet) + `,{"enabled":false,"trigger":{"type":"command","name":"x","description":"x"},"actions":[` + reply + `]}]`))
	if got := Commands(rules); len(got) != 1 || got[0].Name != "ola" || len(got[0].Options) != 1 {
		t.Errorf("comandos = %+v", got)
	}
}

func TestParseOne(t *testing.T) {
	if r, err := ParseOne([]byte(ruleJSON(join, greet))); err != nil || r.Trigger.Type != OnMemberJoin {
		t.Errorf("= %+v, %v", r, err)
	}
	for _, raw := range []string{"", `[]`, `{"trigger":{}}`} {
		if _, err := ParseOne([]byte(raw)); err == nil {
			t.Errorf("%q passou", raw)
		}
	}
}

func TestSchemaEhOArquivo(t *testing.T) {
	file, err := os.ReadFile("regras.schema.json")
	if err != nil || string(file) != string(Schema) || !json.Valid(file) {
		t.Error("o esquema servido não é o arquivo")
	}
}
