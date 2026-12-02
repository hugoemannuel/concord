package mercadopago

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"strings"
)

// VerifySignature confere o cabeçalho x-signature ("ts=...,v1=...") de um
// webhook: HMAC-SHA256, com a assinatura secreta da aplicação, do manifesto
// "id:<data.id em minúsculas>;request-id:<x-request-id>;ts:<ts>;" (a parte
// sem valor sai do manifesto, como na doc do MP).
func VerifySignature(secret, xSignature, xRequestID, dataID string) bool {
	if secret == "" {
		return false
	}
	ts, v1 := signatureParts(xSignature)
	if ts == "" || v1 == "" {
		return false
	}
	var manifest strings.Builder
	if dataID != "" {
		manifest.WriteString("id:" + strings.ToLower(dataID) + ";")
	}
	if xRequestID != "" {
		manifest.WriteString("request-id:" + xRequestID + ";")
	}
	manifest.WriteString("ts:" + ts + ";")
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(manifest.String()))
	want := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(want), []byte(strings.ToLower(v1)))
}

func signatureParts(header string) (ts, v1 string) {
	for _, part := range strings.Split(header, ",") {
		key, value, ok := strings.Cut(strings.TrimSpace(part), "=")
		if !ok {
			continue
		}
		switch key {
		case "ts":
			ts = value
		case "v1":
			v1 = value
		}
	}
	return ts, v1
}
