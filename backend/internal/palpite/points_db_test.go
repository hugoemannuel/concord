package palpite

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestGrantInitialUmaVezDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	if ok, err := repo.GrantInitial(ctx, me); err != nil || !ok {
		t.Fatalf("inicial = %v, %v", ok, err)
	}
	if ok, err := repo.GrantInitial(ctx, me); err != nil || ok {
		t.Fatalf("inicial de novo = %v, %v", ok, err)
	}
	if b := balanceOf(t, repo, me); b != InitialPoints {
		t.Fatalf("saldo = %d", b)
	}
}

func TestStakeDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer, me := newDBUser(t, db), newDBUser(t, db)
	setPoints(t, db, me, 600)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)

	if _, err := repo.Stake(ctx, p.ID, me, OptionA, 5, now); !errors.Is(err, ErrStakeLimit) {
		t.Fatalf("5 pontos: %v", err)
	}
	if bal, err := repo.Stake(ctx, p.ID, me, OptionA, 100, now); err != nil || bal != 500 {
		t.Fatalf("100 = %d, %v", bal, err)
	}
	if bal, err := repo.Stake(ctx, p.ID, me, OptionA, 5, now); err != nil || bal != 495 {
		t.Fatalf("aumentar 5 = %d, %v", bal, err)
	}
	if _, err := repo.Stake(ctx, p.ID, me, OptionB, 50, now); !errors.Is(err, ErrWrongSide) {
		t.Fatalf("trocar de lado: %v", err)
	}
	if _, err := repo.Stake(ctx, p.ID, me, OptionA, 400, now); !errors.Is(err, ErrStakeLimit) {
		t.Fatalf("passar de 500 somado: %v", err)
	}
	if _, err := repo.Stake(ctx, p.ID, me, OptionA, 0, now); !errors.Is(err, ErrStakeLimit) {
		t.Fatalf("zero: %v", err)
	}
	got, _ := repo.Get(ctx, p.ID)
	if got.TotalA != 105 || got.CountA != 1 || got.TotalB != 0 || got.CountB != 0 {
		t.Fatalf("totais = %+v", got)
	}
	my, err := repo.MyBets(ctx, me, []string{p.ID})
	if err != nil || my[p.ID].Option != OptionA || my[p.ID].Points != 105 || my[p.ID].Payout != 0 {
		t.Fatalf("my = %+v, %v", my, err)
	}

	poor := newDBUser(t, db)
	setPoints(t, db, poor, 20)
	if _, err := repo.Stake(ctx, p.ID, poor, OptionB, 50, now); !errors.Is(err, ErrInsufficientPoints) {
		t.Fatalf("sem saldo: %v", err)
	}
	if _, err := repo.Stake(ctx, p.ID, poor, OptionB, 20, p.ClosesAt); !errors.Is(err, ErrClosed) {
		t.Fatalf("no prazo: %v", err)
	}
	if _, err := repo.Stake(ctx, uuid.NewString(), poor, OptionB, 20, now); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	repo.Lock(ctx, p.ID, now)
	if _, err := repo.Stake(ctx, p.ID, poor, OptionB, 20, now); !errors.Is(err, ErrClosed) {
		t.Fatalf("travado: %v", err)
	}
	if b := balanceOf(t, repo, poor); b != 20 {
		t.Fatalf("saldo de quem não conseguiu = %d", b)
	}
}

// Review Focus 1: várias pessoas palpitando no mesmo instante com o saldo
// no limite: nenhum saldo negativo, totais batem com a soma das apostas.
func TestStakeConcorrenteNoLimiteDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("mesmo palpite, saldo para uma aposta por pessoa", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		users := make([]string, 10)
		for i := range users {
			users[i] = newDBUser(t, db)
			setPoints(t, db, users[i], 15)
		}
		var wg sync.WaitGroup
		for i := 0; i < 20; i++ {
			wg.Add(1)
			go func(u string, opt string) {
				defer wg.Done()
				_, err := repo.Stake(ctx, p.ID, u, opt, 10, now)
				if err != nil && !errors.Is(err, ErrInsufficientPoints) {
					t.Errorf("stake: %v", err)
				}
			}(users[i%10], []string{OptionA, OptionB}[i%2])
		}
		wg.Wait()
		got, _ := repo.Get(ctx, p.ID)
		if got.TotalA+got.TotalB != 100 || got.CountA+got.CountB != 10 {
			t.Fatalf("totais = %+v", got)
		}
		for _, u := range users {
			if b := balanceOf(t, repo, u); b != 5 {
				t.Fatalf("saldo de %s = %d", u, b)
			}
		}
	})

	t.Run("uma pessoa em 20 palpites com saldo para um", func(t *testing.T) {
		me := newDBUser(t, db)
		setPoints(t, db, me, 10)
		ids := make([]string, 20)
		for i := range ids {
			ids[i] = newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now).ID
		}
		var wg sync.WaitGroup
		var mu sync.Mutex
		ok := 0
		for _, id := range ids {
			wg.Add(1)
			go func(id string) {
				defer wg.Done()
				_, err := repo.Stake(ctx, id, me, OptionA, 10, now)
				switch {
				case err == nil:
					mu.Lock()
					ok++
					mu.Unlock()
				case !errors.Is(err, ErrInsufficientPoints):
					t.Errorf("stake: %v", err)
				}
			}(id)
		}
		wg.Wait()
		if ok != 1 || balanceOf(t, repo, me) != 0 {
			t.Fatalf("apostas = %d, saldo = %d", ok, balanceOf(t, repo, me))
		}
		var staked int
		db.QueryRow(ctx, `SELECT COALESCE(SUM(pontos), 0) FROM palpite_apostas WHERE user_id = $1`, me).Scan(&staked)
		if staked != 10 {
			t.Fatalf("soma das apostas = %d", staked)
		}
	})
}

func TestSettleDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	stake := func(p Palpite, opt string, pts int) string {
		u := newDBUser(t, db)
		setPoints(t, db, u, int64(pts))
		if _, err := repo.Stake(ctx, p.ID, u, opt, pts, now); err != nil {
			t.Fatal(err)
		}
		return u
	}

	t.Run("resolve e paga o bolo", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a1, a2, b1 := stake(p, OptionA, 100), stake(p, OptionA, 200), stake(p, OptionB, 101)
		repo.Lock(ctx, p.ID, now)
		res, err := repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now)
		if err != nil {
			t.Fatal(err)
		}
		if res.Balances[a1] != 133 || res.Balances[a2] != 267 || balanceOf(t, repo, b1) != 0 {
			t.Fatalf("settle = %+v", res)
		}
		if _, ok := res.Balances[b1]; ok {
			t.Fatalf("quem perdeu não recebe: %+v", res)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.Status != StatusResolved || got.Winner != OptionA || got.SettledAt == nil {
			t.Fatalf("resolvido = %+v", got)
		}
		my, _ := repo.MyBets(ctx, a2, []string{p.ID})
		if my[p.ID].Payout != 267 {
			t.Fatalf("my = %+v", my)
		}
		if _, err := repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now); !errors.Is(err, ErrStale) {
			t.Fatalf("de novo: %v", err)
		}
		if balanceOf(t, repo, a1) != 133 {
			t.Fatal("pagou duas vezes")
		}
	})

	t.Run("cancelar devolve", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a, b := stake(p, OptionA, 30), stake(p, OptionB, 40)
		if _, err := repo.Settle(ctx, p.ID, StatusOpen, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		if balanceOf(t, repo, a) != 30 || balanceOf(t, repo, b) != 40 {
			t.Fatal("não devolveu")
		}
		if _, err := repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now); !errors.Is(err, ErrStale) {
			t.Fatalf("depois de cancelado: %v", err)
		}
	})

	t.Run("transição proibida", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		if _, err := repo.Settle(ctx, p.ID, StatusOpen, StatusResolved, OptionA, now); !errors.Is(err, ErrInvalid) {
			t.Fatalf("open → resolved: %v", err)
		}
		if _, err := repo.Settle(ctx, uuid.NewString(), StatusOpen, StatusCancelled, "", now); !errors.Is(err, ErrNotFound) {
			t.Fatalf("inexistente: %v", err)
		}
	})

	// Review Focus 2: resolver e cancelar ao mesmo tempo pagam ou devolvem
	// uma vez só.
	t.Run("em paralelo paga uma vez", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a, b := stake(p, OptionA, 50), stake(p, OptionB, 50)
		repo.Lock(ctx, p.ID, now)
		var wg sync.WaitGroup
		var mu sync.Mutex
		done := 0
		for i := 0; i < 10; i++ {
			wg.Add(1)
			go func(i int) {
				defer wg.Done()
				var err error
				if i%2 == 0 {
					_, err = repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now)
				} else {
					_, err = repo.Settle(ctx, p.ID, StatusLocked, StatusCancelled, "", now)
				}
				switch {
				case err == nil:
					mu.Lock()
					done++
					mu.Unlock()
				case !errors.Is(err, ErrStale):
					t.Errorf("settle: %v", err)
				}
			}(i)
		}
		wg.Wait()
		total := balanceOf(t, repo, a) + balanceOf(t, repo, b)
		if done != 1 || total != 100 {
			t.Fatalf("concluídos = %d, soma dos saldos = %d", done, total)
		}
	})

	t.Run("conta apagada não quebra o pagamento dos outros", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a, gone := stake(p, OptionA, 50), stake(p, OptionA, 50)
		stake(p, OptionB, 100)
		db.Exec(ctx, `DELETE FROM palpite_pontos_lancamentos WHERE user_id = $1`, gone)
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, gone); err != nil {
			t.Fatal(err)
		}
		repo.Lock(ctx, p.ID, now)
		if _, err := repo.Settle(ctx, p.ID, StatusLocked, StatusResolved, OptionA, now); err != nil {
			t.Fatal(err)
		}
		// A aposta de quem saiu sai junto: o bolo fica 150 e a vai sozinha.
		if b := balanceOf(t, repo, a); b != 150 {
			t.Fatalf("saldo = %d", b)
		}
	})

	t.Run("quem abriu apagado não impede pagar", func(t *testing.T) {
		opener := newDBUser(t, db)
		p := newDBPalpite(t, db, repo, sharer, opener, now)
		a := stake(p, OptionA, 20)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, opener)
		if _, err := repo.Settle(ctx, p.ID, StatusOpen, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		if got, _ := repo.Get(ctx, p.ID); got.OpenerID != "" || balanceOf(t, repo, a) != 20 {
			t.Fatalf("palpite = %+v", got)
		}
	})
}

func TestEarnTetoDiarioDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	me := newDBUser(t, db)
	total := 0
	for i := 0; i < 130; i++ {
		got, _, err := repo.Earn(ctx, me, "2026-12-03", EarnPerMinute, DailyCap)
		if err != nil {
			t.Fatal(err)
		}
		total += got
	}
	if total != DailyCap {
		t.Fatalf("ganhou %d", total)
	}
	bal, today, err := repo.Points(ctx, me, "2026-12-03")
	if err != nil || bal != DailyCap || today != DailyCap {
		t.Fatalf("pontos = %d, hoje = %d, %v", bal, today, err)
	}
	// Teto quase cheio: entra só o que falta.
	other := newDBUser(t, db)
	db.Exec(ctx, `INSERT INTO palpite_pontos_dia (user_id, dia, ganhos) VALUES ($1, '2026-12-03', 598)`, other)
	if got, bal, err := repo.Earn(ctx, other, "2026-12-03", 5, DailyCap); err != nil || got != 2 || bal != 2 {
		t.Fatalf("resto = %d, saldo = %d, %v", got, bal, err)
	}
	// Outro dia recomeça.
	if got, _, err := repo.Earn(ctx, me, "2026-12-04", 5, DailyCap); err != nil || got != 5 {
		t.Fatalf("dia novo = %d, %v", got, err)
	}
	if _, today, _ := repo.Points(ctx, me, "2026-12-04"); today != 5 {
		t.Fatalf("hoje = %d", today)
	}
}
