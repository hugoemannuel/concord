package soundboard

import (
	"context"
	"embed"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

// Os sons padrão da Salinha: não são de servidor nenhum e qualquer pessoa toca
// em qualquer chamada de servidor. A linha mora na mesma tabela dos outros
// (chamada, favoritos e atalhos não mudam) e o arquivo vai no binário
// (docs/adr/0146-sons-padrao-na-mesa.md).
const (
	// DefaultServerID ocupa o lugar do servidor nas respostas.
	DefaultServerID   = "salinha"
	defaultServerName = "Salinha"
)

//go:embed defaults
var defaultFiles embed.FS

// defaultItem: o id nunca muda (favoritos e atalhos apontam para ele); o resto
// pode, e o boot acerta a linha do banco.
type defaultItem struct {
	id, file, name, emoji string
	durationMs            int
}

var defaultItems = []defaultItem{
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d01", "grilo", "Grilo", "🦗", 2990},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d02", "campainha", "Campainha", "🔔", 2373},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d03", "risada", "Risada", "😂", 3375},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d04", "sanfona", "Sanfona", "🪗", 4427},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d05", "palmas", "Palmas", "👏", 3806},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d06", "toc-toc", "Toc-toc na porta", "🚪", 2746},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d07", "caracol", "Caracol", "🐌", 3537},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d08", "travei", "Travei", "💀", 4894},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d09", "bonk", "Bonk", "🔨", 2132},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0a", "atumalaca", "Atumalaca", "🤣", 5990},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0b", "omg", "OMG", "😱", 1625},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0c", "gop-gop-gop", "Gop gop gop", "🐸", 4821},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0d", "mico", "Mico", "🐒", 3196},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0e", "que-pena", "Que pena", "🎺", 5047},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d0f", "mimimi", "Mimimi", "😭", 7301},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d10", "calma-ai-paizao", "Calma aí, paizão", "✋", 1393},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d11", "e-o-pix", "E o Pix, nada ainda?", "💸", 4286},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d12", "fotossintese", "Fotossíntese", "🌱", 4647},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d13", "que-isso-meu-filho", "Que isso, meu filho, calma", "😳", 2054},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d14", "voce-e-cringe", "Você é cringe", "🙄", 1268},
	{"6f2b7c1e-3a54-4d0e-9b61-0c5f1e7a2d15", "chegou-o-reggae", "Chegou o reggae", "🔥", 1372},
}

// defaultCatalog: os sons na ordem em que aparecem e os arquivos, pelo id.
type defaultCatalog struct {
	sounds []Sound
	data   map[string][]byte
}

var defaults = loadDefaults(defaultItems, time.Date(2026, 12, 27, 0, 0, 0, 0, time.UTC))

func loadDefaults(items []defaultItem, released time.Time) defaultCatalog {
	c := defaultCatalog{data: map[string][]byte{}}
	for _, it := range items {
		data := mustReadDefault(it.file)
		c.data[it.id] = data
		c.sounds = append(c.sounds, Sound{
			ID: it.id, ServerID: DefaultServerID, Name: it.name, Emoji: &it.emoji, ContentType: "audio/mpeg",
			SizeBytes: int64(len(data)), DurationMs: it.durationMs, CreatedAt: released,
		})
	}
	return c
}

// mustReadDefault: o arquivo está no binário; faltar é erro de programação,
// que o teste do catálogo pega.
func mustReadDefault(file string) []byte {
	data, err := defaultFiles.ReadFile("defaults/" + file + ".mp3")
	if err != nil {
		panic(err)
	}
	return data
}

// group: a seção "Salinha" da mesa.
func (c defaultCatalog) group() ServerSounds {
	return ServerSounds{ServerID: DefaultServerID, ServerName: defaultServerName, Sounds: c.sounds}
}

func (c defaultCatalog) file(id string) (*Sound, []byte, bool) {
	for i := range c.sounds {
		if c.sounds[i].ID == id {
			return &c.sounds[i], c.data[id], true
		}
	}
	return nil, nil, false
}

// SeedDefaults grava os sons padrão e apaga os que saíram do catálogo (somem
// dos favoritos junto). Roda em todo boot.
func (r *Repository) SeedDefaults(ctx context.Context) error {
	batch := &pgx.Batch{}
	ids := make([]string, 0, len(defaults.sounds))
	for _, s := range defaults.sounds {
		ids = append(ids, s.ID)
		batch.Queue(`
			INSERT INTO soundboard_sounds (id, name, emoji, content_type, size_bytes, duration_ms, created_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
			ON CONFLICT (id) DO UPDATE SET
				name = EXCLUDED.name, emoji = EXCLUDED.emoji, content_type = EXCLUDED.content_type,
				size_bytes = EXCLUDED.size_bytes, duration_ms = EXCLUDED.duration_ms`,
			s.ID, s.Name, s.Emoji, s.ContentType, s.SizeBytes, s.DurationMs, s.CreatedAt)
	}
	batch.Queue(`DELETE FROM soundboard_sounds WHERE server_id IS NULL AND NOT (id = ANY($1::uuid[]))`, ids)
	if err := r.db.SendBatch(ctx, batch).Close(); err != nil {
		return fmt.Errorf("gravar sons padrão: %w", err)
	}
	return nil
}
