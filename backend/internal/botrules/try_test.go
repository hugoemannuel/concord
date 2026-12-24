package botrules

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/richmessage"
)

func (e *env) try(who, rule, serverID, channelID string) ([]TryResult, error) {
	return NewService(nil, e.engine, nil).Test(context.Background(), theBot, who, Try{Rule: []byte(rule), ServerID: serverID, ChannelID: channelID})
}

func TestTestarAgora(t *testing.T) {
	e := newEnv(t)
	rule := ruleJSON(command, reply, say(general, "{opcao.quem} {contador:x}"), `{"type":"toggle_role","role_id":"`+vip+`"}`)
	results, err := e.try("bia", rule, sala, general)
	if err != nil || len(results) != 3 || results[2].Status != TryOK {
		t.Fatalf("= %+v, %v", results, err)
	}
	want(t, e.did(), general+": @bia 1\nrobo: cargo de bia = true\n"+general+": oi")
	if len(e.counters) != 0 || len(e.marks) != 0 {
		t.Errorf("o teste gravou %v %v", e.counters, e.marks)
	}
	results, _ = e.try("bia", ruleJSON(hears, reply, `{"type":"react","emoji":"👍"}`), sala, "")
	if results[0].Status != TrySkipped || results[1].Status != TryFailed || results[1].Detail == "" {
		t.Errorf("= %+v", results)
	}
	results, _ = e.try("bia", ruleJSON(join, say(foreign, "x")), sala, "")
	if len(results) != 1 || results[0].Detail != errElsewhere.text {
		t.Errorf("canal de outro servidor: %+v", results)
	}
	for name, tt := range map[string][3]string{
		"quem não é membro":    {"caio", sala, ""},
		"canal que não vê":     {"bia", sala, secret},
		"servidor que não há":  {"bia", gone, ""},
		"id torto":             {"bia", "x", ""},
		"canal com id torto":   {"bia", sala, "x"},
		"canal de outro lugar": {"bia", sala, foreign},
	} {
		if _, err := e.try(tt[0], ruleJSON(join, greet), tt[1], tt[2]); !errors.Is(err, ErrNotThere) {
			t.Errorf("%s: %v", name, err)
		}
	}
	var invalid *richmessage.Error
	if _, err := e.try("bia", `{}`, sala, ""); !errors.As(err, &invalid) {
		t.Errorf("regra inválida: %v", err)
	}
}

func TestConferir(t *testing.T) {
	r, err := Validate([]byte(`[`+ruleJSON(hears, `{"type":"reply","content":"x","components":[{"type":1,"components":[{"type":2,"label":"a","custom_id":"solto"},{"type":2,"style":5,"label":"b","url":"https://a.com"}]}]}`)+`]`), false)
	if err != nil || !r.Valid || len(r.Warnings) != 2 || r.Warnings[1].Path != "rules[0].actions[0].components" {
		t.Errorf("= %+v, %v", r, err)
	}
	if r, _ := Validate([]byte(good["com botões"]), true); len(r.Warnings) != 1 {
		t.Errorf("= %+v", r)
	}
	if r, _ := Validate([]byte(`[{}]`), true); r.Valid || len(r.Errors) == 0 {
		t.Errorf("= %+v", r)
	}
}
