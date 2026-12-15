package palpite

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestRepositoryPalpitesDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)

	t.Run("cria e lê", func(t *testing.T) {
		sharer, opener := newDBUser(t, db), newDBUser(t, db)
		p := newDBPalpite(t, db, repo, sharer, opener, now)
		got, err := repo.Get(ctx, p.ID)
		if err != nil {
			t.Fatal(err)
		}
		if got.CallID != p.CallID || got.SharerID != sharer || got.OpenerID != opener || got.Question != "Ganha?" ||
			got.OptionA != "Ganha" || got.OptionB != "Perde" || got.Mode != ModeManual || got.Status != StatusOpen ||
			got.Winner != "" || !got.ClosesAt.Equal(p.ClosesAt) || !got.CreatedAt.Equal(now) || got.TotalA != 0 {
			t.Fatalf("lido = %+v", got)
		}
		if _, err := repo.Get(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
			t.Fatalf("inexistente: %v", err)
		}
		if _, err := repo.Get(ctx, "nao-e-uuid"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("id inválido: %v", err)
		}
	})

	t.Run("um ativo por live", func(t *testing.T) {
		sharer := newDBUser(t, db)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		dup := p
		dup.ID = uuid.NewString()
		if err := repo.Create(ctx, dup); !errors.Is(err, ErrAlreadyActive) {
			t.Fatalf("segundo ativo: %v", err)
		}
		if _, err := repo.Settle(ctx, p.ID, StatusOpen, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		if err := repo.Create(ctx, dup); err != nil {
			t.Fatalf("depois de cancelar: %v", err)
		}
		t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM palpites WHERE id = $1`, dup.ID) })
	})

	t.Run("trava uma vez só", func(t *testing.T) {
		sharer := newDBUser(t, db)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		if res, err := repo.Lock(ctx, p.ID, now); err != nil || !res.OK {
			t.Fatalf("lock = %+v, %v", res, err)
		}
		if res, err := repo.Lock(ctx, p.ID, now); err != nil || res.OK {
			t.Fatalf("lock de novo = %+v, %v", res, err)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.Status != StatusLocked || got.LockedAt == nil || !got.LockedAt.Equal(now) {
			t.Fatalf("travado = %+v", got)
		}
	})

	t.Run("lista da call: ativos e encerrados há pouco", func(t *testing.T) {
		s1, s2, s3 := newDBUser(t, db), newDBUser(t, db), newDBUser(t, db)
		active := newDBPalpite(t, db, repo, s1, s1, now)
		recent := newDBPalpite(t, db, repo, s2, s2, now)
		old := newDBPalpite(t, db, repo, s3, s3, now)
		for _, id := range []string{recent.ID, old.ID} {
			db.Exec(ctx, `UPDATE palpites SET call_id = $2 WHERE id = $1`, id, active.CallID)
		}
		repo.Settle(ctx, recent.ID, StatusOpen, StatusCancelled, "", now.Add(-time.Minute))
		repo.Settle(ctx, old.ID, StatusOpen, StatusCancelled, "", now.Add(-10*time.Minute))
		list, err := repo.ListForCall(ctx, active.CallID, now.Add(-RecentWindow))
		if err != nil || len(list) != 2 {
			t.Fatalf("lista = %+v, %v", list, err)
		}
		ids := map[string]bool{list[0].ID: true, list[1].ID: true}
		if !ids[active.ID] || !ids[recent.ID] {
			t.Fatalf("lista = %v", ids)
		}
		all, err := repo.Active(ctx)
		if err != nil {
			t.Fatal(err)
		}
		found := false
		for _, p := range all {
			found = found || p.ID == active.ID
			if p.ID == recent.ID || p.ID == old.ID {
				t.Fatalf("encerrado entre os ativos: %s", p.ID)
			}
		}
		if !found {
			t.Fatal("ativo fora de Active")
		}
	})

	t.Run("fim da live e partida da Riot", func(t *testing.T) {
		sharer := newDBUser(t, db)
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		if err := repo.SetLiveEnded(ctx, p.ID, &now); err != nil {
			t.Fatal(err)
		}
		if got, _ := repo.Get(ctx, p.ID); got.LiveEndedAt == nil || !got.LiveEndedAt.Equal(now) {
			t.Fatalf("live_acabou_em = %v", got.LiveEndedAt)
		}
		if err := repo.SetLiveEnded(ctx, p.ID, nil); err != nil {
			t.Fatal(err)
		}
		started := now.Add(-4 * time.Minute)
		if err := repo.SetMatch(ctx, p.ID, "BR1_123", started, started.Add(MaxGameAge)); err != nil {
			t.Fatal(err)
		}
		if err := repo.TouchRiot(ctx, p.ID, now); err != nil {
			t.Fatal(err)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.LiveEndedAt != nil || got.RiotMatch != "BR1_123" || got.RiotStarted == nil || !got.RiotStarted.Equal(started) ||
			!got.ClosesAt.Equal(started.Add(MaxGameAge)) || got.RiotChecked == nil {
			t.Fatalf("partida = %+v", got)
		}
		// A janela menor que o 5º minuto do jogo fica.
		if err := repo.SetMatch(ctx, p.ID, "BR1_123", started, started.Add(time.Hour)); err != nil {
			t.Fatal(err)
		}
		if got, _ := repo.Get(ctx, p.ID); !got.ClosesAt.Equal(started.Add(MaxGameAge)) {
			t.Fatalf("fecha_em = %v", got.ClosesAt)
		}
	})

	t.Run("lol guarda a conta da Riot fixada", func(t *testing.T) {
		sharer := newDBUser(t, db)
		p := Palpite{
			ID: uuid.NewString(), CallID: uuid.NewString(), SharerID: sharer, OpenerID: sharer,
			Question: "Ganha?", OptionA: "Ganha", OptionB: "Perde", Mode: ModeLoL, Status: StatusOpen,
			ClosesAt: now.Add(3 * time.Minute), CreatedAt: now, RiotLabel: "Mugis#BR1", RiotPUUID: "p-1", RiotPlatform: "br1",
		}
		if err := repo.Create(ctx, p); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM palpites WHERE id = $1`, p.ID) })
		got, err := repo.Get(ctx, p.ID)
		if err != nil || got.riotAccount() != (GameAccount{Label: "Mugis#BR1", PUUID: "p-1", Platform: "br1"}) {
			t.Fatalf("conta = %+v, %v", got.riotAccount(), err)
		}
		if got.RiotWaitUntil != nil || got.RiotWaited != 0 {
			t.Fatalf("espera inicial = %v %v", got.RiotWaitUntil, got.RiotWaited)
		}
		// Limite de taxa: a espera grava até quando e soma no total.
		for _, d := range []time.Duration{90 * time.Second, 30 * time.Second} {
			if err := repo.WaitRiot(ctx, p.ID, now.Add(d), d); err != nil {
				t.Fatal(err)
			}
		}
		got, _ = repo.Get(ctx, p.ID)
		if got.RiotWaitUntil == nil || !got.RiotWaitUntil.Equal(now.Add(30*time.Second)) || got.RiotWaited != 2*time.Minute {
			t.Fatalf("espera = %v %v", got.RiotWaitUntil, got.RiotWaited)
		}
	})

	// Migrations 000259 e 000260: os modos tft, dota e cs2 entram no CHECK;
	// um modo qualquer não.
	t.Run("tft, dota e cs2 gravam e modo desconhecido não", func(t *testing.T) {
		sharer := newDBUser(t, db)
		for _, mode := range []Mode{ModeTFT, ModeDota, ModeCS2, "valorant"} {
			p := Palpite{
				ID: uuid.NewString(), CallID: uuid.NewString(), SharerID: sharer, OpenerID: sharer,
				Question: "Top 4?", OptionA: "Top 4", OptionB: "Fora", Mode: mode, Status: StatusOpen,
				ClosesAt: now.Add(3 * time.Minute), CreatedAt: now, RiotLabel: "Mugis#BR1", RiotPUUID: "tft-1", RiotPlatform: "br1",
			}
			err := repo.Create(ctx, p)
			t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM palpites WHERE id = $1`, p.ID) })
			if (err == nil) != mode.Automatic() {
				t.Fatalf("%s: %v", mode, err)
			}
			if !mode.Automatic() {
				continue
			}
			if got, err := repo.Get(ctx, p.ID); err != nil || got.Mode != mode || got.RiotPUUID != "tft-1" {
				t.Fatalf("%s = %+v, %v", mode, got, err)
			}
		}
	})
}

func TestRepositoryAccountDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	real, unverified, bot, guest := newDBUser(t, db), newDBUser(t, db), newDBUser(t, db), newDBUser(t, db)
	db.Exec(ctx, `UPDATE users SET email_verified_at = NULL WHERE id = $1`, unverified)
	db.Exec(ctx, `UPDATE users SET is_bot = TRUE WHERE id = $1`, bot)
	db.Exec(ctx, `UPDATE users SET is_guest = TRUE WHERE id = $1`, guest)

	if a, err := repo.Account(ctx, real); err != nil || a.IsBot || a.IsGuest || !a.EmailVerified {
		t.Fatalf("real = %+v, %v", a, err)
	}
	if a, _ := repo.Account(ctx, unverified); a.EmailVerified {
		t.Fatalf("sem e-mail = %+v", a)
	}
	if _, err := repo.Account(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	got, err := repo.RealAccounts(ctx, []string{real, unverified, bot, guest})
	if err != nil || !got[real] || got[unverified] || got[bot] || got[guest] {
		t.Fatalf("contas reais = %v, %v", got, err)
	}
}
