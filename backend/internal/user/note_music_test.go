package user

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"net/url"
	"path/filepath"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/profiletheme"

	"github.com/gin-gonic/gin"
)

func (r *fakeProfileRepo) SetNoteMusic(_ context.Context, id string, music *NoteMusic) (*User, *NoteMusic, error) {
	u, err := r.find(id)
	if err != nil {
		return nil, nil, err
	}
	old := u.NoteMusic
	u.NoteMusic = music
	copied := *u
	return &copied, old, nil
}

// musicEnv: o ambiente do perfil com as rotas da música da nota.
type musicEnv struct {
	*profileEnv
	clips *media.Store
}

func newMusicEnv(t *testing.T) *musicEnv {
	t.Helper()
	e := newProfileEnv(t)
	clips, err := media.NewStore(filepath.Join(e.dir, NoteMusicDir))
	if err != nil {
		t.Fatal(err)
	}
	h := NewNoteMusicHandler(e.h, clips)
	h.maxBytes = 1024
	NoteMusicRoutes(e.router.Group("/api"), h, func(c *gin.Context) {
		c.Set("userID", meID)
		c.Next()
	})
	return &musicEnv{e, clips}
}

const musicPath = "/api/users/me/note-music"

func (e *musicEnv) send(t *testing.T, title string) User {
	t.Helper()
	rec := e.do(t, http.MethodPost, musicPath+"?duration_ms=30000&title="+url.QueryEscape(title), mp3Data(), "audio/mpeg")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body)
	}
	return decodeUser(t, rec)
}

func TestNoteMusicEnviaTocaETira(t *testing.T) {
	e := newMusicEnv(t)
	e.repo.users[meID].StatusText = "ouvindo"
	u := e.send(t, "  Evidências ")
	if u.NoteMusic == nil || u.NoteMusic.Title != "Evidências" || u.NoteMusic.DurationMs != 30000 || u.StatusText != "ouvindo" {
		t.Fatalf("música = %+v, nota %q", u.NoteMusic, u.StatusText)
	}
	if p := e.events.published; len(p) != 1 || p[0].NoteMusic == nil || p[0].NoteMusic.URL != u.NoteMusic.URL {
		t.Fatalf("os outros não souberam: %+v", p)
	}
	rec := e.do(t, http.MethodGet, u.NoteMusic.URL, nil, "")
	if rec.Code != http.StatusOK || !bytes.Equal(rec.Body.Bytes(), mp3Data()) {
		t.Fatalf("trecho = %d", rec.Code)
	}

	rec = e.do(t, http.MethodDelete, musicPath, nil, "")
	if got := decodeUser(t, rec); got.NoteMusic != nil || got.StatusText != "ouvindo" {
		t.Fatalf("tirar deixa o texto: %+v", got)
	}
	if n := e.fileCount(t, e.clips); n != 0 {
		t.Fatalf("arquivos = %d", n)
	}
	if rec := e.do(t, http.MethodGet, u.NoteMusic.URL, nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("trecho apagado = %d", rec.Code)
	}
}

func TestNoteMusicTrocaApagaOAnterior(t *testing.T) {
	e := newMusicEnv(t)
	first, second := e.send(t, "Uma"), e.send(t, "Outra")
	if first.NoteMusic.URL == second.NoteMusic.URL || e.fileCount(t, e.clips) != 1 {
		t.Fatalf("%s → %s com %d arquivos", first.NoteMusic.URL, second.NoteMusic.URL, e.fileCount(t, e.clips))
	}
}

func TestNoteMusicEmUsoFicaNoDisco(t *testing.T) {
	e := newMusicEnv(t)
	first := e.send(t, "Uma")
	e.h.SetMediaKeeper(keeperFunc(func(url string) (bool, error) { return url == first.NoteMusic.URL, nil }))
	e.send(t, "Outra")
	if n := e.fileCount(t, e.clips); n != 2 {
		t.Fatalf("arquivos = %d: um perfil salvo ainda usa o antigo", n)
	}
}

func TestNoteMusicRecusa(t *testing.T) {
	big := append([]byte("ID3"), bytes.Repeat([]byte{1}, 2048)...)
	cases := []struct {
		name, query string
		body        []byte
		status      int
	}{
		{"sem duração", "title=a", mp3Data(), http.StatusBadRequest},
		{"menos de 1 s", "title=a&duration_ms=999", mp3Data(), http.StatusBadRequest},
		{"mais de 30 s", "title=a&duration_ms=30001", mp3Data(), http.StatusBadRequest},
		{"sem nome", "duration_ms=5000", mp3Data(), http.StatusBadRequest},
		{"nome longo", "duration_ms=5000&title=" + strings.Repeat("a", 81), mp3Data(), http.StatusBadRequest},
		{"nome invisível", "duration_ms=5000&title=a%E2%80%AEb", mp3Data(), http.StatusBadRequest},
		{"imagem", "duration_ms=5000&title=a", pngData(), http.StatusUnsupportedMediaType},
		{"grande demais", "duration_ms=5000&title=a", big, http.StatusRequestEntityTooLarge},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			e := newMusicEnv(t)
			if rec := e.do(t, http.MethodPost, musicPath+"?"+tt.query, tt.body, "audio/mpeg"); rec.Code != tt.status {
				t.Fatalf("status = %d, quer %d: %s", rec.Code, tt.status, rec.Body)
			}
			if e.repo.users[meID].NoteMusic != nil || e.fileCount(t, e.clips) != 0 {
				t.Fatal("recusado não pode deixar nada")
			}
		})
	}
	t.Run("a conta sumiu", func(t *testing.T) {
		e := newMusicEnv(t)
		delete(e.repo.users, meID)
		rec := e.do(t, http.MethodPost, musicPath+"?duration_ms=5000&title=a", mp3Data(), "audio/mpeg")
		if rec.Code != http.StatusNotFound || e.fileCount(t, e.clips) != 0 {
			t.Fatalf("status = %d, arquivos = %d", rec.Code, e.fileCount(t, e.clips))
		}
	})
}

func TestCleanProfileTiraAMusicaComANota(t *testing.T) {
	e := newMusicEnv(t)
	e.send(t, "Uma")
	if err := e.h.CleanProfile(context.Background(), meID, Cleanup{Bio: true}); err != nil || e.repo.users[meID].NoteMusic == nil {
		t.Fatalf("limpar a bio não mexe na música: %v", err)
	}
	if err := e.h.CleanProfile(context.Background(), meID, Cleanup{StatusText: true}); err != nil {
		t.Fatal(err)
	}
	if e.repo.users[meID].NoteMusic != nil || e.fileCount(t, e.clips) != 0 {
		t.Fatal("a música ficou")
	}
	if err := e.h.CleanProfile(context.Background(), "sumiu", Cleanup{StatusText: true}); !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("erro = %v", err)
	}
}

func TestSnapshotLevaAMusicaDaNota(t *testing.T) {
	music := NoteMusic{URL: "/api/note-music/33333333-3333-4333-8333-333333333333", Title: "Uma", DurationMs: 9000}
	u := &User{DisplayName: "Mugis", NameStyle: namestyle.Default(), ProfileTheme: profiletheme.Default(), NoteMusic: &music}
	snap, err := ValidateSnapshot(u.Snapshot())
	if err != nil || snap.NoteMusic == nil || *snap.NoteMusic != music || snap.NoteMusic == &music {
		t.Fatalf("foto = %+v, %v", snap.NoteMusic, err)
	}
	snap.NoteMusic.URL = "https://evil.example/a.mp3"
	if _, err := ValidateSnapshot(snap); !errors.Is(err, ErrInvalidProfile) {
		t.Fatalf("trecho de fora: %v", err)
	}

	e := newMusicEnv(t)
	old := e.send(t, "Antiga").NoteMusic.URL
	_, gone, err := e.h.service.ApplySnapshot(context.Background(), meID, u.Snapshot())
	if err != nil || len(gone) != 1 || *gone[0] != old {
		t.Fatalf("saiu %v, %v", gone, err)
	}
	if _, gone, _ = e.h.service.ApplySnapshot(context.Background(), meID, u.Snapshot()); len(gone) != 0 {
		t.Fatalf("a mesma música continua em uso: %v", gone)
	}
}
