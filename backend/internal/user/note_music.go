package user

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
)

// NoteMusic é a música da nota (ADR 0165): o trecho curto que toca no balão do
// perfil, só quando alguém clica. O arquivo inteiro nunca chega ao servidor: o
// app corta e comprime antes de enviar.
type NoteMusic struct {
	// URL: o trecho (GET /api/note-music/:id).
	URL string `json:"url"`
	// Title: o nome da música, como a pessoa escreveu.
	Title string `json:"title"`
	// DurationMs: a duração do trecho em milissegundos (até 30000).
	DurationMs int `json:"duration_ms"`
}

// noteMusicFiles: a pasta e a rota do trecho, como as dos sons do perfil.
var noteMusicFiles = SoundKind{Dir: NoteMusicDir, route: "note-music"}

// NoteMusicDir é a pasta dos trechos dentro da mídia do perfil.
const NoteMusicDir = "note-music"

const (
	// MaxNoteMusicBytes: 30 s de Opus dão uns 400 KB; 1 MB ainda cabe os 30 s
	// de WAV mono de 16 kHz do aparelho que não sabe comprimir.
	MaxNoteMusicBytes int64 = 1 << 20
	MinNoteMusicMs          = 1_000
	MaxNoteMusicMs          = 30_000
	MaxNoteMusicTitle       = 80
)

var (
	ErrNoteMusicDuration = errors.New("o trecho precisa ter entre 1 s e 30 s")
	ErrNoteMusicTitle    = fmt.Errorf("o nome da música precisa ter de 1 a %d caracteres, sem caracteres invisíveis", MaxNoteMusicTitle)
)

// ParseNoteMusic confere a duração (medida pelo app, como nos sons do perfil) e
// o nome da música. A URL entra depois de o arquivo ser salvo.
func ParseNoteMusic(durationMs, title string) (NoteMusic, error) {
	ms, err := strconv.Atoi(strings.TrimSpace(durationMs))
	if err != nil || ms < MinNoteMusicMs || ms > MaxNoteMusicMs {
		return NoteMusic{}, ErrNoteMusicDuration
	}
	name, err := NormalizeName(title, MaxNoteMusicTitle)
	if err != nil {
		return NoteMusic{}, ErrNoteMusicTitle
	}
	return NoteMusic{Title: name, DurationMs: ms}, nil
}

// noteMusicURL é a URL do trecho (nil = sem música).
func noteMusicURL(m *NoteMusic) *string {
	if m == nil {
		return nil
	}
	url := m.URL
	return &url
}

func cloneNoteMusic(m *NoteMusic) *NoteMusic {
	if m == nil {
		return nil
	}
	v := *m
	return &v
}

// noteMusicOrNil: um perfil salvo só aponta para um trecho nosso.
func noteMusicOrNil(m *NoteMusic) bool {
	if m == nil {
		return true
	}
	_, ok := noteMusicFiles.idFromURL(&m.URL)
	return ok
}

// SetNoteMusic troca a música da nota (nil tira) e devolve a URL do trecho
// anterior para quem chama apagar o arquivo.
func (s *ProfileService) SetNoteMusic(ctx context.Context, userID string, music *NoteMusic) (*User, *string, error) {
	u, old, err := s.repo.SetNoteMusic(ctx, userID, music)
	if err != nil {
		return nil, nil, notFound(err)
	}
	s.publish(u)
	return u, noteMusicURL(old), nil
}

// SetNoteMusic grava a música da nota e devolve a anterior.
func (r *Repository) SetNoteMusic(ctx context.Context, id string, music *NoteMusic) (*User, *NoteMusic, error) {
	return swapColumn(ctx, r.db, id, "note_music", music)
}
