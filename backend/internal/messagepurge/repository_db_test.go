package messagepurge

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/database"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável e já migrado).

type fx struct {
	t   *testing.T
	db  *pgxpool.Pool
	ctx context.Context
}

func newFx(t *testing.T) fx {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	return fx{t: t, db: db, ctx: context.Background()}
}

func (f fx) exec(sql string, args ...any) {
	f.t.Helper()
	if _, err := f.db.Exec(f.ctx, sql, args...); err != nil {
		f.t.Fatalf("%s: %v", sql, err)
	}
}

func (f fx) user(name string) string {
	f.t.Helper()
	id := uuid.NewString()
	u := name + id[:8]
	f.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $3::text, $2::text || '@ex.com', 'x')`, id, u, name)
	f.t.Cleanup(func() { f.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (f fx) server(name, owner string, members ...string) string {
	f.t.Helper()
	id := uuid.NewString()
	f.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, $2, $3)`, id, name, owner)
	f.t.Cleanup(func() { f.db.Exec(context.Background(), `DELETE FROM servers WHERE id = $1`, id) })
	for _, m := range append([]string{owner}, members...) {
		f.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, id, m)
	}
	return id
}

func (f fx) channel(serverID, creator string, system bool) string {
	f.t.Helper()
	id := uuid.NewString()
	if system {
		// Só cabe um canal de sistema por servidor: usa o que já existir.
		var existing string
		if err := f.db.QueryRow(f.ctx, `SELECT id::text FROM channels WHERE server_id = $1 AND is_system`, serverID).Scan(&existing); err == nil {
			return existing
		}
	}
	f.exec(`INSERT INTO channels (id, server_id, name, created_by, is_system) VALUES ($1, $2, $3, $4, $5)`, id, serverID, "c-"+id[:8], creator, system)
	return id
}

func (f fx) dm(a, b string) string {
	f.t.Helper()
	id := uuid.NewString()
	lo, hi := a, b
	if hi < lo {
		lo, hi = hi, lo
	}
	f.exec(`INSERT INTO conversations (id, user_a_id, user_b_id, type) VALUES ($1, $2, $3, 'dm')`, id, lo, hi)
	f.exec(`INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3)`, id, a, b)
	return id
}

func (f fx) group(name string, members ...string) string {
	f.t.Helper()
	id := uuid.NewString()
	f.exec(`INSERT INTO conversations (id, type, name, owner_id) VALUES ($1, 'group', $2, $3)`, id, name, members[0])
	f.t.Cleanup(func() { f.db.Exec(context.Background(), `DELETE FROM conversations WHERE id = $1`, id) })
	for _, m := range members {
		f.exec(`INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2)`, id, m)
	}
	return id
}

func (f fx) chanMsg(author, channelID string, age time.Duration) string {
	f.t.Helper()
	id := uuid.NewString()
	f.exec(`INSERT INTO messages (id, author_id, channel_id, content, created_at) VALUES ($1, $2, $3, 'x', $4)`, id, author, channelID, time.Now().Add(-age))
	return id
}

func (f fx) convMsg(author, convID string, age time.Duration) string {
	f.t.Helper()
	id := uuid.NewString()
	f.exec(`INSERT INTO messages (id, author_id, conversation_id, content, created_at) VALUES ($1, $2, $3, 'x', $4)`, id, author, convID, time.Now().Add(-age))
	return id
}

func (f fx) marked(id string) bool {
	f.t.Helper()
	var ok bool
	if err := f.db.QueryRow(f.ctx, `SELECT expires_at IS NOT DISTINCT FROM $2 FROM messages WHERE id = $1`, id, message.PurgeMark).Scan(&ok); err != nil {
		f.t.Fatal(err)
	}
	return ok
}

// world: A e B; S1 (A membro, com canal normal e de sistema); S2 (A saiu);
// DM A-B; grupo A-B-C. Mensagens de A e B de 2 h e de 10 dias.
type world struct {
	fx
	a, b, s1, s2, sys1, ch1, ch2, dm, grp string
	aS1Old, aS1New, aSys, aS2, aDM, aGrp, bS1, bDM string
	aTemp                                         string
}

func newWorld(t *testing.T) world {
	f := newFx(t)
	w := world{fx: f}
	w.a, w.b = f.user("Ana"), f.user("Bia")
	c := f.user("Caio")
	w.s1 = f.server("Salinha", w.b, w.a)
	w.s2 = f.server("Antigo", w.b)
	w.ch1 = f.channel(w.s1, w.b, false)
	w.sys1 = f.channel(w.s1, w.b, true)
	w.ch2 = f.channel(w.s2, w.b, false)
	w.dm = f.dm(w.a, w.b)
	w.grp = f.group("Turma", w.a, w.b, c)

	w.aS1Old = f.chanMsg(w.a, w.ch1, 10*24*time.Hour)
	w.aS1New = f.chanMsg(w.a, w.ch1, 2*time.Hour)
	w.aSys = f.chanMsg(w.a, w.sys1, time.Hour)
	w.aS2 = f.chanMsg(w.a, w.ch2, 2*time.Hour)
	w.aDM = f.convMsg(w.a, w.dm, 2*time.Hour)
	w.aGrp = f.convMsg(w.a, w.grp, 10*24*time.Hour)
	w.bS1 = f.chanMsg(w.b, w.ch1, time.Hour)
	w.bDM = f.convMsg(w.b, w.dm, time.Hour)
	// Temporária comum de A, vencida e ainda não apagada.
	w.aTemp = uuid.NewString()
	f.exec(`INSERT INTO messages (id, author_id, conversation_id, content, expires_at) VALUES ($1, $2, $3, 'x', now() - interval '1 minute')`, w.aTemp, w.a, w.dm)
	return w
}

func TestCountPorAlcance(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	now := time.Now()
	casos := []struct {
		nome  string
		scope Scope
		want  int
	}{
		{"tudo", Scope{Where: WhereAll, Since: SinceAll}, 5},
		{"todas as DMs", Scope{Where: WhereDMs, Since: SinceAll}, 2},
		{"uma DM", Scope{Where: WhereDM, TargetID: w.dm, Since: SinceAll}, 1},
		{"um servidor, sem o canal de sistema", Scope{Where: WhereServer, TargetID: w.s1, Since: SinceAll}, 2},
		{"um servidor, 24 horas", Scope{Where: WhereServer, TargetID: w.s1, Since: Since24h}, 1},
		{"tudo, 7 dias", Scope{Where: WhereAll, Since: Since7d}, 3},
	}
	for _, c := range casos {
		got, err := repo.Count(w.ctx, w.a, c.scope, now)
		if err != nil {
			t.Fatal(err)
		}
		if got != c.want {
			t.Errorf("%s: %d, want %d", c.nome, got, c.want)
		}
	}
}

func TestMarkSoMarcaAlcance(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	extra := w.chanMsg(w.a, w.ch2, time.Hour)
	extra2 := w.chanMsg(w.a, w.ch2, time.Hour)

	res, err := repo.Mark(w.ctx, w.a, Scope{Where: WhereServer, TargetID: w.s2, Since: SinceAll}, time.Now(), 2)
	if err != nil {
		t.Fatal(err)
	}
	if res.Total != 3 || len(res.PerServer) != 1 || res.PerServer[w.s2] != 3 {
		t.Fatalf("resultado = %+v, want 3 em S2", res)
	}
	for _, id := range []string{w.aS2, extra, extra2} {
		if !w.marked(id) {
			t.Errorf("%s deveria estar marcada", id)
		}
	}
	for _, id := range []string{w.aS1Old, w.aS1New, w.aSys, w.aDM, w.aGrp, w.bS1, w.bDM} {
		if w.marked(id) {
			t.Errorf("%s não deveria estar marcada", id)
		}
	}
}

func TestMarkPorServidorEmTudo(t *testing.T) {
	w := newWorld(t)
	res, err := NewRepository(w.db).Mark(w.ctx, w.a, Scope{Where: WhereAll, Since: SinceAll}, time.Now(), 5000)
	if err != nil {
		t.Fatal(err)
	}
	if res.Total != 5 || res.PerServer[w.s1] != 2 || res.PerServer[w.s2] != 1 || len(res.PerServer) != 2 {
		t.Fatalf("resultado = %+v, want total 5, S1=2, S2=1 (DMs fora do mapa)", res)
	}
	if w.marked(w.aSys) || w.marked(w.aTemp) {
		t.Fatal("canal de sistema e temporária vencida ficam como estão")
	}
}

func TestMarkComLimpezaEmAndamento(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	sc := Scope{Where: WhereDMs, Since: SinceAll}
	if _, err := repo.Mark(w.ctx, w.a, sc, time.Now(), 5000); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.Mark(w.ctx, w.a, Scope{Where: WhereAll, Since: SinceAll}, time.Now(), 5000); !errors.Is(err, ErrRunning) {
		t.Fatalf("segundo Mark = %v, want ErrRunning", err)
	}
}

func TestMarkConcorrente(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	var wg sync.WaitGroup
	errs := make([]error, 2)
	for i := range errs {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			_, errs[i] = repo.Mark(w.ctx, w.a, Scope{Where: WhereAll, Since: SinceAll}, time.Now(), 5000)
		}(i)
	}
	wg.Wait()
	running := 0
	for _, err := range errs {
		if errors.Is(err, ErrRunning) {
			running++
		} else if err != nil {
			t.Fatal(err)
		}
	}
	if running != 1 {
		t.Fatalf("erros = %v, want exatamente um ErrRunning", errs)
	}
}

func TestRemainingIgnoraTemporariaVencida(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	if n, err := repo.Remaining(w.ctx, w.a); err != nil || n != 0 {
		t.Fatalf("antes da limpeza: %d, %v; want 0", n, err)
	}
	if _, err := repo.Mark(w.ctx, w.a, Scope{Where: WhereDMs, Since: SinceAll}, time.Now(), 5000); err != nil {
		t.Fatal(err)
	}
	if n, err := repo.Remaining(w.ctx, w.a); err != nil || n != 2 {
		t.Fatalf("depois de marcar: %d, %v; want 2", n, err)
	}
}

func TestTargets(t *testing.T) {
	w := newWorld(t)
	// Servidor só com mensagem de A no canal de sistema: não aparece.
	s3 := w.server("SoSistema", w.b, w.a)
	w.chanMsg(w.a, w.channel(s3, w.b, true), time.Hour)

	got, err := NewRepository(w.db).Targets(w.ctx, w.a, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	servers := map[string]Target{}
	for _, s := range got.Servers {
		servers[s.ID] = s
	}
	if len(servers) != 2 || servers[w.s1].Left || !servers[w.s2].Left || servers[w.s1].Name != "Salinha" {
		t.Fatalf("servidores = %+v, want S1 (membro) e S2 (saiu)", got.Servers)
	}
	dms := map[string]Target{}
	for _, d := range got.DMs {
		dms[d.ID] = d
	}
	if len(dms) != 2 || dms[w.dm].Name != "Bia" || dms[w.dm].IsGroup || !dms[w.grp].IsGroup || dms[w.grp].Name != "Turma" {
		t.Fatalf("DMs = %+v, want DM com Bia e o grupo Turma", got.DMs)
	}
}
