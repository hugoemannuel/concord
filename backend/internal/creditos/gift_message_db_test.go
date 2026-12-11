package creditos

import (
	"context"
	"testing"
)

// O presente comprado com mensagem: a recarga a guarda e, paga, o crédito
// leva a mensagem para o extrato de quem ganhou.
func TestPresenteCompradoComMensagemDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	payer, to := newDBUser(t, db), newDBUser(t, db)
	cleanupKeys(t, db, to)
	tu := newGiftTopUpWith(t, db, repo, payer, to, "feliz aniversário")
	if tu.GiftMessage != "feliz aniversário" {
		t.Fatalf("recarga lida = %+v", tu)
	}
	if _, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu)); err != nil {
		t.Fatal(err)
	}
	list, _ := repo.Entries(ctx, to, 0, 10)
	if len(list) != 1 || list[0].Kind != KindGift || list[0].Message != "feliz aniversário" {
		t.Fatalf("extrato de quem ganhou = %+v", list)
	}
}
