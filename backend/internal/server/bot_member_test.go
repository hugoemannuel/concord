package server

import (
	"context"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// Tirar o bot pede Gerenciar servidor, sem olhar o cargo dele.
func TestTirarBotPedeGerenciarServidor(t *testing.T) {
	ctx := context.Background()
	for name, tt := range map[string]struct {
		actor, bot string
		want       error
	}{
		"moderador":         {"mod", "bot", nil},
		"membro comum":      {"ana", "bot", permission.ErrMissingPermission},
		"quem não é membro": {"fora", "bot", permission.ErrNotMember},
		"bot que não está":  {"dono", "outro-bot", ErrMemberNotFound},
	} {
		m, f, recorder, _ := setupModeration()
		f.snap.WithMember("bot", "admin")
		if err := m.RemoveBot(ctx, "s1", tt.actor, tt.bot); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
		if removed := !f.snap.IsMember("bot"); removed != (tt.want == nil) || (len(recorder.events) == 1) != removed {
			t.Errorf("%s: saiu = %v, avisos = %v", name, removed, recorder.events)
		}
	}
}

func TestDBAdmitirBotNaoAvisaNinguem(t *testing.T) {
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
	owner, bot, serverID := uuid.NewString(), uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{owner, bot} {
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text, 'x')`, id, "b"+id[:12])
	}
	defer exec(`DELETE FROM users WHERE id IN ($1, $2)`, owner, bot)
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, serverID, owner)
	defer exec(`DELETE FROM servers WHERE id = $1`, serverID)

	pub := &joinRecorder{}
	s := ServerService(ServerRepository(db), pub, nil)
	refused := errors.New("servidor cheio")
	if _, err := s.AdmitBot(ctx, serverID, bot, func(context.Context, pgx.Tx, string, string) error { return refused }); !errors.Is(err, refused) {
		t.Errorf("o passo recusou: %v", err)
	}
	if member, _ := s.IsMember(ctx, serverID, bot); member {
		t.Error("recusado e mesmo assim entrou")
	}
	member, err := s.AdmitBot(ctx, serverID, bot, nil)
	if err != nil || member.UserID != bot || len(pub.joins) != 0 {
		t.Errorf("AdmitBot = %+v, %v, %d avisos", member, err, len(pub.joins))
	}
	if _, err := s.AdmitBot(ctx, serverID, bot, nil); !errors.Is(err, ErrAlreadyMember) {
		t.Errorf("de novo: %v", err)
	}
	exec(`INSERT INTO server_bans (server_id, user_id, banned_by) VALUES ($1, $2, $3)`, serverID, bot, owner)
	if _, err := s.AdmitBot(ctx, serverID, bot, nil); !errors.Is(err, ErrBanned) {
		t.Errorf("banido: %v", err)
	}
}
