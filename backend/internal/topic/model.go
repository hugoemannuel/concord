// Package topic cuida dos tópicos: canais filhos de um canal de texto (ou, num
// fórum, os posts). As mensagens são as de qualquer canal (internal/message);
// aqui ficam o estado do tópico, quem participa e quem é avisado.
// Ver docs/adr/0115-topico-como-canal-filho.md.
package topic

import (
	"errors"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	// MaxNameLength: tamanho do nome, em caracteres.
	MaxNameLength = 100
	// DefaultAutoArchive: minutos parado até sair da lista de ativos.
	DefaultAutoArchive = 1440
	// ActiveLimit: quantos tópicos ativos a barra lateral recebe por servidor.
	ActiveLimit = 200
	// PageSize e MaxPageSize: a página da lista de um canal.
	PageSize    = 25
	MaxPageSize = 50
	// MembersLimit: quantos participantes a lista mostra.
	MembersLimit = 100
)

var (
	ErrNotFound       = errors.New("tópico não encontrado")
	ErrInvalidName    = errors.New("o nome precisa ter de 1 a 100 caracteres")
	ErrInvalidArchive = errors.New("prazo de inatividade inválido")
	ErrInvalidParent  = errors.New("não dá para criar tópico neste canal")
	ErrInvalidSource  = errors.New("mensagem de origem não encontrada neste canal")
	ErrInvalidCursor  = errors.New("página inválida")
	ErrInvalidChange  = errors.New("essa mudança só vale em post de fórum")
	ErrLocked         = errors.New("tópico fechado pela moderação")
	ErrTooMany        = errors.New("muitos tópicos em pouco tempo")
	ErrTagRequired    = errors.New("escolha pelo menos uma etiqueta")
	ErrInvalidTags    = errors.New("etiqueta não encontrada neste fórum")
)

// ExistsError: a mensagem já abriu um tópico; o app abre o que existe.
type ExistsError struct{ Topic *Topic }

func (e *ExistsError) Error() string { return "esta mensagem já tem um tópico" }

// Topic é o tópico como a API o devolve.
type Topic struct {
	ID              string  `json:"id"`
	ServerID        string  `json:"server_id"`
	ParentID        string  `json:"parent_id"`
	Name            string  `json:"name"`
	OwnerID         string  `json:"owner_id"`
	SourceMessageID *string `json:"source_message_id"`
	// AutoArchiveMinutes: tempo parado até arquivar (60, 1440, 4320 ou 10080).
	AutoArchiveMinutes int  `json:"auto_archive_minutes"`
	Archived           bool `json:"archived"`
	// Locked: fechado por moderador; só quem modera escreve ou reabre.
	Locked         bool      `json:"locked"`
	Pinned         bool      `json:"pinned"`
	MessageCount   int       `json:"message_count"`
	MemberCount    int       `json:"member_count"`
	TagIDs         []string  `json:"tag_ids"`
	LastActivityAt time.Time `json:"last_activity_at"`
	CreatedAt      time.Time `json:"created_at"`
	// Joined: quem pediu participa. nil nos eventos, que vão para várias pessoas.
	Joined *bool `json:"joined,omitempty"`
}

// ForEveryone é a versão dos eventos: sem o que é de uma pessoa só.
func (t Topic) ForEveryone() Topic {
	t.Joined = nil
	return t
}

// NewTopic: o que se grava ao criar.
type NewTopic struct {
	ServerID           string
	ParentID           string
	Name               string
	OwnerID            string
	SourceMessageID    *string
	AutoArchiveMinutes int
	TagIDs             []string
}

// Change: o que muda na edição (nil = não mexe).
type Change struct {
	Name               *string
	AutoArchiveMinutes *int
	Closed             *bool
	Pinned             *bool
	TagIDs             *[]string
}

func (c Change) empty() bool {
	return c.Name == nil && c.AutoArchiveMinutes == nil && c.Closed == nil && !c.forumOnly()
}

// forumOnly: fixar e etiquetar só existem em post de fórum.
func (c Change) forumOnly() bool { return c.Pinned != nil || c.TagIDs != nil }

// stored é a mudança já decidida, como vai para o banco. Fechado por quem modera
// fica trancado.
type stored struct {
	Change
	Moderator bool
}

// CleanName apara o nome e troca quebra de linha por espaço.
func CleanName(raw string) (string, error) {
	name := strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return ' '
		}
		return r
	}, raw))
	if n := utf8.RuneCountInString(name); n == 0 || n > MaxNameLength {
		return "", ErrInvalidName
	}
	return name, nil
}

// validArchive: 1 h, 24 h, 3 dias ou 7 dias.
func validArchive(minutes int) bool {
	switch minutes {
	case 60, 1440, 4320, 10080:
		return true
	}
	return false
}
