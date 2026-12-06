package palpite

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Conservação com o razão único (ADR 0086): em qualquer caminho de um
// palpite, a soma dos saldos mais o que está em palpites abertos ou
// travados é o que foi comprado mais os ajustes. Banco de verdade.

// buyers: n pessoas que compraram cents cada uma.
func buyers(t *testing.T, db *pgxpool.Pool, n, cents int) []string {
	t.Helper()
	out := make([]string, n)
	for i := range out {
		out[i] = newDBUser(t, db)
		buyPoints(t, db, out[i], cents)
	}
	return out
}

func mustStake(t *testing.T, repo *Repository, id, user, opt string, pts int, excess string, now time.Time) {
	t.Helper()
	if _, err := repo.Stake(context.Background(), id, user, StakeInput{Option: opt, Points: pts, Excess: excess}, now); err != nil {
		t.Fatalf("stake %d de %s: %v", pts, user, err)
	}
}

func TestConservacaoCaminhosDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("compra, palpite, trava com sobra e resultado", func(t *testing.T) {
		u := buyers(t, db, 3, 10000)
		if _, err := repo.GrantInitial(ctx, u[0]); err != nil {
			t.Fatal(err)
		}
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, p.ID, u[0], OptionA, 700, "", now)
		mustStake(t, repo, p.ID, u[1], OptionA, 33, ExcessKeep, now)
		mustStake(t, repo, p.ID, u[2], OptionB, 97, "", now)
		assertConserved(t, db, repo, u)
		if res := mustLock(t, repo, p.ID, now); len(res.Balances) != 1 {
			t.Fatalf("sobra = %+v", res.Balances)
		}
		assertConserved(t, db, repo, u)
		mustResolve(t, repo, p.ID, OptionB, now)
		assertConserved(t, db, repo, u)
	})

	t.Run("compra, palpite e cancelamento (aberto e travado)", func(t *testing.T) {
		u := buyers(t, db, 2, 5000)
		open, locked := newDBPalpite(t, db, repo, sharer, sharer, now), newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
		mustStake(t, repo, open.ID, u[0], OptionA, 13, "", now)
		mustStake(t, repo, locked.ID, u[0], OptionA, 21, "", now)
		mustStake(t, repo, locked.ID, u[1], OptionB, 8, "", now)
		if _, err := repo.Settle(ctx, open.ID, StatusOpen, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		mustLock(t, repo, locked.ID, now)
		assertConserved(t, db, repo, u)
		if _, err := repo.Settle(ctx, locked.ID, StatusLocked, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		assertConserved(t, db, repo, u)
		if b := balanceCents(t, repo, u[0]) + balanceCents(t, repo, u[1]); b != 10000 {
			t.Fatalf("saldos = %d", b)
		}
	})

	t.Run("cancelamento de comum acordo", func(t *testing.T) {
		u := buyers(t, db, 3, 3000)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, p.ID, u[0], OptionA, 25, ExcessKeep, now)
		mustStake(t, repo, p.ID, u[1], OptionB, 10, "", now)
		mustStake(t, repo, p.ID, u[2], OptionB, 6, "", now)
		mustLock(t, repo, p.ID, now)
		if _, err := repo.RequestCancel(ctx, p.ID, u[0], now); err != nil {
			t.Fatal(err)
		}
		repo.AnswerCancel(ctx, p.ID, u[1], true, now)
		if res, err := repo.AnswerCancel(ctx, p.ID, u[2], true, now); err != nil || !res.Cancelled {
			t.Fatalf("aceite = %+v, %v", res, err)
		}
		assertConserved(t, db, repo, u)
		for _, x := range u {
			if b := balanceCents(t, repo, x); b != 3000 {
				t.Fatalf("saldo de %s = %d", x, b)
			}
		}
	})
}

func TestConservacaoConcorrenteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("palpites em paralelo no limite do saldo", func(t *testing.T) {
		me := buyers(t, db, 1, 5000)
		ids := make([]string, 12)
		for i := range ids {
			ids[i] = newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now).ID
		}
		var wg sync.WaitGroup
		var ok atomic.Int32
		for _, id := range ids {
			wg.Add(1)
			go func(id string) {
				defer wg.Done()
				_, err := repo.Stake(ctx, id, me[0], StakeInput{Option: OptionA, Points: 10}, now)
				switch {
				case err == nil:
					ok.Add(1)
				case !errors.Is(err, ErrInsufficientPoints):
					t.Errorf("stake: %v", err)
				}
			}(id)
		}
		wg.Wait()
		if ok.Load() != 5 || balanceCents(t, repo, me[0]) != 0 {
			t.Fatalf("palpites = %d, saldo = %d", ok.Load(), balanceCents(t, repo, me[0]))
		}
		assertConserved(t, db, repo, me)
	})

	t.Run("trava correndo com palpites", func(t *testing.T) {
		for round := 0; round < 4; round++ {
			u := buyers(t, db, 6, 2000)
			p := newDBPalpite(t, db, repo, sharer, sharer, now)
			mustStake(t, repo, p.ID, u[0], OptionA, 15, "", now)
			var wg sync.WaitGroup
			for i, x := range u[1:] {
				wg.Add(1)
				go func(x, opt string) {
					defer wg.Done()
					_, err := repo.Stake(ctx, p.ID, x, StakeInput{Option: opt, Points: 20}, now)
					if err != nil && !errors.Is(err, ErrClosed) {
						t.Errorf("stake: %v", err)
					}
				}(x, []string{OptionA, OptionB}[i%2])
			}
			wg.Add(1)
			go func() {
				defer wg.Done()
				if _, err := repo.Lock(ctx, p.ID, now); err != nil {
					t.Errorf("lock: %v", err)
				}
			}()
			wg.Wait()
			assertConserved(t, db, repo, u)
			mustResolve(t, repo, p.ID, OptionA, now)
			assertConserved(t, db, repo, u)
		}
	})

	t.Run("dois resultados ao mesmo tempo", func(t *testing.T) {
		for round := 0; round < 4; round++ {
			u := buyers(t, db, 3, 1000)
			p := newDBPalpite(t, db, repo, sharer, sharer, now)
			mustStake(t, repo, p.ID, u[0], OptionA, 7, "", now)
			mustStake(t, repo, p.ID, u[1], OptionA, 5, "", now)
			mustStake(t, repo, p.ID, u[2], OptionB, 9, "", now)
			mustLock(t, repo, p.ID, now)
			var wg sync.WaitGroup
			var done atomic.Int32
			for i := 0; i < 4; i++ {
				wg.Add(1)
				go func(i int) {
					defer wg.Done()
					to, winner := StatusResolved, []string{OptionA, OptionB}[i%2]
					if i == 3 {
						to, winner = StatusCancelled, ""
					}
					_, err := repo.Settle(ctx, p.ID, StatusLocked, to, winner, now)
					switch {
					case err == nil:
						done.Add(1)
					case !errors.Is(err, ErrStale):
						t.Errorf("settle: %v", err)
					}
				}(i)
			}
			wg.Wait()
			if done.Load() != 1 {
				t.Fatalf("rodada %d: %d encerramentos", round, done.Load())
			}
			assertConserved(t, db, repo, u)
		}
	})
}
