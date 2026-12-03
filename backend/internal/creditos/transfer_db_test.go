package creditos

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// funded: uma pessoa com R$ 10 (uma recarga paga), e a limpeza das
// transferências que ela enviar (mesmo depois de a conta sair).
func funded(t *testing.T, db *pgxpool.Pool, repo *Repository) string {
	t.Helper()
	id := newDBUser(t, db)
	cleanupKeys(t, db, id)
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM creditos_lancamentos WHERE chave LIKE 'transferencia:' || $1::text || ':%'`, id)
	})
	tu := newDBTopUp(t, db, repo, id, time.Now().UTC())
	if _, err := repo.Commit(context.Background(), tu.ID, StatusPending, paidChange(tu)); err != nil {
		t.Fatal(err)
	}
	return id
}

func balanceOf(t *testing.T, repo *Repository, id string) int64 {
	t.Helper()
	b, err := repo.Balance(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestTransferDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)

	t.Run("move o valor, grava os dois lados com a contraparte e a mensagem", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		res, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 300, Message: "valeu", Key: "chave-0001"})
		if err != nil || res.Replayed || res.FromBalance != 700 || res.ToBalance != 1300 {
			t.Fatalf("transfer = %+v, %v", res, err)
		}
		if res.Entry.Kind != KindTransferOut || res.Entry.AmountCents != -300 || res.Entry.Message != "valeu" || res.Entry.ID == 0 {
			t.Fatalf("lançamento = %+v", res.Entry)
		}
		out, _ := repo.Entries(ctx, a, 0, 1)
		in, _ := repo.Entries(ctx, b, 0, 1)
		if len(out) != 1 || out[0].Kind != KindTransferOut || out[0].Peer == nil || out[0].Peer.ID != b || out[0].Peer.Username == "" || out[0].Message != "valeu" {
			t.Fatalf("extrato de quem enviou = %+v", out)
		}
		if len(in) != 1 || in[0].Kind != KindTransferIn || in[0].AmountCents != 300 || in[0].Peer == nil || in[0].Peer.ID != a {
			t.Fatalf("extrato de quem recebeu = %+v", in)
		}
	})

	t.Run("a mesma chave move uma vez; com outros valores é erro", func(t *testing.T) {
		a, b, c := funded(t, db, repo), funded(t, db, repo), funded(t, db, repo)
		req := TransferRequest{From: a, To: b, Cents: 200, Key: "repetida-01"}
		first, err := repo.Transfer(ctx, req)
		if err != nil {
			t.Fatal(err)
		}
		again, err := repo.Transfer(ctx, req)
		if err != nil || !again.Replayed || again.Entry.ID != first.Entry.ID || again.FromBalance != 800 || again.ToBalance != 1200 {
			t.Fatalf("repetida = %+v, %v", again, err)
		}
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 300, Key: "repetida-01"}); !errors.Is(err, ErrKeyReused) {
			t.Fatalf("outro valor: %v", err)
		}
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: c, Cents: 200, Key: "repetida-01"}); !errors.Is(err, ErrKeyReused) {
			t.Fatalf("outra pessoa: %v", err)
		}
		if res, err := repo.Transfer(ctx, TransferRequest{From: b, To: a, Cents: 200, Key: "repetida-01"}); err != nil || res.Replayed {
			t.Fatalf("mesma chave de outro remetente = %+v, %v", res, err)
		}
		if balanceOf(t, repo, a) != 1000 || balanceOf(t, repo, b) != 1000 || balanceOf(t, repo, c) != 1000 {
			t.Fatal("saldos mudaram mais de uma vez")
		}
	})

	t.Run("a mesma chave ao mesmo tempo move uma vez", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		var wg sync.WaitGroup
		for range 10 {
			wg.Go(func() {
				if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: "simultanea"}); err != nil {
					t.Error(err)
				}
			})
		}
		wg.Wait()
		if balanceOf(t, repo, a) != 900 || balanceOf(t, repo, b) != 1100 {
			t.Fatalf("saldos = %d, %d", balanceOf(t, repo, a), balanceOf(t, repo, b))
		}
	})

	t.Run("vinte transferências que passam do saldo nunca o deixam negativo", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok, insufficient := 0, 0
		for i := range 20 {
			wg.Go(func() {
				_, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: fmt.Sprintf("vinte-%02d", i)})
				mu.Lock()
				defer mu.Unlock()
				switch {
				case err == nil:
					ok++
				case errors.Is(err, ErrInsufficient):
					insufficient++
				default:
					t.Error(err)
				}
			})
		}
		wg.Wait()
		if ok != 10 || insufficient != 10 || balanceOf(t, repo, a) != 0 || balanceOf(t, repo, b) != 2000 {
			t.Fatalf("passaram %d, barradas %d, saldos %d e %d", ok, insufficient, balanceOf(t, repo, a), balanceOf(t, repo, b))
		}
	})

	t.Run("cruzadas ao mesmo tempo não travam e conservam o total", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		for round := range 10 {
			var wg sync.WaitGroup
			for i := range 4 {
				from, to := a, b
				if i%2 == 1 {
					from, to = b, a
				}
				wg.Go(func() {
					key := fmt.Sprintf("cruzada-%02d-%d", round, i)
					if _, err := repo.Transfer(ctx, TransferRequest{From: from, To: to, Cents: 100, Key: key}); err != nil {
						t.Error(err)
					}
				})
			}
			wg.Wait()
		}
		if total := balanceOf(t, repo, a) + balanceOf(t, repo, b); total != 2000 {
			t.Fatalf("total = %d", total)
		}
	})

	t.Run("saldo negativo, valor acima do saldo e valor inválido", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 1001, Key: "acima-0001"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("acima do saldo: %v", err)
		}
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 0, Key: "zero-00001"}); !errors.Is(err, ErrInvalidAmount) {
			t.Fatalf("zero: %v", err)
		}
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: a, Cents: 100, Key: "mesma-0001"}); !errors.Is(err, ErrSameUser) {
			t.Fatalf("para si: %v", err)
		}
		db.Exec(ctx, `UPDATE creditos_saldos SET saldo_centavos = -50 WHERE user_id = $1`, a)
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: "negativo01"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("saldo negativo: %v", err)
		}
		if balanceOf(t, repo, b) != 1000 {
			t.Fatal("o saldo de quem recebe mudou")
		}
	})

	t.Run("quem recebe sem linha de saldo ganha uma", func(t *testing.T) {
		a, b := funded(t, db, repo), newDBUser(t, db)
		cleanupKeys(t, db, b)
		if res, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: "sem-saldo1"}); err != nil || res.ToBalance != 100 {
			t.Fatalf("transfer = %+v, %v", res, err)
		}
	})

	t.Run("conta excluída: o extrato de quem ficou continua, sem contraparte", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Message: "tchau", Key: "excluida01"}); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.Transfer(ctx, TransferRequest{From: b, To: a, Cents: 50, Key: "excluida02"}); err != nil {
			t.Fatal(err)
		}
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, a); err != nil {
			t.Fatal(err)
		}
		list, err := repo.Entries(ctx, b, 0, 10)
		if err != nil || len(list) != 3 || list[0].Peer != nil || list[1].Peer != nil || list[1].Message != "tchau" {
			t.Fatalf("extrato de b = %+v, %v", list, err)
		}
		if balanceOf(t, repo, b) != 1050 {
			t.Fatalf("saldo de b = %d", balanceOf(t, repo, b))
		}
	})
}
