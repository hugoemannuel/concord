package memberprofile_test

import (
	"context"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/google/uuid"
)

// O trecho trocado, tirado ou de um perfil que sumiu vai para a caixa de saída.
func TestMusicaDaNotaPassaPelaCaixaDeSaida(t *testing.T) {
	db, _ := openDB(t)
	ctx := context.Background()
	repo := memberprofile.NewRepository(db)
	ana := newUser(t, db)
	srv := newServer(t, db, ana)
	put := func(url string) {
		t.Helper()
		err := repo.Mutate(ctx, srv, ana, func(o *memberprofile.Overrides) error {
			note := "ouvindo"
			o.StatusText, o.NoteMusic = &note, nil
			if url != "" {
				o.NoteMusic = &user.NoteMusic{URL: url, Title: "Uma", DurationMs: 9000}
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	trashed := func(url string) bool {
		t.Helper()
		urls, err := repo.TakeTrash(ctx)
		if err != nil {
			t.Fatal(err)
		}
		return slices.Contains(urls, url)
	}
	a, b := "/api/note-music/"+uuid.NewString(), "/api/note-music/"+uuid.NewString()

	put(a)
	if m := memberOf(t, server.ServerRepository(db), srv, ana); m.MemberProfile == nil || m.MemberProfile.NoteMusic == nil || m.MemberProfile.NoteMusic.URL != a {
		t.Fatalf("os outros membros não veem a música: %+v", m.MemberProfile)
	}
	if used, err := repo.MediaInUse(ctx, a); err != nil || !used {
		t.Fatalf("em uso = %v, %v", used, err)
	}
	put(a)
	if trashed(a) {
		t.Fatal("a música não mudou")
	}
	put(b)
	if !trashed(a) {
		t.Fatal("trocar não soltou a antiga")
	}
	put("")
	if !trashed(b) {
		t.Fatal("tirar não soltou")
	}
	put(a)
	mustExec(t, db, `DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`, srv, ana)
	if !trashed(a) {
		t.Fatal("sair do servidor não soltou")
	}
}
