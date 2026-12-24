package apicredential

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável).
func testDB(t *testing.T) *pgxpool.Pool {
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
	return db
}

func exec(t *testing.T, db *pgxpool.Pool, sql string, args ...any) {
	t.Helper()
	if _, err := db.Exec(context.Background(), sql, args...); err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
}

func newUser(t *testing.T, db *pgxpool.Pool, isBot bool) string {
	t.Helper()
	id := uuid.NewString()
	exec(t, db, `INSERT INTO users (id, username, display_name, email, password_hash, is_bot)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3)`, id, "c"+id[:12], isBot)
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	if isBot {
		exec(t, db, `INSERT INTO bots (user_id, owner_id, public_key, private_key)
			VALUES ($1, $2, decode(repeat('00', 32), 'hex'), decode(repeat('00', 64), 'hex'))`, id, newUser(t, db, false))
	}
	return id
}

func TestDBTokenPessoalMorreComASessaoESuspensao(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	for name, sql := range map[string]string{
		"suspensa":           `UPDATE users SET suspended_at = now() WHERE id = $1`,
		"inativa":            `UPDATE users SET active = FALSE WHERE id = $1`,
		"encerrou a sessão":  `UPDATE users SET token_version = token_version + 1 WHERE id = $1`,
		"credencial vencida": `UPDATE api_credentials SET expires_at = now() WHERE user_id = $1`,
		"conta apagada":      `DELETE FROM users WHERE id = $1`,
	} {
		t.Run(name, func(t *testing.T) {
			s := NewService(NewRepository(db))
			id := newUser(t, db, false)
			token, cred, err := s.Issue(ctx, New{Kind: authctx.Personal, UserID: id, Name: "casa", Scopes: []string{ScopeMessagesRead}})
			if err != nil {
				t.Fatal(err)
			}
			got, err := s.Resolve(ctx, token)
			if err != nil || got.ID != cred.ID || got.UserID != id || got.Scopes[0] != ScopeMessagesRead {
				t.Fatalf("Resolve = %+v, %v", got, err)
			}
			exec(t, db, sql, id)
			s.Forget(id)
			if _, err := s.Resolve(ctx, token); !errors.Is(err, ErrInvalid) {
				t.Errorf("Resolve = %v; quer ErrInvalid", err)
			}
		})
	}
}

func TestDBBotTemUmTokenSo(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	s := NewService(NewRepository(db))
	id := newUser(t, db, true)
	old, _, err := s.Issue(ctx, New{Kind: authctx.Bot, UserID: id})
	if err != nil {
		t.Fatal(err)
	}
	token, _, err := s.Issue(ctx, New{Kind: authctx.Bot, UserID: id})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := s.Resolve(ctx, old); !errors.Is(err, ErrInvalid) {
		t.Errorf("antigo: %v", err)
	}
	if _, err := s.Resolve(ctx, token); err != nil {
		t.Errorf("novo: %v", err)
	}
	// Token de bot numa conta de gente (ou o contrário) não vale.
	exec(t, db, `UPDATE users SET is_bot = FALSE WHERE id = $1`, id)
	s.Forget(id)
	if _, err := s.Resolve(ctx, token); !errors.Is(err, ErrInvalid) {
		t.Errorf("conta que não é bot: %v", err)
	}
}

func TestDBBotParaComODono(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	s := NewService(NewRepository(db))
	id := newUser(t, db, true)
	token, _, err := s.Issue(ctx, New{Kind: authctx.Bot, UserID: id})
	if err != nil {
		t.Fatal(err)
	}
	owner := `(SELECT owner_id FROM bots WHERE user_id = $1)`
	for _, tt := range []struct {
		sql  string
		want error
	}{
		{`UPDATE users SET token_version = token_version + 1 WHERE id = ` + owner, nil}, // só saiu dos aparelhos
		{`UPDATE users SET suspended_at = now() WHERE id = ` + owner, ErrInvalid},
		{`UPDATE users SET suspended_at = NULL WHERE id = ` + owner, nil},
		{`UPDATE bots SET owner_id = NULL WHERE user_id = $1`, ErrInvalid},
	} {
		exec(t, db, tt.sql, id)
		s.Forget(id)
		if _, err := s.Resolve(ctx, token); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", tt.sql, err, tt.want)
		}
	}
}

func TestDBListaRevogaELimita(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	s := NewService(repo)
	id, other := newUser(t, db, false), newUser(t, db, false)
	in := New{Kind: authctx.Personal, UserID: id, Name: "x", Scopes: []string{ScopeProfileRead}}
	for range MaxPersonal {
		if _, _, err := s.Issue(ctx, in); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := s.Issue(ctx, in); !errors.Is(err, ErrTooMany) {
		t.Errorf("acima do limite: %v", err)
	}
	list, err := s.List(ctx, id, authctx.Personal)
	if err != nil || len(list) != MaxPersonal {
		t.Fatalf("List = %d, %v", len(list), err)
	}
	if err := s.Revoke(ctx, other, list[0].ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("de outra pessoa: %v", err)
	}
	if err := s.Revoke(ctx, id, list[0].ID); err != nil {
		t.Error(err)
	}
	if err := s.Revoke(ctx, id, "não-é-uuid"); !errors.Is(err, ErrNotFound) {
		t.Errorf("id inválido: %v", err)
	}
	if _, _, err := s.Issue(ctx, New{Kind: authctx.OAuth, UserID: id, ClientID: "ia", Name: "IA", Scopes: in.Scopes}); err != nil {
		t.Fatal(err)
	}
	if err := s.RevokeClient(ctx, id, "ia"); err != nil {
		t.Error(err)
	}
	exec(t, db, `UPDATE users SET token_version = token_version + 1 WHERE id = $1`, id)
	if list, _ := s.List(ctx, id, authctx.Personal); len(list) != 0 {
		t.Errorf("a lista mostra %d tokens que não valem mais", len(list))
	}
	if n, err := repo.DeleteDead(ctx); err != nil || n < MaxPersonal-1 {
		t.Errorf("DeleteDead = %d, %v", n, err)
	}
}

func TestDBUltimoUsoNoMaximoUmaVezPorMinuto(t *testing.T) {
	db := testDB(t)
	ctx := context.Background()
	repo := NewRepository(db)
	id := newUser(t, db, true)
	cred, err := repo.Insert(ctx, New{Kind: authctx.Bot, UserID: id, Scopes: []string{}}, hashToken(uuid.NewString()))
	if err != nil {
		t.Fatal(err)
	}
	read := func() (at time.Time) {
		db.QueryRow(ctx, `SELECT last_used_at FROM api_credentials WHERE id = $1`, cred.ID).Scan(&at)
		return at
	}
	if err := repo.Touch(ctx, cred.ID, time.Minute); err != nil {
		t.Fatal(err)
	}
	first := read()
	repo.Touch(ctx, cred.ID, time.Minute)
	if first.IsZero() || !read().Equal(first) {
		t.Errorf("gravou de novo em menos de um minuto: %v e %v", first, read())
	}
}
