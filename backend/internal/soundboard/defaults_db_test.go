package soundboard

import (
	"errors"
	"testing"

	"github.com/google/uuid"
)

func TestSeedDefaultsDB(t *testing.T) {
	db, ctx := favoritesDB(t)
	repo := NewRepository(db)
	first := defaults.sounds[0]
	if err := repo.SeedDefaults(ctx); err != nil {
		t.Fatal(err)
	}
	// Versão nova do app: acerta o nome e tira o que saiu do catálogo.
	dbExec(t, db, `UPDATE soundboard_sounds SET name = 'velho' WHERE id = $1`, first.ID)
	saiu := uuid.NewString()
	dbExec(t, db, `INSERT INTO soundboard_sounds (id, name, content_type, size_bytes, duration_ms) VALUES ($1, 'saiu', 'audio/mpeg', 10, 1000)`, saiu)
	if err := repo.SeedDefaults(ctx); err != nil {
		t.Fatalf("de novo: %v", err)
	}
	got, err := repo.FindByID(ctx, first.ID)
	if err != nil || got.Name != first.Name || !got.IsDefault() || got.UploaderID != "" {
		t.Fatalf("FindByID = %+v (%v)", got, err)
	}
	if _, err := repo.FindByID(ctx, saiu); !errors.Is(err, ErrSoundNotFound) {
		t.Errorf("som fora do catálogo continua no banco: %v", err)
	}
	var total, comXP int
	if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM soundboard_sounds WHERE server_id IS NULL`).Scan(&total); err != nil || total != len(defaults.sounds) {
		t.Errorf("linhas = %d (%v), want %d", total, err, len(defaults.sounds))
	}
	if err := db.QueryRow(ctx, `SELECT COUNT(*) FROM server_level_daily WHERE server_id IS NULL`).Scan(&comXP); err != nil || comXP != 0 {
		t.Errorf("som padrão deu XP a ninguém: %d (%v)", comXP, err)
	}
}

func TestDefaultFavoriteDB(t *testing.T) {
	db, ctx := favoritesDB(t)
	repo := NewRepository(db)
	if err := repo.SeedDefaults(ctx); err != nil {
		t.Fatal(err)
	}
	ana, som := dbUser(t, db), defaults.sounds[0]
	server := dbServer(t, db, ana, "A")
	doServidor := dbSound(t, repo, server, ana, "do servidor")
	if err := repo.AddFavorite(ctx, ana, som.ID, 10); err != nil {
		t.Fatal(err)
	}
	favs, err := repo.ListFavorites(ctx, ana)
	if err != nil || len(favs) != 1 || favs[0].ServerName != "Salinha" || favs[0].ServerID != DefaultServerID {
		t.Fatalf("favoritos = %+v (%v)", favs, err)
	}
	// O som é do servidor com quem o enviou, ou da Salinha sem os dois.
	if _, err := db.Exec(ctx, `UPDATE soundboard_sounds SET uploader_id = NULL WHERE id = $1`, doServidor.ID); err == nil {
		t.Error("som de servidor sem autor devia ser recusado")
	}
}
