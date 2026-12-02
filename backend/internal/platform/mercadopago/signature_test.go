package mercadopago

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"testing"
)

func sign(secret, manifest string) string {
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(manifest))
	return hex.EncodeToString(m.Sum(nil))
}

func TestVerifySignature(t *testing.T) {
	secret := "segredo"
	v1 := sign(secret, "id:ord01abc;request-id:req-1;ts:1742505638683;")
	header := "ts=1742505638683,v1=" + v1

	if !VerifySignature(secret, header, "req-1", "ORD01ABC") {
		t.Fatal("assinatura válida recusada (data.id deve ir em minúsculas)")
	}
	cases := map[string][4]string{
		"v1 trocado":     {secret, "ts=1742505638683,v1=" + sign(secret, "outro"), "req-1", "ORD01ABC"},
		"sem ts":         {secret, "v1=" + v1, "req-1", "ORD01ABC"},
		"segredo errado": {"outro", header, "req-1", "ORD01ABC"},
		"outro id":       {secret, header, "req-1", "ORD02"},
		"vazio":          {secret, "", "req-1", "ORD01ABC"},
		"sem segredo":    {"", header, "req-1", "ORD01ABC"},
	}
	for name, c := range cases {
		if VerifySignature(c[0], c[1], c[2], c[3]) {
			t.Errorf("%s: aceitou", name)
		}
	}
}

func TestVerifySignatureSemRequestID(t *testing.T) {
	secret := "segredo"
	header := "ts=1,v1=" + sign(secret, "id:ord1;ts:1;")
	if !VerifySignature(secret, header, "", "ORD1") {
		t.Fatal("sem x-request-id a parte some do manifesto")
	}
}
