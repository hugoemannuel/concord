package birthday

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável já migrado): com o
// #avisos de canal principal apagado (ADR 0141), o aniversário vai para o canal de
// texto mais antigo; sem nenhum canal de texto, não vai para lugar nenhum.
func TestTargetsWithoutTheNoticesChannel(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	ctx := context.Background()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatalf("%s: %v", sql, err)
		}
	}
	owner, server, general, notices := uuid.NewString(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	t.Cleanup(func() {
		_, _ = db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, server)
		_, _ = db.Exec(ctx, `DELETE FROM users WHERE id = $1`, owner)
	})
	exec(`INSERT INTO users (id, username, display_name, email, password_hash, birthday_day, birthday_month, birthday_year, announce_birthday) VALUES ($1, $2, $2, $3, 'x', 27, 12, 1990, TRUE)`,
		owner, "a"+owner[:8], owner[:8]+"@teste.dev")
	exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Festa', $2)`, server, owner)
	exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, server, owner)
	exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'geral', 'text', $3)`, general, server, owner)
	exec(`INSERT INTO channels (id, server_id, name, type, created_by, is_system, system_kind) VALUES ($1, $2, 'avisos', 'text', $3, TRUE, 'notices')`, notices, server, owner)
	exec(`UPDATE servers SET primary_channel_id = $2 WHERE id = $1`, server, notices)

	channelOf := func() string {
		t.Helper()
		targets, err := BirthdayRepository(db).Targets(ctx, 12, []int{27})
		if err != nil {
			t.Fatal(err)
		}
		for _, target := range targets {
			if target.ServerID == server && target.ChannelID != nil {
				return *target.ChannelID
			}
		}
		return ""
	}
	if got := channelOf(); got != notices {
		t.Fatalf("com o #avisos de principal: %q, want %q", got, notices)
	}
	exec(`DELETE FROM channels WHERE id = $1`, notices)
	if got := channelOf(); got != general {
		t.Fatalf("sem o #avisos: %q, want o geral %q", got, general)
	}
	exec(`DELETE FROM channels WHERE id = $1`, general)
	if got := channelOf(); got != "" {
		t.Fatalf("sem canal de texto: %q, want nenhum", got)
	}
}
