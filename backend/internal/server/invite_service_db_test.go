package server

import (
	"context"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// fakeLinks: um link próprio ou convite com validade em memória.
type fakeLinks struct {
	target   InviteTarget
	err      error
	spendErr error
	inUse    []bool // resposta de cada CodeInUse, na ordem
	spent    int
}

func (f *fakeLinks) Resolve(context.Context, string) (InviteTarget, error) { return f.target, f.err }

func (f *fakeLinks) Spend(context.Context, pgx.Tx, string) error {
	f.spent++
	return f.spendErr
}

func (f *fakeLinks) CodeInUse(context.Context, string) (bool, error) {
	if len(f.inUse) == 0 {
		return false, nil
	}
	used := f.inUse[0]
	f.inUse = f.inUse[1:]
	return used, nil
}

// inviteFixture: um servidor com o dono, e a ana de fora (Postgres de verdade).
func inviteFixture(t *testing.T) (db *pgxpool.Pool, s *Service, serverID, dono, ana string) {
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
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	serverID, dono, ana = uuid.NewString(), uuid.NewString(), uuid.NewString()
	for _, id := range []string{dono, ana} {
		if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8]); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := db.Exec(ctx, `INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, dono); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, dono); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2)`, dono, ana)
	})
	return db, ServerService(ServerRepository(db), nil, nil), serverID, dono, ana
}

func TestConviteDiretoDB(t *testing.T) {
	ctx := context.Background()
	_, s, serverID, dono, ana := inviteFixture(t)
	convida := func() string {
		t.Helper()
		if err := s.InviteUser(ctx, serverID, dono, ana); err != nil {
			t.Fatal(err)
		}
		pending, err := s.FindPendingInvite(ctx, serverID, ana)
		if err != nil {
			t.Fatal(err)
		}
		return pending.ID
	}
	id := convida()
	mine, err := s.ListInvitesByInvitee(ctx, ana)
	if err != nil || len(mine) != 1 || mine[0].ID != id {
		t.Fatalf("convites da ana = %+v, %v", mine, err)
	}
	ofServer, err := s.ListInvitesByServer(ctx, serverID)
	if err != nil || len(ofServer) != 1 || ofServer[0].InviteeID != ana {
		t.Fatalf("convites do servidor = %+v, %v", ofServer, err)
	}
	for nome, c := range map[string]struct {
		id, quem string
		quer     error
	}{
		"não existe":     {uuid.NewString(), ana, ErrInviteNotFound},
		"de outra gente": {id, dono, ErrNotInvitee},
	} {
		if err := s.DeclineInvite(ctx, c.id, c.quem); !errors.Is(err, c.quer) {
			t.Errorf("recusar %s: %v, quer %v", nome, err, c.quer)
		}
	}
	if err := s.DeclineInvite(ctx, id, ana); err != nil {
		t.Fatal(err)
	}
	if err := s.DeclineInvite(ctx, id, ana); !errors.Is(err, ErrInviteNotPending) {
		t.Errorf("recusar de novo: %v", err)
	}
	if err := s.AcceptInvite(ctx, convida(), ana); err != nil {
		t.Fatal(err)
	}
	if in, _ := s.IsMember(ctx, serverID, ana); !in {
		t.Error("aceitou e não entrou")
	}
	if none, err := s.ListInvitesByInvitee(ctx, dono); err != nil || none == nil || len(none) != 0 {
		t.Errorf("sem convite = %v, %v; quer lista vazia", none, err)
	}
}

func TestInviteCodeDB(t *testing.T) {
	ctx := context.Background()
	_, s, serverID, dono, ana := inviteFixture(t)
	if _, err := s.InviteCode(ctx, serverID, ana); !errors.Is(err, ErrNotServerMember) {
		t.Errorf("de fora: %v", err)
	}
	// Sorteou um código que já é link próprio de alguém: tenta outro.
	links := &fakeLinks{inUse: []bool{true, false}}
	s.SetInviteLinks(links)
	code, err := s.InviteCode(ctx, serverID, dono)
	if err != nil || len(code) != inviteCodeLength || len(links.inUse) != 0 {
		t.Fatalf("código = %q, %v", code, err)
	}
	if again, _ := s.InviteCode(ctx, serverID, dono); again != code {
		t.Errorf("mudou sozinho: %q, era %q", again, code)
	}
	links.inUse = []bool{true, true, true}
	if _, err := s.RotateInviteCode(ctx, serverID); err == nil {
		t.Error("nenhum código livre: quer erro")
	}
}

// O convite que falha só passa em silêncio para quem já está no servidor.
func TestEntrarPorConviteComValidadeDB(t *testing.T) {
	ctx := context.Background()
	db, s, serverID, dono, ana := inviteFixture(t)
	target := InviteTarget{ServerID: serverID, LinkID: "l1"}
	links := &fakeLinks{target: target, spendErr: ErrInviteExhausted}
	s.SetInviteLinks(links)

	if _, err := s.JoinByCode(ctx, "TURMA", ana); !errors.Is(err, ErrInviteExhausted) {
		t.Errorf("sem uso sobrando: %v", err)
	}
	if in, _ := s.IsMember(ctx, serverID, ana); in {
		t.Fatal("entrou sem gastar uso")
	}
	if srv, err := s.JoinByCode(ctx, "TURMA", dono); err != nil || srv.ID != serverID || links.spent != 1 {
		t.Errorf("já membro: %v, %d gastos", err, links.spent)
	}
	links.err = ErrInviteExpired
	if _, err := s.JoinByCode(ctx, "TURMA", dono); err != nil {
		t.Errorf("vencido, mas já membro: %v", err)
	}
	if _, err := s.JoinByCode(ctx, "TURMA", ana); !errors.Is(err, ErrInviteExpired) {
		t.Errorf("vencido: %v", err)
	}
	*links = fakeLinks{err: ErrInvalidCode}
	if _, err := s.JoinByCode(ctx, "TURMA", dono); !errors.Is(err, ErrInvalidCode) {
		t.Errorf("não existe: %v", err)
	}
	*links = fakeLinks{target: target}
	if _, err := db.Exec(ctx, `INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, serverID, ana, dono); err != nil {
		t.Fatal(err)
	}
	if _, err := s.JoinByCode(ctx, "TURMA", ana); !errors.Is(err, ErrBanned) || links.spent != 0 {
		t.Errorf("banida: %v, %d gastos", err, links.spent)
	}
}
