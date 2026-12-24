package message

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"gin-quickstart/backend/internal/richmessage"

	"github.com/gin-gonic/gin"
)

// ErrRichNotAllowed: embeds e botões são só de bot e webhook.
var ErrRichNotAllowed = errors.New("Só bots e webhooks podem mandar embeds e botões.")

// richInput são os campos que o corpo de um bot pode ter a mais.
type richInput struct {
	Embeds          json.RawMessage `json:"embeds"`
	Components      json.RawMessage `json:"components"`
	AllowedMentions json.RawMessage `json:"allowed_mentions"`
}

// given: o campo veio com alguma coisa (null e lista vazia são como não vir).
func given(raw json.RawMessage) bool {
	switch string(bytes.TrimSpace(raw)) {
	case "", "null", "[]":
		return false
	}
	return true
}

func (in richInput) rich() bool { return given(in.Embeds) || given(in.Components) }

// readRich completa a mensagem nova com o que o bot mandou. Para uma pessoa,
// embeds ou components dão ErrRichNotAllowed e allowed_mentions é ignorado. Só
// consulta quem é o autor quando isso muda alguma coisa.
func (s *Service) readRich(ctx context.Context, n *NewMessage, in richInput) error {
	pings := len(n.MentionRoleIDs) > 0 || DetectEveryoneMention(n.Content) != ""
	if !in.rich() && !given(in.AllowedMentions) && !pings {
		return nil
	}
	bot, err := s.rich.isBot(ctx, n.AuthorID)
	if err != nil {
		return err
	}
	if !bot {
		return in.fromPerson()
	}
	n.RichContent, err = in.parse()
	return err
}

func (in richInput) fromPerson() error {
	if in.rich() {
		return ErrRichNotAllowed
	}
	return nil
}

// parse valida os três campos e junta os erros de todos.
func (in richInput) parse() (RichContent, error) {
	embeds, embedsErr := richmessage.ParseEmbeds(in.Embeds)
	components, componentsErr := richmessage.ParseComponents(in.Components, false)
	mentions, mentionsErr := richmessage.ParseMentions(in.AllowedMentions)
	return RichContent{Embeds: embeds, Components: components, Mentions: &mentions},
		richmessage.Join(embedsErr, componentsErr, mentionsErr)
}

// readRichEdit completa a edição. Campo que não veio (ou null) fica como está;
// lista vazia tira.
func (s *Service) readRichEdit(ctx context.Context, e *MessageEdit, in richInput) error {
	if len(in.Embeds)+len(in.Components)+len(in.AllowedMentions) == 0 {
		return nil
	}
	bot, err := s.rich.isBot(ctx, e.AuthorID)
	if err != nil {
		return err
	}
	if !bot {
		return in.fromPerson()
	}
	parsed, err := in.parse()
	if err != nil {
		return err
	}
	if present(in.Embeds) {
		e.Embeds = &parsed.Embeds
	}
	if present(in.Components) {
		e.Components = &parsed.Components
	}
	if present(in.AllowedMentions) {
		e.Mentions = parsed.Mentions
	}
	return nil
}

func present(raw json.RawMessage) bool {
	raw = bytes.TrimSpace(raw)
	return len(raw) > 0 && !bytes.Equal(raw, []byte("null"))
}

// isBotCommand: texto de bot que parece comando não roda ("/play" de um bot em
// resposta a outro viraria laço): sai como mensagem.
func (s *Service) isBotCommand(ctx context.Context, userID, content string) bool {
	if !strings.HasPrefix(strings.TrimSpace(content), "/") {
		return false
	}
	bot, err := s.rich.isBot(ctx, userID)
	return err != nil || bot
}

// RespondRichError responde 400 aos erros da mensagem rica e diz se respondeu. O
// webhook e as respostas a comando usam o mesmo formato: `errors` traz o caminho
// de cada campo e o que corrigir.
func RespondRichError(c *gin.Context, err error) bool {
	var invalid *richmessage.Error
	switch {
	case errors.As(err, &invalid):
		c.JSON(http.StatusBadRequest, gin.H{"error": invalid.Error(), "code": "invalid_message", "errors": invalid.Problems})
	case errors.Is(err, ErrRichNotAllowed):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "rich_not_allowed"})
	default:
		return false
	}
	return true
}
