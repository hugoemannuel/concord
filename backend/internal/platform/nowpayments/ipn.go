package nowpayments

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"errors"
)

// SignatureOK confere o cabeçalho x-nowpayments-sig: HMAC-SHA512, em
// hexadecimal, do corpo JSON reserializado com as chaves em ordem alfabética
// em todos os níveis (compacto, números como vieram), com o segredo do IPN.
func SignatureOK(secret, header string, body []byte) bool {
	if secret == "" || header == "" {
		return false
	}
	got, err := hex.DecodeString(header)
	if err != nil {
		return false
	}
	canonical, err := sortedJSON(body)
	if err != nil {
		return false
	}
	m := hmac.New(sha512.New, []byte(secret))
	m.Write(canonical)
	return hmac.Equal(got, m.Sum(nil))
}

// sortedJSON: o encoding/json já escreve mapas com as chaves em ordem; sem
// escapar <, > e & (como o JSON.stringify de quem assina).
func sortedJSON(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.UseNumber()
	var v any
	if err := dec.Decode(&v); err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		return nil, err
	}
	return bytes.TrimSuffix(buf.Bytes(), []byte("\n")), nil
}

// ParseIPN: o id do pagamento do aviso (número ou texto). O status nunca sai
// daqui: vem da consulta na API.
func ParseIPN(body []byte) (string, error) {
	var in struct {
		PaymentID json.Number `json:"payment_id"`
	}
	if err := json.Unmarshal(body, &in); err != nil {
		return "", err
	}
	if in.PaymentID == "" {
		return "", errors.New("nowpayments: aviso sem payment_id")
	}
	return in.PaymentID.String(), nil
}
