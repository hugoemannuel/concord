package abacatepay

import (
	"crypto/subtle"
	"encoding/json"
)

// SecretOK confere o segredo do webhook (cabeçalho X-Webhook-Secret ou
// ?webhookSecret=) em tempo constante. Sem segredo configurado, recusa.
func SecretOK(secret, got string) bool {
	if secret == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(secret), []byte(got)) == 1
}

// ParseEvent tira do aviso o tipo (transparent.completed...) e o id do Pix.
// O status nunca vem daqui: quem recebe consulta a API.
func ParseEvent(body []byte) (event, chargeID string, err error) {
	var in struct {
		Event string `json:"event"`
		Data  struct {
			Transparent struct {
				ID string `json:"id"`
			} `json:"transparent"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &in); err != nil {
		return "", "", err
	}
	return in.Event, in.Data.Transparent.ID, nil
}
