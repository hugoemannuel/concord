package creditos

import (
	"context"
	"testing"
	"time"
)

// A fatura da cripto fica gravada e a cobrança pode trocar de pagamento.
func TestFaturaECobrancaNovaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	tu := newDBTopUp(t, db, repo, newDBUser(t, db), time.Now().UTC())
	if err := repo.SetCharge(ctx, tu.ID, Charge{Ref: "np1_" + tu.ID, InvoiceRef: "inv_" + tu.ID, ExpiresAt: tu.ExpiresAt}); err != nil {
		t.Fatal(err)
	}
	if got, err := repo.TopUp(ctx, tu.ID); err != nil || got.InvoiceRef != "inv_"+tu.ID {
		t.Fatalf("recarga = %+v, %v", got, err)
	}
	if err := repo.SetProviderRef(ctx, tu.ID, "np2_"+tu.ID); err != nil {
		t.Fatal(err)
	}
	if got, err := repo.TopUpByProviderRef(ctx, ProviderStripe, "np2_"+tu.ID); err != nil || got.ID != tu.ID || got.InvoiceRef != "inv_"+tu.ID {
		t.Fatalf("pela cobrança nova = %+v, %v", got, err)
	}
}
