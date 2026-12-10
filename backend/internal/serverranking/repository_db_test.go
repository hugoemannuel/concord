package serverranking

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Testes num Postgres de verdade (TEST_DATABASE_URL, banco descartável já
// migrado). O banco é compartilhado com outros pacotes: os servidores daqui
// ganham XP enorme (topXP) para ficar no topo e as checagens olham só para eles.
const topXP = int64(1_000_000_000_000)

type rankWorld struct {
	t   *testing.T
	db  *pgxpool.Pool
	ctx context.Context
}

func newRankWorld(t *testing.T) *rankWorld {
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
	t.Cleanup(db.Close)
	var ok bool
	if err := db.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM information_schema.columns
		WHERE table_name = 'servers' AND column_name = 'show_in_ranking')`).Scan(&ok); err != nil || !ok {
		t.Skip("banco sem a migration 000242 (rode as migrations antes)")
	}
	return &rankWorld{t: t, db: db, ctx: ctx}
}

func (w *rankWorld) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(w.ctx, sql, args...); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
}

func (w *rankWorld) user(bot bool) string {
	w.t.Helper()
	id := uuid.NewString()
	name := "sr" + strings.ReplaceAll(id, "-", "")[:12]
	w.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3)`, id, name, bot)
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// server cria um servidor com xp e updated_at (segundos atrás) e devolve o id.
func (w *rankWorld) server(name string, xp int64, secondsAgo int) string {
	w.t.Helper()
	id := uuid.NewString()
	owner := w.user(false)
	w.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, $2, $3)`, id, name, owner)
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM servers WHERE id = $1`, id) })
	w.exec(`INSERT INTO server_levels (server_id, xp, level, updated_at)
		VALUES ($1, $2, 1, NOW() - make_interval(secs => $3))
		ON CONFLICT (server_id) DO UPDATE SET xp = EXCLUDED.xp, updated_at = EXCLUDED.updated_at`, id, xp, secondsAgo)
	return id
}

func (w *rankWorld) member(serverID, userID string) {
	w.t.Helper()
	w.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, userID)
}

func (w *rankWorld) top() []Entry {
	w.t.Helper()
	got, err := NewRepository(w.db).TopServers(w.ctx, MaxLimit)
	if err != nil {
		w.t.Fatal(err)
	}
	return got
}

func only(entries []Entry, ids ...string) []Entry {
	want := map[string]bool{}
	for _, id := range ids {
		want[id] = true
	}
	var out []Entry
	for _, e := range entries {
		if want[e.ServerID] {
			out = append(out, e)
		}
	}
	return out
}

func TestTopServersOrdemEDesempate(t *testing.T) {
	w := newRankWorld(t)
	a := w.server("A", topXP+500, 10)
	b := w.server("B", topXP+500, 100) // mesmo XP, chegou antes
	c := w.server("C", 0, 0)

	got := only(w.top(), a, b, c)
	if len(got) != 2 || got[0].ServerID != b || got[1].ServerID != a {
		t.Fatalf("ordem = %+v, quer [B, A] e C fora", got)
	}
	if got[0].Name != "B" || got[0].XP != topXP+500 {
		t.Errorf("linha = %+v", got[0])
	}
}

func TestTopServersContaMembrosSemBot(t *testing.T) {
	w := newRankWorld(t)
	s := w.server("S", topXP+400, 0)
	w.member(s, w.user(false))
	w.member(s, w.user(false))
	w.member(s, w.user(true))

	got := only(w.top(), s)
	if len(got) != 1 || got[0].MemberCount != 2 {
		t.Fatalf("membros = %+v, quer 2", got)
	}
}

func TestTopServersTrazShow(t *testing.T) {
	w := newRankWorld(t)
	vis := w.server("V", topXP+300, 0)
	oc := w.server("O", topXP+299, 0)
	w.exec(`UPDATE servers SET show_in_ranking = FALSE WHERE id = $1`, oc)

	got := only(w.top(), vis, oc)
	if len(got) != 2 || !got[0].show || got[1].show {
		t.Fatalf("show = %+v, quer [true, false]", got)
	}
}

func TestMineOfPosicoes(t *testing.T) {
	w := newRankWorld(t)
	a := w.server("A", topXP+200, 0)
	b := w.server("B", topXP+100, 0)
	_ = a
	ana := w.user(false)
	w.member(b, ana)

	mine, err := NewRepository(w.db).MineOf(w.ctx, ana)
	if err != nil {
		t.Fatal(err)
	}
	if len(mine) != 1 || mine[0].ServerID != b || mine[0].Name != "B" {
		t.Fatalf("mine = %+v", mine)
	}
	var want int
	for i, e := range w.top() {
		if e.ServerID == b {
			want = i + 1
		}
	}
	if mine[0].Position != want || mine[0].XP != topXP+100 {
		t.Errorf("posição = %d, quer %d (a mesma do top)", mine[0].Position, want)
	}

	sozinha, err := NewRepository(w.db).MineOf(w.ctx, w.user(false))
	if err != nil || len(sozinha) != 0 {
		t.Errorf("sem servidor: %+v, %v", sozinha, err)
	}
}

func TestMembersAmong(t *testing.T) {
	w := newRankWorld(t)
	a := w.server("A", 1, 0)
	b := w.server("B", 1, 0)
	ana := w.user(false)
	w.member(a, ana)

	got, err := NewRepository(w.db).MembersAmong(w.ctx, ana, []string{a, b, uuid.NewString()})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || !got[a] {
		t.Fatalf("membros = %v, quer só A", got)
	}
}

func TestSetShowInRankingDevolveAnterior(t *testing.T) {
	w := newRankWorld(t)
	s := w.server("S", 1, 0)
	repo := NewRepository(w.db)

	before, name, err := repo.SetShowInRanking(w.ctx, s, false)
	if err != nil || !before || name != "S" {
		t.Fatalf("antes = %v, nome = %q, %v; quer true e S", before, name, err)
	}
	show, err := repo.ShowInRanking(w.ctx, s)
	if err != nil || show {
		t.Fatalf("show = %v, %v; quer false", show, err)
	}
	if _, err := repo.ShowInRanking(w.ctx, uuid.NewString()); !errors.Is(err, ErrServerNotFound) {
		t.Errorf("inexistente: err = %v", err)
	}
	if _, _, err := repo.SetShowInRanking(w.ctx, uuid.NewString(), true); !errors.Is(err, ErrServerNotFound) {
		t.Errorf("set inexistente: err = %v", err)
	}
}
