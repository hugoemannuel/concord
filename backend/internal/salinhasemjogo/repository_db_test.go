package salinhasemjogo

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// dbFixture: um servidor com canal de voz e n contas, num Postgres de verdade
// (TEST_DATABASE_URL, já migrado). Apaga tudo no fim.
type dbFixture struct {
	db       *pgxpool.Pool
	repo     *Repository
	serverID string
	channel  string
	users    []string
}

func newDBFixture(t *testing.T, n int) *dbFixture {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	f := &dbFixture{db: db, repo: NewRepository(db), serverID: uuid.NewString(), channel: uuid.NewString()}
	for range n {
		id := uuid.NewString()
		f.exec(t, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8])
		f.users = append(f.users, id)
	}
	f.exec(t, `INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Toca', '', $2)`, f.serverID, f.users[0])
	f.exec(t, `INSERT INTO channels (id, server_id, name, created_by, type) VALUES ($1, $2, 'Jogatina', $3, 'voice')`, f.channel, f.serverID, f.users[0])
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, f.serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id = ANY($1)`, f.users)
		db.Close()
	})
	return f
}

func (f *dbFixture) exec(t *testing.T, sql string, args ...any) {
	t.Helper()
	if _, err := f.db.Exec(context.Background(), sql, args...); err != nil {
		t.Fatal(err)
	}
}

func (f *dbFixture) match(t *testing.T, kind Kind, size, filled int, startsAt time.Time) *Match {
	return f.matchAudience(t, kind, AudienceNetwork, size, filled, startsAt)
}

func (f *dbFixture) matchAudience(t *testing.T, kind Kind, audience Audience, size, filled int, startsAt time.Time) *Match {
	t.Helper()
	m := &Match{ID: uuid.NewString(), Kind: kind, Audience: audience, ServerID: f.serverID, ChannelID: f.channel, CreatedBy: f.users[0], Game: "Valorant", StartsAt: startsAt, TeamSize: size}
	if err := f.repo.Create(context.Background(), m, filled); err != nil {
		t.Fatal(err)
	}
	return m
}

// Vinte pessoas disputam os 2 últimos lugares: exatamente 2 ganham.
func TestClaimRaceForTheLastSeats(t *testing.T) {
	f := newDBFixture(t, 21)
	m := f.match(t, KindVagas, 5, 2, time.Now().Add(time.Hour))
	ctx := context.Background()
	var mu sync.Mutex
	won, full := 0, 0
	var wg sync.WaitGroup
	for _, u := range f.users[1:] {
		wg.Add(1)
		go func(u string) {
			defer wg.Done()
			_, err := f.repo.Claim(ctx, m.ID, SideA, u)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				won++
			case errors.Is(err, ErrFull):
				full++
			default:
				t.Errorf("erro inesperado: %v", err)
			}
		}(u)
	}
	wg.Wait()
	if won != 2 || full != 18 {
		t.Fatalf("ganharam %d, sem lugar %d; queria 2 e 18", won, full)
	}
}

func TestClaimReleaseAndViews(t *testing.T) {
	f := newDBFixture(t, 3)
	ctx := context.Background()
	m := f.match(t, KindVagas, 3, 0, time.Now().Add(time.Hour))
	bia := f.users[1]
	if _, err := f.repo.Claim(ctx, m.ID, SideA, bia); err != nil {
		t.Fatal(err)
	}
	if _, err := f.repo.Claim(ctx, m.ID, SideA, bia); !errors.Is(err, ErrAlreadyIn) {
		t.Fatalf("de novo: err = %v, want ErrAlreadyIn", err)
	}
	pass := uuid.NewString()
	if err := f.repo.SetPass(ctx, m.ID, bia, pass); err != nil {
		t.Fatal(err)
	}
	views, err := f.repo.Views(ctx, []Match{*m})
	if err != nil || len(views) != 1 || views[0].Server.Name != "Toca" || views[0].ChannelName != "Jogatina" || len(views[0].Seats) != 3 {
		t.Fatalf("views = %+v, err = %v", views, err)
	}
	mine, err := f.repo.ListMine(ctx, bia, time.Now())
	if err != nil || len(mine) != 1 {
		t.Fatalf("minhas = %v, err = %v", mine, err)
	}
	seat, err := f.repo.Release(ctx, m.ID, bia)
	if err != nil || seat.GuestPassID == nil || *seat.GuestPassID != pass {
		t.Fatalf("soltar = %+v, err = %v (devolve o acesso para encerrar)", seat, err)
	}
	if _, err := f.repo.Release(ctx, m.ID, bia); !errors.Is(err, ErrNotFound) {
		t.Fatalf("soltar sem lugar: err = %v", err)
	}
}

func TestDuelChallengerAndCancel(t *testing.T) {
	f := newDBFixture(t, 3)
	ctx := context.Background()
	m := f.match(t, KindDuelo, 2, 0, time.Now().Add(time.Hour))
	other := uuid.NewString()
	f.exec(t, `INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Clã', '', $2)`, other, f.users[1])
	t.Cleanup(func() { f.db.Exec(context.Background(), `DELETE FROM servers WHERE id = $1`, other) })

	if ok, err := f.repo.SetChallenger(ctx, m.ID, other); !ok || err != nil {
		t.Fatalf("aceitar: %v %v", ok, err)
	}
	if ok, _ := f.repo.SetChallenger(ctx, m.ID, other); ok {
		t.Fatal("só um servidor aceita")
	}
	if _, err := f.repo.Claim(ctx, m.ID, SideB, f.users[1]); err != nil {
		t.Fatal(err)
	}
	freed, err := f.repo.ClearChallenger(ctx, m.ID)
	if err != nil || len(freed) != 1 || *freed[0].UserID != f.users[1] {
		t.Fatalf("desfazer = %+v, err = %v", freed, err)
	}
	if _, err := f.repo.Claim(ctx, m.ID, SideB, f.users[2]); err != nil {
		t.Fatal(err)
	}
	taken, err := f.repo.Cancel(ctx, m.ID)
	if err != nil || len(taken) != 2 {
		t.Fatalf("cancelar = %+v, err = %v (criador + quem pegou)", taken, err)
	}
	if _, err := f.repo.Cancel(ctx, m.ID); !errors.Is(err, ErrGone) {
		t.Fatalf("cancelar de novo: %v", err)
	}
}

func TestListOpenHidesOptedOutAndBanned(t *testing.T) {
	f := newDBFixture(t, 2)
	ctx := context.Background()
	now := time.Now()
	f.match(t, KindVagas, 3, 0, now.Add(time.Hour))
	f.match(t, KindVagas, 3, 0, now.Add(-time.Hour)) // já começou: fora do painel
	viewer := f.users[1]
	count := func() int {
		list, err := f.repo.ListOpen(ctx, viewer, KindVagas, now)
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		for _, m := range list {
			if m.ServerID == f.serverID {
				n++
			}
		}
		return n
	}
	if got := count(); got != 1 {
		t.Fatalf("abertas = %d, want 1", got)
	}
	f.exec(t, `INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, f.serverID, viewer, f.users[0])
	if got := count(); got != 0 {
		t.Fatalf("banido vê %d", got)
	}
	f.exec(t, `DELETE FROM server_bans WHERE server_id = $1`, f.serverID)
	if err := f.repo.SetOptIn(ctx, f.serverID, false); err != nil {
		t.Fatal(err)
	}
	if got := count(); got != 0 {
		t.Fatalf("servidor fora mostra %d", got)
	}
	if on, _ := f.repo.OptIn(ctx, f.serverID); on {
		t.Fatal("a opção tinha que estar desligada")
	}
}

func TestInternalMatchesAreOnlyReturnedByServerList(t *testing.T) {
	f := newDBFixture(t, 2)
	ctx := context.Background()
	now := time.Now()
	network := f.match(t, KindVagas, 3, 0, now.Add(time.Hour))
	internal := f.matchAudience(t, KindVagas, AudienceServer, 3, 0, now.Add(2*time.Hour))

	global, err := f.repo.ListOpen(ctx, f.users[1], KindVagas, now)
	if err != nil || len(global) != 1 || global[0].ID != network.ID {
		t.Fatalf("lista da rede = %v, %v", global, err)
	}
	local, err := f.repo.ListServer(ctx, f.serverID, now)
	if err != nil || len(local) != 1 || local[0].ID != internal.ID {
		t.Fatalf("lista interna = %v, %v", local, err)
	}
	open, err := f.repo.OpenOfServer(ctx, f.serverID)
	if err != nil || len(open) != 1 || open[0] != network.ID {
		t.Fatalf("partidas encerradas ao sair da rede = %v, %v", open, err)
	}
}

func TestEndDueOnlyAfterThreeHours(t *testing.T) {
	f := newDBFixture(t, 1)
	ctx := context.Background()
	now := time.Now()
	early := f.match(t, KindVagas, 2, 0, now.Add(-2*time.Hour))
	late := f.match(t, KindVagas, 2, 0, now.Add(-4*time.Hour))
	if _, err := f.repo.EndDue(ctx, now); err != nil {
		t.Fatal(err)
	}
	a, _, _ := f.repo.Get(ctx, early.ID)
	b, _, _ := f.repo.Get(ctx, late.ID)
	if a.Status != statusOpen || b.Status != statusEnded {
		t.Fatalf("2h atrás = %s (open), 4h atrás = %s (ended)", a.Status, b.Status)
	}
	if n, _ := f.repo.CountOpenBy(ctx, f.users[0], now); n != 0 {
		t.Fatalf("abertas futuras = %d", n)
	}
	if ids, _ := f.repo.OpenOfServer(ctx, f.serverID); len(ids) != 1 {
		t.Fatalf("abertas do servidor = %v", ids)
	}
}

// O canal dos posts, os servidores que recebem convite, a origem e o lembrete.
func TestPostsAndRemindersInDB(t *testing.T) {
	f := newDBFixture(t, 1)
	ctx := context.Background()
	text := uuid.NewString()
	f.exec(t, `INSERT INTO channels (id, server_id, name, created_by, type) VALUES ($1, $2, 'geral', $3, 'text')`, text, f.serverID, f.users[0])

	if ch, err := f.repo.PostChannel(ctx, f.serverID); err != nil || ch != nil {
		t.Fatalf("padrão = %v, %v", ch, err)
	}
	if err := f.repo.SetPostChannel(ctx, f.serverID, &text); err != nil {
		t.Fatal(err)
	}
	if ch, _ := f.repo.PostChannel(ctx, f.serverID); ch == nil || *ch != text {
		t.Fatalf("canal = %v", ch)
	}
	if _, err := f.repo.PostChannel(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("servidor que não existe = %v", err)
	}
	targets, err := f.repo.PostTargets(ctx, uuid.NewString())
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, tg := range targets {
		found = found || (tg.ServerID == f.serverID && tg.ChannelID != nil && *tg.ChannelID == text)
	}
	if !found {
		t.Fatal("o servidor participante não recebeu convite")
	}
	if others, _ := f.repo.PostTargets(ctx, f.serverID); len(others) > 0 {
		for _, tg := range others {
			if tg.ServerID == f.serverID {
				t.Fatal("o próprio servidor não recebe convite")
			}
		}
	}
	if name, err := f.repo.UserName(ctx, f.users[0]); err != nil || name == "" {
		t.Fatalf("nome = %q, %v", name, err)
	}

	now := time.Now()
	soon := &Match{ID: uuid.NewString(), Kind: KindVagas, ServerID: f.serverID, ChannelID: f.channel, CreatedBy: f.users[0], Game: "CS2", StartsAt: now.Add(5 * time.Minute), TeamSize: 2, Origin: "https://salinha.app"}
	if err := f.repo.Create(ctx, soon, 0); err != nil {
		t.Fatal(err)
	}
	f.match(t, KindVagas, 2, 0, now.Add(time.Hour))
	got, _, _ := f.repo.Get(ctx, soon.ID)
	if got.Origin != "https://salinha.app" {
		t.Fatalf("origem = %q", got.Origin)
	}
	ids, err := f.repo.DueReminders(ctx, now, 10*time.Minute)
	if err != nil || len(ids) != 1 || ids[0] != soon.ID {
		t.Fatalf("lembretes = %v, %v", ids, err)
	}
	if again, _ := f.repo.DueReminders(ctx, now, 10*time.Minute); len(again) != 0 {
		t.Fatalf("lembrete repetido = %v", again)
	}
}
