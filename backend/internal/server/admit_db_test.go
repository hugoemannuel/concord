package server

import (
	"context"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type joinRecorder struct {
	EventPublisher
	joins []MemberJoinEvent
}

func (r *joinRecorder) PublishMemberJoin(e MemberJoinEvent) { r.joins = append(r.joins, e) }

// Num Postgres de verdade (TEST_DATABASE_URL, já migrado): Admit é a entrada
// de membro comum a convite, link e pedido de entrada.
func TestAdmitDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	owner, guest, banned, serverID := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{owner, guest, banned} {
		name := "u" + id[:8]
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2, $3)`, owner, guest, banned)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, owner)
	exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, owner)
	exec(`INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, serverID, banned, owner)

	pub := &joinRecorder{}
	s := ServerService(ServerRepository(db), pub, nil)
	var hooked []string
	s.OnMemberJoined(func(_ context.Context, _ string, m ServerMember) { hooked = append(hooked, m.UserID) })

	if err := s.Admit(ctx, serverID, banned); !errors.Is(err, ErrBanned) {
		t.Fatalf("banido: err = %v, quer ErrBanned", err)
	}
	if err := s.Admit(ctx, serverID, owner); !errors.Is(err, ErrAlreadyMember) {
		t.Fatalf("membro: err = %v, quer ErrAlreadyMember", err)
	}
	if err := s.Admit(ctx, serverID, guest); err != nil {
		t.Fatalf("entrar: %v", err)
	}
	if len(pub.joins) != 1 || pub.joins[0].Member.UserID != guest {
		t.Fatalf("eventos de entrada = %+v, quer um do convidado", pub.joins)
	}
	if len(hooked) != 1 || hooked[0] != guest {
		t.Fatalf("hook de entrada = %v, quer [%s]", hooked, guest)
	}
}

// AcceptInvite passa pelo Admit: só o convidado aceita, uma vez.
func TestAcceptInviteDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	owner, guest, serverID := uuid.NewString(), uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{owner, guest} {
		name := "u" + id[:8]
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2)`, owner, guest)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, owner)
	exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, owner)

	pub := &joinRecorder{}
	s := ServerService(ServerRepository(db), pub, nil)
	if err := s.InviteUser(ctx, serverID, owner, guest); err != nil {
		t.Fatal(err)
	}
	invite, err := s.FindPendingInvite(ctx, serverID, guest)
	if err != nil {
		t.Fatal(err)
	}

	if err := s.AcceptInvite(ctx, uuid.NewString(), guest); !errors.Is(err, ErrInviteNotFound) {
		t.Fatalf("convite inexistente: err = %v", err)
	}
	if err := s.AcceptInvite(ctx, invite.ID, owner); !errors.Is(err, ErrNotInvitee) {
		t.Fatalf("outra pessoa aceitando: err = %v", err)
	}
	if err := s.AcceptInvite(ctx, invite.ID, guest); err != nil {
		t.Fatalf("aceitar: %v", err)
	}
	if member, _ := s.IsMember(ctx, serverID, guest); !member || len(pub.joins) != 1 {
		t.Fatalf("membro = %v, eventos = %d; quer membro e 1 evento", member, len(pub.joins))
	}
	if err := s.AcceptInvite(ctx, invite.ID, guest); !errors.Is(err, ErrInviteNotPending) {
		t.Fatalf("aceitar de novo: err = %v", err)
	}
}

// O passo da entrada roda na transação que grava o membro: se ele falha, ninguém entra.
func TestAdmitPassoDaEntradaDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	owner, serverID := uuid.NewString(), uuid.NewString()
	for _, step := range []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, []any{owner, "u" + owner[:8]}},
		{`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, []any{serverID, owner}},
	} {
		if _, err := db.Exec(ctx, step.sql, step.args...); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, owner)
	})
	s := ServerService(ServerRepository(db), nil, nil)
	boom := errors.New("passo falhou")
	s.SetJoinStep(func(context.Context, pgx.Tx, string, string) error { return boom })
	if err := s.Admit(ctx, serverID, owner); !errors.Is(err, boom) {
		t.Fatalf("Admit = %v, quer o erro do passo", err)
	}
	if in, _ := s.IsMember(ctx, serverID, owner); in {
		t.Error("o passo falhou: a pessoa não devia ter entrado")
	}
	s.SetJoinStep(func(ctx context.Context, tx pgx.Tx, server, user string) error {
		var n int
		return tx.QueryRow(ctx, `SELECT 1 FROM server_members WHERE server_id = $1 AND user_id = $2`, server, user).Scan(&n)
	})
	if err := s.Admit(ctx, serverID, owner); err != nil {
		t.Fatalf("o passo vê o membro já gravado: %v", err)
	}
}
