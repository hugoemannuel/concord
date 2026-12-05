package palpite

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"
)

func cancelRec(t *testing.T, repo *Repository, id string) CancelRecord {
	t.Helper()
	recs, err := repo.CancelRequests(context.Background(), []string{id})
	if err != nil {
		t.Fatal(err)
	}
	return recs[id]
}

func statusOf(t *testing.T, repo *Repository, id string) Status {
	t.Helper()
	p, err := repo.Get(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return p.Status
}

func TestPedidoDeCancelamentoAceitoDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	a1, a2 := dbBettor(t, db, repo, p, OptionA, 100, "", now), dbBettor(t, db, repo, p, OptionA, 50, "", now)
	b1 := dbBettor(t, db, repo, p, OptionB, 150, "", now)

	if _, err := repo.RequestCancel(ctx, p.ID, b1, now); !errors.Is(err, ErrClosed) {
		t.Fatalf("aberto não tem pedido: %v", err)
	}
	mustLock(t, repo, p.ID, now)
	if res, err := repo.RequestCancel(ctx, p.ID, b1, now); err != nil || res.Cancelled {
		t.Fatalf("pedir = %+v, %v", res, err)
	}
	if rec := cancelRec(t, repo, p.ID); rec.By != b1 || rec.Side != OptionB || rec.Status != CancelPending {
		t.Fatalf("pedido = %+v", rec)
	}
	// Um pendente por palpite: outro pedido não muda nada.
	if res, err := repo.RequestCancel(ctx, p.ID, a2, now); err != nil || res.Cancelled || cancelRec(t, repo, p.ID).By != b1 {
		t.Fatalf("segundo pedido = %+v, %v", res, err)
	}
	for _, who := range []string{newDBUser(t, db), b1} {
		if _, err := repo.AnswerCancel(ctx, p.ID, who, true, now); !errors.Is(err, ErrForbidden) {
			t.Fatalf("quem não foi perguntado: %v", err)
		}
	}
	for i := 0; i < 2; i++ {
		if res, err := repo.AnswerCancel(ctx, p.ID, a1, true, now); err != nil || res.Cancelled {
			t.Fatalf("a1 aceita = %+v, %v", res, err)
		}
	}
	res, err := repo.AnswerCancel(ctx, p.ID, a2, true, now)
	if err != nil || !res.Cancelled || res.Balances[a1] != 100 || res.Balances[a2] != 50 || res.Balances[b1] != 150 {
		t.Fatalf("a2 aceita = %+v, %v", res, err)
	}
	if statusOf(t, repo, p.ID) != StatusCancelled || cancelRec(t, repo, p.ID).Status != CancelAccepted {
		t.Fatalf("cancelado = %s, %+v", statusOf(t, repo, p.ID), cancelRec(t, repo, p.ID))
	}
	if _, err := repo.AnswerCancel(ctx, p.ID, a1, true, now); !errors.Is(err, ErrClosed) {
		t.Fatalf("depois de cancelado: %v", err)
	}
}

func TestPedidoDeCancelamentoRecusadoDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	a1, b1 := dbBettor(t, db, repo, p, OptionA, 100, "", now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
	mustLock(t, repo, p.ID, now)

	// Quem transmite (sem palpite) pergunta aos dois lados.
	repo.RequestCancel(ctx, p.ID, sharer, now)
	if rec := cancelRec(t, repo, p.ID); rec.Side != "" || rec.By != sharer {
		t.Fatalf("pedido = %+v", rec)
	}
	repo.AnswerCancel(ctx, p.ID, b1, true, now)
	if res, err := repo.AnswerCancel(ctx, p.ID, a1, false, now); err != nil || res.Cancelled {
		t.Fatalf("recusa = %+v, %v", res, err)
	}
	if rec := cancelRec(t, repo, p.ID); rec.Status != CancelRefused || rec.ClosedAt == nil {
		t.Fatalf("recusado = %+v", rec)
	}
	if _, err := repo.AnswerCancel(ctx, p.ID, b1, true, now); !errors.Is(err, ErrNoRequest) {
		t.Fatalf("responder depois da recusa: %v", err)
	}
	if _, err := repo.RequestCancel(ctx, p.ID, sharer, now.Add(CancelWait-time.Second)); !errors.Is(err, ErrCancelWait) {
		t.Fatalf("pedir de novo logo: %v", err)
	}
	if _, err := repo.RequestCancel(ctx, p.ID, b1, now.Add(CancelWait)); err != nil || cancelRec(t, repo, p.ID).Status != CancelPending {
		t.Fatalf("pedir depois de 2 min: %v", err)
	}
	if statusOf(t, repo, p.ID) != StatusLocked || balanceOf(t, repo, a1) != 0 {
		t.Fatal("recusa não cancela")
	}
}

func TestPedidoDeCancelamentoSemOutroLadoCancelaJaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	a1 := dbBettor(t, db, repo, p, OptionA, 100, ExcessKeep, now)
	dbBettor(t, db, repo, p, OptionA, 40, ExcessKeep, now)
	mustLock(t, repo, p.ID, now)
	res, err := repo.RequestCancel(ctx, p.ID, a1, now)
	if err != nil || !res.Cancelled || res.Balances[a1] != 100 || statusOf(t, repo, p.ID) != StatusCancelled {
		t.Fatalf("sem ninguém do outro lado = %+v, %v", res, err)
	}

	empty := newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
	mustLock(t, repo, empty.ID, now)
	if res, err := repo.RequestCancel(ctx, empty.ID, sharer, now); err != nil || !res.Cancelled {
		t.Fatalf("sem palpites = %+v, %v", res, err)
	}
}

func TestPedidoDeCancelamentoSomeNoResultadoEContaApagadaNaoTravaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	a1, b1 := dbBettor(t, db, repo, p, OptionA, 100, "", now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
	mustLock(t, repo, p.ID, now)
	repo.RequestCancel(ctx, p.ID, a1, now)
	mustResolve(t, repo, p.ID, OptionB, now)
	if rec := cancelRec(t, repo, p.ID); rec.Status != CancelClosed {
		t.Fatalf("resolvido = %+v", rec)
	}
	if _, err := repo.AnswerCancel(ctx, p.ID, b1, true, now); !errors.Is(err, ErrClosed) {
		t.Fatalf("aceitar depois do resultado: %v", err)
	}

	q := newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
	x1 := dbBettor(t, db, repo, q, OptionA, 100, "", now)
	y1, gone := dbBettor(t, db, repo, q, OptionB, 50, "", now), dbBettor(t, db, repo, q, OptionB, 50, "", now)
	mustLock(t, repo, q.ID, now)
	if res, err := repo.SettleAgreedCancel(ctx, q.ID, now); err != nil || res.Cancelled {
		t.Fatalf("sem pedido = %+v, %v", res, err)
	}
	repo.RequestCancel(ctx, q.ID, x1, now)
	repo.AnswerCancel(ctx, q.ID, y1, true, now)
	if res, _ := repo.SettleAgreedCancel(ctx, q.ID, now); res.Cancelled {
		t.Fatal("cancelou faltando gente")
	}
	db.Exec(ctx, `DELETE FROM palpite_pontos_lancamentos WHERE user_id = $1`, gone)
	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, gone); err != nil {
		t.Fatal(err)
	}
	if res, err := repo.SettleAgreedCancel(ctx, q.ID, now); err != nil || !res.Cancelled || balanceOf(t, repo, x1) != 100 {
		t.Fatalf("conta apagada não trava = %+v, %v", res, err)
	}
}

// Duas pessoas aceitando juntas e aceitar correndo com o resultado: um fim
// só, e os pontos se conservam.
func TestPedidoDeCancelamentoConcorrenteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("dois aceitam juntos", func(t *testing.T) {
		for round := 0; round < 5; round++ {
			p := newDBPalpite(t, db, repo, sharer, sharer, now)
			a1 := dbBettor(t, db, repo, p, OptionA, 100, "", now)
			b1, b2 := dbBettor(t, db, repo, p, OptionB, 50, "", now), dbBettor(t, db, repo, p, OptionB, 50, "", now)
			users := []string{a1, b1, b2}
			before := pointsInPlay(t, db, users)
			mustLock(t, repo, p.ID, now)
			repo.RequestCancel(ctx, p.ID, a1, now)
			var wg sync.WaitGroup
			for _, u := range []string{b1, b2, b1, b2} {
				wg.Add(1)
				go func(u string) {
					defer wg.Done()
					if _, err := repo.AnswerCancel(ctx, p.ID, u, true, now); err != nil && !errors.Is(err, ErrClosed) {
						t.Errorf("aceitar: %v", err)
					}
				}(u)
			}
			wg.Wait()
			if statusOf(t, repo, p.ID) != StatusCancelled || pointsInPlay(t, db, users) != before || balanceOf(t, repo, a1) != 100 {
				t.Fatalf("rodada %d: %s, %d → %d", round, statusOf(t, repo, p.ID), before, pointsInPlay(t, db, users))
			}
		}
	})

	t.Run("aceitar correndo com o resultado", func(t *testing.T) {
		for round := 0; round < 6; round++ {
			p := newDBPalpite(t, db, repo, sharer, sharer, now)
			a1, b1 := dbBettor(t, db, repo, p, OptionA, 100, "", now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
			users := []string{a1, b1}
			before := pointsInPlay(t, db, users)
			mustLock(t, repo, p.ID, now)
			repo.RequestCancel(ctx, p.ID, a1, now)
			var wg sync.WaitGroup
			wg.Add(2)
			go func() {
				defer wg.Done()
				if _, err := repo.AnswerCancel(ctx, p.ID, b1, true, now); err != nil && !errors.Is(err, ErrClosed) {
					t.Errorf("aceitar: %v", err)
				}
			}()
			go func() {
				defer wg.Done()
				if _, err := repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now); err != nil && !errors.Is(err, ErrStale) {
					t.Errorf("resolver: %v", err)
				}
			}()
			wg.Wait()
			st := statusOf(t, repo, p.ID)
			total := balanceOf(t, repo, a1) + balanceOf(t, repo, b1)
			if (st != StatusCancelled && st != StatusResolved) || pointsInPlay(t, db, users) != before || total != 200 {
				t.Fatalf("rodada %d: %s, saldos %d", round, st, total)
			}
		}
	})
}
