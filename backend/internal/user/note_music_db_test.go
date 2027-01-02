package user

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/profiletheme"

	"github.com/google/uuid"
)

// A música da nota no banco: gravar, trocar, sobreviver à edição do perfil
// (cliente antigo não conhece o campo) e entrar no perfil salvo reaplicado.
func TestDBNoteMusic(t *testing.T) {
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
	repo := UserRepository(db)
	id := uuid.NewString()
	if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, 'Ana', $2::text || '@ex.com', 'x')`, id, "t"+id[:12]); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id) })
	a := &NoteMusic{URL: "/api/note-music/" + uuid.NewString(), Title: "Uma", DurationMs: 9000}
	b := &NoteMusic{URL: "/api/note-music/" + uuid.NewString(), Title: "Outra", DurationMs: 30000}

	u, old, err := repo.SetNoteMusic(ctx, id, a)
	if err != nil || old != nil || u.NoteMusic == nil || *u.NoteMusic != *a {
		t.Fatalf("%+v, antiga %+v, %v", u, old, err)
	}
	if u, err = repo.UpdateProfile(ctx, id, ProfileInput{DisplayName: "Ana", StatusText: "ouvindo", Links: []ProfileLink{}}); err != nil || u.NoteMusic == nil {
		t.Fatalf("editar o perfil levou a música: %v", err)
	}
	if _, old, err = repo.SetNoteMusic(ctx, id, b); err != nil || old == nil || old.URL != a.URL {
		t.Fatalf("antiga = %+v, %v", old, err)
	}
	snap := (&User{DisplayName: "Ana", Links: []ProfileLink{}, NameStyle: namestyle.Default(), ProfileTheme: profiletheme.Default(), NoteMusic: a}).Snapshot()
	u, gone, err := repo.ApplySnapshot(ctx, id, snap)
	if err != nil || u.NoteMusic == nil || u.NoteMusic.URL != a.URL {
		t.Fatalf("perfil salvo = %+v, %v", u, err)
	}
	if last := gone[len(gone)-1]; last == nil || *last != b.URL {
		t.Fatalf("saiu %v", last)
	}
	if u, _, err = repo.SetNoteMusic(ctx, id, nil); err != nil || u.NoteMusic != nil {
		t.Fatalf("tirar: %+v, %v", u.NoteMusic, err)
	}
}
