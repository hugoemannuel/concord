package badge

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL).
func TestDBFundadorDarETirar(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	id := uuid.NewString()
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "f"+id[:8]); err != nil {
		t.Fatal(err)
	}
	f := NewFounderGrants(db)

	if changed, err := f.GrantFounder(ctx, id); err != nil || !changed {
		t.Fatalf("GrantFounder = %v, %v", changed, err)
	}
	if changed, _ := f.GrantFounder(ctx, id); changed {
		t.Fatal("dar de novo disse que mudou")
	}
	if _, err := db.Exec(ctx, `INSERT INTO user_badges (user_id, category, tier) VALUES ($1, 'criador', 1)`, id); err != nil {
		t.Fatal(err)
	}
	if changed, err := f.RevokeFounder(ctx, id); err != nil || !changed {
		t.Fatalf("RevokeFounder = %v, %v", changed, err)
	}
	var left int
	db.QueryRow(ctx, `SELECT (SELECT count(*) FROM dev_badge_users WHERE user_id = $1) + (SELECT count(*) FROM user_badges WHERE user_id = $1 AND category = 'criador')`, id).Scan(&left)
	if left != 0 {
		t.Fatalf("sobraram %d linhas do Fundador", left)
	}
	if changed, _ := f.RevokeFounder(ctx, id); changed {
		t.Fatal("tirar de novo disse que mudou")
	}
}
