package abacatepay

import "testing"

func TestSecretOK(t *testing.T) {
	if !SecretOK("segredo-com-mais-de-32-caracteres!!", "segredo-com-mais-de-32-caracteres!!") {
		t.Fatal("segredo certo recusado")
	}
	for _, got := range []string{"", "outro", "segredo-com-mais-de-32-caracteres!"} {
		if SecretOK("segredo-com-mais-de-32-caracteres!!", got) {
			t.Errorf("aceitou %q", got)
		}
	}
	if SecretOK("", "") {
		t.Fatal("sem segredo configurado não pode aceitar")
	}
}

func TestParseEvent(t *testing.T) {
	body := []byte(`{"id":"log_1","event":"transparent.completed","apiVersion":2,"devMode":true,"data":{"transparent":{"id":"pix_char_1","amount":2500,"status":"PAID"}}}`)
	ev, id, err := ParseEvent(body)
	if err != nil || ev != "transparent.completed" || id != "pix_char_1" {
		t.Fatalf("ev = %q, id = %q, err = %v", ev, id, err)
	}
	if _, _, err := ParseEvent([]byte(`{`)); err == nil {
		t.Fatal("JSON quebrado passou")
	}
}
