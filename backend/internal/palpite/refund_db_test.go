package palpite

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Estorno e disputa depois que os pontos foram para um palpite: o saldo
// fica negativo, nenhum palpite novo entra e o palpite em andamento segue
// inteiro (paga ou devolve no razão único).
func TestEstornoDepoisDoPalpiteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("estorno com os pontos dentro de um palpite aberto", func(t *testing.T) {
		me, other := newDBUser(t, db), newDBUser(t, db)
		tu := buyPoints(t, db, me, 1000)
		buyPoints(t, db, other, 1000)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, p.ID, me, OptionA, 10, "", now)
		mustStake(t, repo, p.ID, other, OptionB, 10, "", now)
		refundAll(t, db, tu)
		if b := balanceCents(t, repo, me); b != -1000 {
			t.Fatalf("saldo depois do estorno = %d", b)
		}
		next := newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
		if _, err := repo.Stake(ctx, next.ID, me, StakeInput{Option: OptionA, Points: MinStake}, now); !errors.Is(err, ErrInsufficientPoints) {
			t.Fatalf("palpite com saldo negativo: %v", err)
		}
		if _, err := repo.Stake(ctx, p.ID, me, StakeInput{Option: OptionA, Points: MinStake}, now); !errors.Is(err, ErrInsufficientPoints) {
			t.Fatalf("aumentar com saldo negativo: %v", err)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.Status != StatusOpen || got.TotalA != 10 || got.TotalB != 10 {
			t.Fatalf("palpite = %+v", got)
		}
		mustLock(t, repo, p.ID, now)
		mustResolve(t, repo, p.ID, OptionA, now)
		if b := balanceCents(t, repo, me); b != 1000 {
			t.Fatalf("saldo depois de ganhar = %d", b)
		}
		if b := balanceCents(t, repo, other); b != 0 {
			t.Fatalf("saldo de quem perdeu = %d", b)
		}
	})

	t.Run("estorno depois de perder", func(t *testing.T) {
		me, other := newDBUser(t, db), newDBUser(t, db)
		tu := buyPoints(t, db, me, 1000)
		buyPoints(t, db, other, 1000)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, p.ID, me, OptionA, 10, "", now)
		mustStake(t, repo, p.ID, other, OptionB, 10, "", now)
		mustLock(t, repo, p.ID, now)
		mustResolve(t, repo, p.ID, OptionB, now)
		refundAll(t, db, tu)
		if b := balanceCents(t, repo, me); b != -1000 {
			t.Fatalf("saldo = %d", b)
		}
		next := newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
		if _, err := repo.Stake(ctx, next.ID, me, StakeInput{Option: OptionA, Points: MinStake}, now); !errors.Is(err, ErrInsufficientPoints) {
			t.Fatalf("palpite com saldo negativo: %v", err)
		}
	})

	t.Run("disputa depois de apostar, palpite cancelado depois", func(t *testing.T) {
		me := newDBUser(t, db)
		tu := buyPoints(t, db, me, 2000)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, p.ID, me, OptionA, 15, "", now)
		disputeAll(t, db, tu)
		if b := balanceCents(t, repo, me); b != -1500 {
			t.Fatalf("saldo depois da disputa = %d", b)
		}
		if _, err := repo.Settle(ctx, p.ID, StatusOpen, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		if b := balanceCents(t, repo, me); b != 0 {
			t.Fatalf("saldo depois da devolução = %d", b)
		}
		var amount int64
		var desc string
		db.QueryRow(ctx, `SELECT valor_centavos, descricao FROM creditos_lancamentos WHERE chave = $1`,
			"palpite_devolucao:"+p.ID+":"+me).Scan(&amount, &desc)
		if amount != 1500 || desc != p.Question {
			t.Fatalf("devolução = %d %q", amount, desc)
		}
	})
}

// Sem teto por palpite: um palpite enorme (acima de 32 bits) entra, trava
// com sobra e paga certo.
func TestPalpiteEnormeDB(t *testing.T) {
	db := openDB(t)
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	rich, other := newDBUser(t, db), newDBUser(t, db)
	const big = 5_000_000_000
	setPoints(t, db, rich, big)
	setPoints(t, db, other, 1_000)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	mustStake(t, repo, p.ID, rich, OptionA, big-1, "", now)
	mustStake(t, repo, p.ID, other, OptionB, 1_000, "", now)
	if got, _ := repo.Get(context.Background(), p.ID); got.TotalA != big-1 {
		t.Fatalf("total = %d", got.TotalA)
	}
	mustLock(t, repo, p.ID, now)
	mustResolve(t, repo, p.ID, OptionA, now)
	if b := balanceOf(t, repo, rich); b != big+1_000 {
		t.Fatalf("saldo = %d", b)
	}
}
