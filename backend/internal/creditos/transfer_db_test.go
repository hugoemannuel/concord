package creditos

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

// totalOf: a soma dos saldos dessas pessoas, conferindo que o saldo de cada
// uma bate com o razão dela.
func totalOf(t *testing.T, db *pgxpool.Pool, repo *Repository, users ...string) int64 {
	t.Helper()
	var total int64
	for _, u := range users {
		var sum int64
		db.QueryRow(context.Background(), `SELECT COALESCE(SUM(valor_centavos), 0)::bigint FROM creditos_lancamentos WHERE user_id = $1`, u).Scan(&sum)
		bal := balanceOf(t, repo, u)
		if sum != bal {
			t.Fatalf("saldo de %s = %d, razão = %d", u, bal, sum)
		}
		total += bal
	}
	return total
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
		if res.Received.Kind != KindTransferIn || res.Received.AmountCents != 300 || res.Received.Peer == nil || res.Received.Peer.ID != a {
			t.Fatalf("lançamento de quem recebeu = %+v", res.Received)
		}
		out, _ := repo.Entries(ctx, a, 0, 1)
		in, _ := repo.Entries(ctx, b, 0, 1)
		if len(out) != 1 || out[0].Kind != KindTransferOut || out[0].Peer == nil || out[0].Peer.ID != b || out[0].Peer.Username == "" || out[0].Message != "valeu" {
			t.Fatalf("extrato de quem enviou = %+v", out)
		}
		if len(in) != 1 || in[0].Kind != KindTransferIn || in[0].AmountCents != 300 || in[0].Peer == nil || in[0].Peer.ID != a {
			t.Fatalf("extrato de quem recebeu = %+v", in)
		}
		// O presente recebido entra no aviso "Você ganhou um presente!".
		if gifts, _ := repo.UnseenGifts(ctx, b, 10); len(gifts) != 1 || gifts[0].ID != res.Received.ID {
			t.Fatalf("presentes não vistos = %+v", gifts)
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

	t.Run("a repetição devolve o resultado mesmo sem saldo agora", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		req := TransferRequest{From: a, To: b, Cents: 1000, Key: "repetida-02"}
		first, err := repo.Transfer(ctx, req)
		if err != nil {
			t.Fatal(err)
		}
		again, err := repo.Transfer(ctx, req)
		if err != nil || !again.Replayed || again.Entry.ID != first.Entry.ID || balanceOf(t, repo, a) != 0 {
			t.Fatalf("repetida = %+v, %v", again, err)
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

	t.Run("dois envios ao mesmo tempo que juntos passam do saldo: só um passa", func(t *testing.T) {
		for round := range 5 {
			a, b := funded(t, db, repo), funded(t, db, repo)
			var wg sync.WaitGroup
			errs := make([]error, 2)
			for i := range errs {
				wg.Go(func() {
					_, errs[i] = repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 600, Key: fmt.Sprintf("dupla-%d-%d", round, i)})
				})
			}
			wg.Wait()
			ok, refused := 0, 0
			for _, err := range errs {
				switch {
				case err == nil:
					ok++
				case errors.Is(err, ErrInsufficient):
					refused++
				default:
					t.Fatal(err)
				}
			}
			if ok != 1 || refused != 1 || balanceOf(t, repo, a) != 400 || balanceOf(t, repo, b) != 1600 {
				t.Fatalf("rodada %d: passaram %d, barradas %d, saldos %d e %d", round, ok, refused, balanceOf(t, repo, a), balanceOf(t, repo, b))
			}
		}
	})

	t.Run("vinte envios de 1 ponto com saldo para dez: dez passam", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok, refused := 0, 0
		for i := range 20 {
			wg.Go(func() {
				_, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: fmt.Sprintf("vinte-%02d", i)})
				mu.Lock()
				defer mu.Unlock()
				switch {
				case err == nil:
					ok++
				case errors.Is(err, ErrInsufficient):
					refused++
				default:
					t.Error(err)
				}
			})
		}
		wg.Wait()
		if ok != 10 || refused != 10 || balanceOf(t, repo, a) != 0 || balanceOf(t, repo, b) != 2000 {
			t.Fatalf("passaram %d, barradas %d, saldos %d e %d", ok, refused, balanceOf(t, repo, a), balanceOf(t, repo, b))
		}
	})

	t.Run("cruzadas ao mesmo tempo não travam e conservam o total", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
		for round := range 5 {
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
		if total := totalOf(t, db, repo, a, b); total != 2000 {
			t.Fatalf("total = %d", total)
		}
	})

	t.Run("acima do saldo é insuficiente; o prêmio de palpite conta como saldo", func(t *testing.T) {
		a, b, c := funded(t, db, repo), funded(t, db, repo), funded(t, db, repo)
		walletStake(t, db, a, 600)
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 500, Key: "acima-0001"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("acima do saldo: %v", err)
		}
		walletCredit(t, db, c, KindPalpitePayout, 5000, "")
		mustSend(t, repo, c, b, 2000, "acima-0002")
		if _, err := repo.Transfer(ctx, TransferRequest{From: c, To: b, Cents: 7000, Key: "acima-0003"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("acima do saldo de quem ganhou: %v", err)
		}
		if balanceOf(t, repo, a) != 400 || balanceOf(t, repo, b) != 3000 || balanceOf(t, repo, c) != 4000 {
			t.Fatalf("saldos = %d, %d, %d", balanceOf(t, repo, a), balanceOf(t, repo, b), balanceOf(t, repo, c))
		}
	})

	t.Run("corrente: c compra e envia a d, que nunca comprou e passa adiante a e", func(t *testing.T) {
		c, d, e := funded(t, db, repo), person(t, db), person(t, db)
		mustSend(t, repo, c, d, 700, "corrente-1")
		mustSend(t, repo, d, e, 700, "corrente-2")
		if _, err := repo.Transfer(ctx, TransferRequest{From: d, To: e, Cents: 100, Key: "corrente-3"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("d sem saldo: %v", err)
		}
		if balanceOf(t, repo, c) != 300 || balanceOf(t, repo, d) != 0 || balanceOf(t, repo, e) != 700 {
			t.Fatalf("saldos = %d, %d, %d", balanceOf(t, repo, c), balanceOf(t, repo, d), balanceOf(t, repo, e))
		}
	})

	t.Run("o lucro dos palpites também se envia, em qualquer ordem", func(t *testing.T) {
		// Prêmio antes: 10 comprados + 30 ganhos, envia os 40.
		a, b := funded(t, db, repo), funded(t, db, repo)
		walletCredit(t, db, a, KindPalpitePayout, 3000, "")
		mustSend(t, repo, a, b, 4000, "ordem-0001")
		if _, err := repo.Transfer(ctx, TransferRequest{From: a, To: b, Cents: 100, Key: "ordem-0002"}); !errors.Is(err, ErrInsufficient) {
			t.Fatalf("a sem saldo: %v", err)
		}
		// Envio antes, prêmio no meio, depois o resto.
		c, d := funded(t, db, repo), funded(t, db, repo)
		mustSend(t, repo, c, d, 400, "ordem-0003")
		walletCredit(t, db, c, KindPalpitePayout, 3000, "")
		mustSend(t, repo, c, d, 3600, "ordem-0004")
		if balanceOf(t, repo, a) != 0 || balanceOf(t, repo, b) != 5000 || balanceOf(t, repo, c) != 0 || balanceOf(t, repo, d) != 5000 {
			t.Fatalf("saldos = %d, %d, %d, %d", balanceOf(t, repo, a), balanceOf(t, repo, b), balanceOf(t, repo, c), balanceOf(t, repo, d))
		}
	})

	t.Run("a soma dos saldos não muda com nenhum envio", func(t *testing.T) {
		a, b, c := funded(t, db, repo), funded(t, db, repo), funded(t, db, repo)
		walletCredit(t, db, b, KindPalpitePayout, 2500, "")
		before := totalOf(t, db, repo, a, b, c)
		moves := []TransferRequest{
			{From: a, To: b, Cents: 300, Key: "soma-00001"},
			{From: b, To: c, Cents: 1000, Key: "soma-00002"},
			{From: c, To: a, Cents: 1500, Key: "soma-00003"},
			{From: b, To: a, Cents: 100, Key: "soma-00004"},
			{From: a, To: c, Cents: 5000, Key: "soma-00005"},
		}
		for _, m := range moves {
			repo.Transfer(ctx, m)
			if after := totalOf(t, db, repo, a, b, c); after != before {
				t.Fatalf("depois de %s: total %d, antes %d", m.Key, after, before)
			}
		}
	})

	t.Run("saldo negativo, valor inválido e para si mesmo", func(t *testing.T) {
		a, b := funded(t, db, repo), funded(t, db, repo)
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
		a, b := funded(t, db, repo), person(t, db)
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
