package creditos

import (
	"context"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
)

// Transfer do fakeSource base: só o erro programado.
func (f *fakeSource) Transfer(_ context.Context, _ string, _ TransferInput) (TransferResult, error) {
	return TransferResult{}, f.err
}

// transferSource: o fakeSource com a transferência programável.
type transferSource struct {
	*fakeSource
	gotFrom string
	gotIn   TransferInput
	res     TransferResult
}

func (s *transferSource) Transfer(_ context.Context, from string, in TransferInput) (TransferResult, error) {
	s.gotFrom, s.gotIn = from, in
	return s.res, s.err
}

func transferRouter(src source) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src, "", ""), func(c *gin.Context) { c.Set("userID", "u1"); c.Next() })
	return r
}

const transferBody = `{"to_user_id":"u2","amount_cents":300,"message":"valeu","key":"chave-0001"}`

func TestRotaDeTransferencia(t *testing.T) {
	peer := &Peer{ID: "u2", Username: "bia", DisplayName: "Bia"}
	src := &transferSource{fakeSource: &fakeSource{}, res: TransferResult{
		Entry:        Entry{ID: 5, Kind: KindTransferOut, AmountCents: -300, Message: "valeu", Peer: peer},
		BalanceCents: 700,
	}}
	w := do(transferRouter(src), http.MethodPost, "/api/creditos/transferencias", transferBody, nil)
	if w.Code != http.StatusOK || src.gotFrom != "u1" || src.gotIn != (TransferInput{ToUserID: "u2", AmountCents: 300, Message: "valeu", Key: "chave-0001"}) {
		t.Fatalf("transferir: %d %s %+v", w.Code, w.Body.String(), src.gotIn)
	}
	body := decode(t, w)
	entry := body["entry"].(map[string]any)
	if body["balance_cents"] != float64(700) || entry["kind"] != "transferencia_enviada" || entry["message"] != "valeu" ||
		entry["peer"].(map[string]any)["display_name"] != "Bia" {
		t.Fatalf("corpo = %v", body)
	}
	if w := do(transferRouter(src), http.MethodPost, "/api/creditos/transferencias", `não é json`, nil); w.Code != 400 || decode(t, w)["code"] != "invalid_request" {
		t.Fatalf("sem JSON: %d %s", w.Code, w.Body.String())
	}
}

func TestErrosDaTransferencia(t *testing.T) {
	casos := []struct {
		err    error
		status int
		code   string
	}{
		{ErrNotFriend, 403, "not_friend"},
		{ErrSameUser, 400, "same_user"},
		{ErrRecipientNotEligible, 409, "recipient_not_eligible"},
		{ErrInsufficient, 409, "insufficient"},
		{ErrKeyReused, 409, "key_reused"},
		{ErrInvalidAmount, 400, "invalid_amount"},
		{ErrInvalidMessage, 400, "invalid_message"},
		{ErrInvalidKey, 400, "invalid_request"},
		{&NotEligibleError{Reason: BlockedEmail}, 403, "not_eligible"},
	}
	for _, c := range casos {
		src := &transferSource{fakeSource: &fakeSource{err: c.err}}
		w := do(transferRouter(src), http.MethodPost, "/api/creditos/transferencias", transferBody, nil)
		body := decode(t, w)
		if w.Code != c.status || body["code"] != c.code {
			t.Errorf("%v: %d %s, quer %d %s", c.err, w.Code, w.Body.String(), c.status, c.code)
		}
	}
}

// Como criar recarga: limite por IP (10 por minuto).
func TestTransferenciaTemLimitePorIP(t *testing.T) {
	r := transferRouter(&transferSource{fakeSource: &fakeSource{}})
	for i := range 10 {
		if w := do(r, http.MethodPost, "/api/creditos/transferencias", transferBody, nil); w.Code != http.StatusOK {
			t.Fatalf("pedido %d: %d", i+1, w.Code)
		}
	}
	if w := do(r, http.MethodPost, "/api/creditos/transferencias", transferBody, nil); w.Code != http.StatusTooManyRequests {
		t.Fatalf("11º pedido: %d", w.Code)
	}
}

func TestTransferenciaExigeLogin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&fakeSource{}, "", ""), func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	if w := do(r, http.MethodPost, "/api/creditos/transferencias", transferBody, nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("sem login: %d", w.Code)
	}
}
