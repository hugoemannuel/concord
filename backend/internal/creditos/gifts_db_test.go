package creditos

import (
	"context"
	"errors"
	"testing"
)

// Presentes recebidos ainda não vistos (o aviso de quem ganhou), num
// Postgres de verdade: a transferência antiga (de antes dos pontos) e o
// presente comprado entram, cada um uma vez; ver é por pessoa e repetível; o estorno depois não entra.
func TestPresentesNaoVistosDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)

	t.Run("a transferência antiga entra para quem recebeu, com quem enviou e a mensagem", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		if _, err := db.Exec(ctx, `UPDATE users SET avatar_url = '/uploads/a.png' WHERE id = $1`, a); err != nil {
			t.Fatal(err)
		}
		got := legacyTransfer(t, db, repo, a, b, 300, "valeu", "presente-01")
		if got.ID == 0 || got.Kind != KindTransferIn || got.AmountCents != 300 || got.Message != "valeu" ||
			got.Peer == nil || got.Peer.ID != a || got.Peer.AvatarURL != "/uploads/a.png" {
			t.Fatalf("lançamento de quem recebeu = %+v (%+v)", got, got.Peer)
		}
		list, err := repo.UnseenGifts(ctx, b, 50)
		if err != nil || len(list) != 1 || list[0].ID != got.ID || list[0].Peer == nil || list[0].Peer.AvatarURL != "/uploads/a.png" {
			t.Fatalf("não vistos de quem recebeu = %+v, %v", list, err)
		}
		if mine, _ := repo.UnseenGifts(ctx, a, 50); len(mine) != 0 {
			t.Fatalf("quem enviou não ganha aviso: %+v", mine)
		}
		// Sem marcar, a lista não muda (cada presente aparece até ser visto).
		if again, _ := repo.UnseenGifts(ctx, b, 50); len(again) != 1 {
			t.Fatalf("de novo = %+v", again)
		}
	})

	t.Run("ver é por pessoa e repetível", func(t *testing.T) {
		a, b, c := funded(t, db, repo), funded(t, db, repo), funded(t, db, repo)
		first := legacyTransfer(t, db, repo, a, b, 100, "", "presente-02")
		second := legacyTransfer(t, db, repo, c, b, 200, "", "presente-03")
		if list, _ := repo.UnseenGifts(ctx, b, 50); len(list) != 2 || list[0].ID != second.ID || list[1].ID != first.ID {
			t.Fatalf("dois presentes, o mais novo primeiro: %+v", list)
		}
		// Outra pessoa não marca os presentes de b.
		if err := repo.MarkGiftsSeen(ctx, c, []int64{first.ID, second.ID}); err != nil {
			t.Fatal(err)
		}
		if list, _ := repo.UnseenGifts(ctx, b, 50); len(list) != 2 {
			t.Fatalf("c marcou os de b: %+v", list)
		}
		for range 2 {
			if err := repo.MarkGiftsSeen(ctx, b, []int64{first.ID, second.ID}); err != nil {
				t.Fatal(err)
			}
		}
		if list, _ := repo.UnseenGifts(ctx, b, 50); len(list) != 0 {
			t.Fatalf("depois de ver = %+v", list)
		}
		if err := repo.MarkGiftsSeen(ctx, b, nil); err != nil {
			t.Fatalf("lista vazia: %v", err)
		}
	})

	t.Run("presente comprado entra; o estorno depois não", func(t *testing.T) {
		payer, to := newDBUser(t, db), newDBUser(t, db)
		cleanupKeys(t, db, to)
		tu := newGiftTopUpWith(t, db, repo, payer, to, "parabéns")
		res, err := repo.Commit(ctx, tu.ID, StatusPending, paidChange(tu))
		if err != nil || len(res.Inserted) != 1 {
			t.Fatalf("commit = %+v, %v", res, err)
		}
		list, _ := repo.UnseenGifts(ctx, to, 50)
		if len(list) != 1 || list[0].Kind != KindGift || list[0].Message != "parabéns" || list[0].Peer == nil || list[0].Peer.ID != payer {
			t.Fatalf("não vistos = %+v", list)
		}
		if err := repo.MarkGiftsSeen(ctx, to, []int64{list[0].ID}); err != nil {
			t.Fatal(err)
		}
		refundAll(t, repo, tu)
		if after, _ := repo.UnseenGifts(ctx, to, 50); len(after) != 0 {
			t.Fatalf("o estorno virou aviso: %+v", after)
		}
	})

	t.Run("um lançamento pelo id, só da própria pessoa", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		res := legacyTransfer(t, db, repo, a, b, 100, "", "presente-04")
		got, err := repo.EntryByID(ctx, b, res.ID)
		if err != nil || got.ID != res.ID || got.Peer == nil || got.Peer.ID != a {
			t.Fatalf("lançamento = %+v, %v", got, err)
		}
		if _, err := repo.EntryByID(ctx, a, res.ID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("de outra pessoa: %v", err)
		}
	})
}
