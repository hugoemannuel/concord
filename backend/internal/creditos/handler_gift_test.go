package creditos

import (
	"net/http"
	"testing"
)

// A recarga de presente: gift_to vai para o serviço e volta na resposta;
// as recusas viram os códigos novos.
func TestRotaDeRecargaDePresente(t *testing.T) {
	src := &fakeSource{topUp: TopUp{ID: "r1", Provider: ProviderStripe, AmountCents: 1000, Status: StatusPending, BeneficiaryID: "u2", Gift: true}}
	w := do(newRouter(src, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000,"gift_to":"u2"}`, nil)
	if w.Code != 201 || src.gotInput.GiftTo != "u2" || decode(t, w)["gift_to"] != "u2" {
		t.Fatalf("criar presente: %d %s %+v", w.Code, w.Body.String(), src.gotInput)
	}
	for err, code := range map[error]string{ErrNotFriend: "not_friend", ErrSameUser: "same_user", ErrRecipientNotEligible: "recipient_not_eligible"} {
		w := do(newRouter(&fakeSource{err: err}, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000,"gift_to":"u2"}`, nil)
		if decode(t, w)["code"] != code {
			t.Errorf("%v: %d %s", err, w.Code, w.Body.String())
		}
	}
}
