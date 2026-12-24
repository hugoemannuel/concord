// Package forum cuida do canal de fórum: os ajustes dele (diretrizes, etiquetas,
// ordem) e a lista de posts. Um post é um tópico (internal/topic) com etiquetas e
// primeira mensagem. Ver docs/adr/0115-topico-como-canal-filho.md.
package forum

import (
	"errors"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/topic"
)

const (
	// MaxTags: etiquetas por fórum; MaxPostTags: por post.
	MaxTags     = 20
	MaxPostTags = 5
	// MaxTagName e MaxGuidelines: em caracteres.
	MaxTagName    = 20
	MaxGuidelines = 1000
	// MaxPinned: posts fixados que a primeira página traz.
	MaxPinned = 10
	// previewRunes: o começo da mensagem que a lista mostra.
	previewRunes = 300
)

// Ordem dos posts.
const (
	SortActivity = "activity"
	SortCreated  = "created"
)

var ErrInvalidSettings = errors.New("ajustes do fórum inválidos")

// Tag é uma etiqueta do fórum. Emoji: um emoji comum ou "<:id>"; vazio = sem.
type Tag struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Emoji string `json:"emoji"`
}

// Settings são os ajustes do fórum.
type Settings struct {
	ChannelID   string `json:"channel_id"`
	Guidelines  string `json:"guidelines"`
	DefaultSort string `json:"default_sort"`
	RequireTag  bool   `json:"require_tag"`
	Tags        []Tag  `json:"tags"`
}

// normalize apara os textos e confere os limites.
func (s *Settings) normalize() error {
	s.Guidelines = strings.TrimSpace(s.Guidelines)
	if s.DefaultSort == "" {
		s.DefaultSort = SortActivity
	}
	if !validSort(s.DefaultSort) || utf8.RuneCountInString(s.Guidelines) > MaxGuidelines || len(s.Tags) > MaxTags {
		return ErrInvalidSettings
	}
	return s.normalizeTags()
}

// normalizeTags: nome e id não se repetem.
func (s *Settings) normalizeTags() error {
	seen := map[string]bool{}
	for i := range s.Tags {
		tag := &s.Tags[i]
		if err := tag.normalize(); err != nil {
			return err
		}
		name := strings.ToLower(tag.Name)
		if seen[name] || (tag.ID != "" && seen[tag.ID]) {
			return ErrInvalidSettings
		}
		seen[name], seen[tag.ID] = true, true
	}
	return nil
}

func (t *Tag) normalize() error {
	t.Name = strings.TrimSpace(t.Name)
	if n := utf8.RuneCountInString(t.Name); n == 0 || n > MaxTagName {
		return ErrInvalidSettings
	}
	if t.Emoji != "" && message.ValidateEmoji(t.Emoji) != nil {
		return ErrInvalidSettings
	}
	return nil
}

func validSort(sort string) bool { return sort == SortActivity || sort == SortCreated }

// checkTags confere as etiquetas de um post contra as do fórum.
func (s Settings) checkTags(ids []string) error {
	if len(ids) == 0 && s.RequireTag && len(s.Tags) > 0 {
		return topic.ErrTagRequired
	}
	if len(ids) > MaxPostTags {
		return topic.ErrInvalidTags
	}
	known := map[string]bool{}
	for _, tag := range s.Tags {
		known[tag.ID] = true
	}
	for _, id := range ids {
		if !known[id] {
			return topic.ErrInvalidTags
		}
	}
	return nil
}

// Post é o post na lista: o tópico, quem escreveu e o começo da mensagem.
type Post struct {
	topic.Topic
	Author *message.Author `json:"author"`
	// Preview: o começo da primeira mensagem ("" se foi apagada ou só tem mídia).
	Preview string `json:"preview"`
	// Image: a primeira imagem da primeira mensagem.
	Image *message.Attachment `json:"image"`
	// Fleeting: a primeira mensagem é temporária; o texto dela não vai a bot.
	Fleeting bool `json:"-"`
}

// forBot tira o começo da mensagem temporária.
func forBot(posts []Post) {
	for i := range posts {
		if posts[i].Fleeting {
			posts[i].Preview, posts[i].Image = "", nil
		}
	}
}

// Page é uma página da lista. Pinned só vem na primeira.
type Page struct {
	Pinned     []Post `json:"pinned"`
	Posts      []Post `json:"posts"`
	NextCursor string `json:"next_cursor,omitempty"`
}

// Filter: como a lista foi pedida.
type Filter struct {
	Sort   string
	TagID  string
	Query  string
	Cursor *topic.Cursor
	Limit  int
}

// NewPost: o pedido de criar post.
type NewPost struct {
	Title          string               `json:"title"`
	Content        string               `json:"content"`
	AttachmentIDs  []string             `json:"attachment_ids"`
	TagIDs         []string             `json:"tag_ids"`
	StickerID      *string              `json:"sticker_id"`
	GifURL         *string              `json:"gif_url"`
	GifMetadata    *message.GifMetadata `json:"gif_metadata"`
	MentionRoleIDs []string             `json:"mention_role_ids"`
}
