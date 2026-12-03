package nowpayments

import (
	"crypto/hmac"
	"crypto/sha512"
	"encoding/hex"
	"testing"
)

const ipnSecret = "ipn_segredo"

func sign(secret, canonical string) string {
	m := hmac.New(sha512.New, []byte(secret))
	m.Write([]byte(canonical))
	return hex.EncodeToString(m.Sum(nil))
}

func TestSignatureOK(t *testing.T) {
	body := `{"payment_status":"finished","payment_id":5035468001,"pay_amount":10.74004665,
		"fee":{"depositFee":0.1,"currency":"usdtbsc"},"order_description":"a<b & c","order_id":"r1","list":[{"z":1,"a":2}]}`
	canonical := `{"fee":{"currency":"usdtbsc","depositFee":0.1},"list":[{"a":2,"z":1}],"order_description":"a<b & c","order_id":"r1","pay_amount":10.74004665,"payment_id":5035468001,"payment_status":"finished"}`
	good := sign(ipnSecret, canonical)
	casos := []struct {
		nome, secret, header, body string
		want                       bool
	}{
		{"chaves fora de ordem e aninhadas", ipnSecret, good, body, true},
		{"hex maiúsculo", ipnSecret, upper(good), body, true},
		{"assinatura errada", ipnSecret, sign("outro", canonical), body, false},
		{"corpo alterado", ipnSecret, good, `{"payment_status":"waiting"}`, false},
		{"segredo vazio", "", good, body, false},
		{"cabeçalho vazio", ipnSecret, "", body, false},
		{"corpo inválido", ipnSecret, good, `não é json`, false},
		{"hex torto", ipnSecret, "zz", body, false},
	}
	for _, c := range casos {
		if got := SignatureOK(c.secret, c.header, []byte(c.body)); got != c.want {
			t.Errorf("%s: SignatureOK = %v, quer %v", c.nome, got, c.want)
		}
	}
}

func upper(s string) string {
	b := []byte(s)
	for i, c := range b {
		if c >= 'a' && c <= 'f' {
			b[i] = c - 32
		}
	}
	return string(b)
}

func TestParseIPN(t *testing.T) {
	casos := map[string]string{
		`{"payment_id":5035468001,"payment_status":"finished"}`:   "5035468001",
		`{"payment_id":"5035468001","payment_status":"finished"}`: "5035468001",
	}
	for body, want := range casos {
		if id, err := ParseIPN([]byte(body)); err != nil || id != want {
			t.Errorf("ParseIPN(%s) = %q, %v", body, id, err)
		}
	}
	if _, err := ParseIPN([]byte(`{"payment_status":"finished"}`)); err == nil {
		t.Error("sem payment_id devia dar erro")
	}
	if _, err := ParseIPN([]byte(`nada`)); err == nil {
		t.Error("corpo inválido devia dar erro")
	}
}
