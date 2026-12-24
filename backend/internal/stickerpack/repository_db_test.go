package stickerpack

import (
	"context"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/sticker"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável e já migrado).
func TestSeed(t *testing.T) {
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
	packs := natalCom(aberta)
	first := packs.Available()[0].Stickers[0]
	repo := NewRepository(db)
	if err := repo.Seed(ctx, packs); err != nil {
		t.Fatal(err)
	}
	// Nome trocado numa versão nova do app: o próximo boot acerta.
	if _, err := db.Exec(ctx, `UPDATE server_stickers SET name = 'velho' WHERE id = $1`, first.ID); err != nil {
		t.Fatal(err)
	}
	if err := repo.Seed(ctx, packs); err != nil {
		t.Fatalf("de novo: %v", err)
	}
	var total int
	var name string
	if err := db.QueryRow(ctx, `SELECT COUNT(*), MIN(name) FILTER (WHERE id = $1) FROM server_stickers WHERE pack = $2 AND published_at IS NOT NULL`, first.ID, Natal).Scan(&total, &name); err != nil {
		t.Fatal(err)
	}
	if total != 12 || name != first.Name {
		t.Errorf("linhas = %d, nome = %q", total, name)
	}

	// As rotas de gerenciar figurinhas do servidor não alcançam o pacote.
	if _, err := sticker.NewRepository(db).FindByID(ctx, first.ID); !errors.Is(err, sticker.ErrStickerNotFound) {
		t.Errorf("figurinha de pacote não é de servidor: %v", err)
	}
	// Uma figurinha é do servidor ou do pacote, nunca dos dois nem de nenhum.
	if _, err := db.Exec(ctx, `UPDATE server_stickers SET pack = NULL WHERE id = $1`, first.ID); err == nil {
		t.Error("sem servidor e sem pacote devia ser recusada")
	}
}
