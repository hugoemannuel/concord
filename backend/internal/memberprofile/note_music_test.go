package memberprofile

import (
	"context"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// fakeMusic finge o upload do trecho, como o user.NoteMusicHandler.
type fakeMusic struct{}

func (fakeMusic) Receive(c *gin.Context, apply user.NoteMusicApply) {
	apply(c.Request.Context(), c.GetString("userID"), user.NoteMusic{URL: "/api/note-music/novo", Title: "Uma", DurationMs: 9000})
}

// A nota do servidor vale inteira: a música nasce com ela e some com ela.
func TestMusicaDaNotaNoServidor(t *testing.T) {
	ctx := context.Background()
	e := newEnv(permission.DefaultEveryone)
	music := &user.NoteMusic{URL: "/api/note-music/a", Title: "Uma", DurationMs: 9000}

	view, err := e.svc.SetNoteMusic(ctx, "s1", "ana", music)
	if err != nil || view.Profile.NoteMusic == nil || view.Profile.StatusText == nil || *view.Profile.StatusText != "" {
		t.Fatalf("sem nota própria, nasce uma sem texto: %+v, %v", view.Profile, err)
	}
	if view, err = e.svc.Update(ctx, "s1", "ana", patchOf(t, `{"status_text":"ouvindo"}`)); err != nil || view.Profile.NoteMusic == nil {
		t.Fatalf("mudar o texto não tira a música: %+v, %v", view.Profile, err)
	}
	if view, err = e.svc.SetNoteMusic(ctx, "s1", "ana", nil); err != nil || view.Profile.NoteMusic != nil || *view.Profile.StatusText != "ouvindo" {
		t.Fatalf("tirar a música deixa o texto: %+v, %v", view.Profile, err)
	}
	if _, err = e.svc.SetNoteMusic(ctx, "s1", "ana", music); err != nil {
		t.Fatal(err)
	}
	if view, err = e.svc.Update(ctx, "s1", "ana", patchOf(t, `{"status_text":null}`)); err != nil || view.HasProfile {
		t.Fatalf("voltar à nota global leva a música: %+v, %v", view.Profile, err)
	}
	if len(e.pub.events) != 5 {
		t.Fatalf("avisos = %d", len(e.pub.events))
	}
	if _, err := e.svc.SetNoteMusic(ctx, "s1", "ze", music); err != ErrNotMember {
		t.Fatalf("quem não é membro: %v", err)
	}
}
