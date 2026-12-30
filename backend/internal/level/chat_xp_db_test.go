package level

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

func TestAddChatXP_DailyCapAndDayRolloverDB(t *testing.T) {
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

	id := uuid.NewString()
	name := "c" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })

	repo := LevelRepository(db)

	// Primeiro ganho com evento 2x (5 base -> 10 XP) e teto baixo de 8 base para testar o corte.
	r1, err := repo.AddChatXP(ctx, id, 5, 200, "2026-12-28", 8)
	if err != nil {
		t.Fatal(err)
	}
	if r1.appliedBase != 5 || r1.appliedXP != 10 || r1.dailyXP != 5 || r1.totalXP != 10 {
		t.Fatalf("r1 = %+v", r1)
	}

	// Segundo ganho no mesmo dia: só cabem 3 de base (3 * 200% = 6 XP).
	r2, err := repo.AddChatXP(ctx, id, 5, 200, "2026-12-28", 8)
	if err != nil {
		t.Fatal(err)
	}
	if r2.appliedBase != 3 || r2.appliedXP != 6 || r2.dailyXP != 8 || r2.totalXP != 16 {
		t.Fatalf("r2 = %+v", r2)
	}

	// Terceiro ganho no mesmo dia: teto atingido -> 0.
	r3, err := repo.AddChatXP(ctx, id, 5, 200, "2026-12-28", 8)
	if err != nil {
		t.Fatal(err)
	}
	if r3.appliedXP != 0 || r3.totalXP != 16 {
		t.Fatalf("r3 = %+v", r3)
	}

	// Novo dia: zera o contador diário e ganha normalmente.
	r4, err := repo.AddChatXP(ctx, id, 5, 100, "2026-12-29", 8)
	if err != nil {
		t.Fatal(err)
	}
	if r4.appliedBase != 5 || r4.appliedXP != 5 || r4.dailyXP != 5 || r4.totalXP != 21 {
		t.Fatalf("r4 = %+v", r4)
	}
}
