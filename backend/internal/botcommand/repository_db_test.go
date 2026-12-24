package botcommand

import (
	"context"
	"errors"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type testDB struct {
	t  *testing.T
	db *pgxpool.Pool
}

func newTestDB(t *testing.T) testDB {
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
	return testDB{t, db}
}

func (d testDB) exec(sql string, args ...any) {
	d.t.Helper()
	if _, err := d.db.Exec(context.Background(), sql, args...); err != nil {
		d.t.Fatalf("%s: %v", sql, err)
	}
}

func (d testDB) user(name string, isBot bool) string {
	d.t.Helper()
	id := uuid.NewString()
	d.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot) VALUES ($1, $2::text, $3, $2::text || '@ex.com', 'x', $4)`, id, name+id[:8], name, isBot)
	d.t.Cleanup(func() { _, _ = d.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (d testDB) bot(owner, name string) string {
	d.t.Helper()
	id := d.user(name, true)
	d.exec(`INSERT INTO bots (user_id, owner_id, public_key, private_key) VALUES ($1, $2, $3, $4)`, id, owner, make([]byte, 32), make([]byte, 64))
	return id
}

func names(bots []Bot) (out []string) {
	for _, b := range bots {
		for _, c := range b.Commands {
			out = append(out, b.DisplayName+"/"+c.Name+":"+c.Description)
		}
	}
	return out
}

func TestDBListasPorOrigemESoDeBotAtivo(t *testing.T) {
	d := newTestDB(t)
	ctx := context.Background()
	r := NewRepository(d.db)
	owner := d.user("dona", false)
	robo, abelha, vazio := d.bot(owner, "robo"), d.bot(owner, "Abelha"), d.bot(owner, "vazio")
	serverID := uuid.NewString()
	d.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Sala', $2)`, serverID, owner)
	for _, id := range []string{robo, vazio} {
		d.exec(`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, serverID, id)
		d.exec(`INSERT INTO bot_installs (server_id, bot_id) VALUES ($1, $2)`, serverID, id)
	}
	set := func(botID string, from Source, commands ...Command) {
		t.Helper()
		if err := r.Set(ctx, botID, from, append([]Command{}, commands...)); err != nil {
			t.Fatal(err)
		}
	}
	choice := Option{Name: "n", Type: Number, Choices: []Choice{{Name: "Meio", Value: 0.5}, {Name: "a", Value: "a"}}}
	set(robo, FromAPI, Command{Name: "velho"})
	set(robo, FromAPI, Command{Name: "ola", Description: "api"}, Command{Name: "dado", Options: []Option{choice}})
	set(robo, FromRules, Command{Name: "ola", Description: "regra"})
	set(abelha, FromAPI, Command{Name: "mel"})
	set(vazio, FromAPI)

	if own, err := r.Get(ctx, robo, FromAPI); err != nil || len(own) != 2 || own[1].Options[0].Choices[0].Value != 0.5 || own[1].Options[0].Choices[1].Value != "a" {
		t.Errorf("Get = %+v, %v", own, err)
	}
	if none, err := r.Get(ctx, abelha, FromRules); err != nil || none == nil || len(none) != 0 {
		t.Errorf("sem lista = %v, %v", none, err)
	}
	if bots, err := r.InServer(ctx, serverID); err != nil || !slices.Equal(names(bots), []string{"robo/ola:regra", "robo/dado:"}) {
		t.Errorf("InServer = %v, %v", names(bots), err)
	}
	both := []string{robo, abelha, owner}
	if bots, err := r.Among(ctx, both); err != nil || !slices.Equal(names(bots), []string{"Abelha/mel:", "robo/ola:regra", "robo/dado:"}) {
		t.Errorf("Among = %v, %v", names(bots), err)
	}
	if err := r.Set(ctx, uuid.NewString(), FromAPI, nil); !errors.Is(err, ErrNotFound) {
		t.Errorf("bot que não existe: %v", err)
	}
	d.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, abelha)
	if bots, _ := r.Among(ctx, both); len(bots) != 1 {
		t.Errorf("bot suspenso na lista: %v", names(bots))
	}
	d.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, owner)
	if bots, _ := r.Among(ctx, both); len(bots) != 0 {
		t.Errorf("bot de dono suspenso na lista: %v", names(bots))
	}
}
