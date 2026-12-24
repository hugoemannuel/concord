package richmessage

import (
	"encoding/json"
	"testing"
)

func TestNodeLeComOCaminhoEJuntaOsErros(t *testing.T) {
	n, problems := Read(json.RawMessage(`[{"name":"ola","min":1.5,"on":true},{"min":"x"},3]`), "commands")
	items := n.Items(5)
	if len(items) != 3 || !items[0].Object() || items[0].Get("name").Required(32) != "ola" {
		t.Fatalf("itens = %+v", items)
	}
	if v := items[0].Get("min").Number(0, 2); v == nil || *v != 1.5 || !items[0].Get("on").Boolean() {
		t.Errorf("min = %v", v)
	}
	if items[1].Get("name").Text(3) != "" || !items[1].Get("name").Missing() {
		t.Error("campo ausente não é erro")
	}
	items[1].Get("min").Number(0, 2)
	items[2].Object()
	items[1].Get("tipo").Fail("não existe")
	err := problems()
	if err == nil || err.Error() != "commands[1].min: precisa ser um número, veio um texto; commands[2]: precisa ser um objeto, veio um número; commands[1].tipo: não existe" {
		t.Errorf("erros = %v", err)
	}
}

func TestNodeNumeroForaDoLimite(t *testing.T) {
	n, problems := Read(json.RawMessage(`3.5`), "x")
	if n.Number(0, 3) != nil || problems().Error() != "x: precisa ser um número de 0 a 3" {
		t.Errorf("erro = %v", problems())
	}
	if n, problems := Read(json.RawMessage(`7`), "x"); *n.Integer(0, 9) != 7 || n.Value() != json.Number("7") || problems() != nil {
		t.Error("inteiro válido recusado")
	}
}
