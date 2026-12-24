package message

import (
	"context"
	"encoding/json"
	"log"
	"maps"
	"slices"

	"gin-quickstart/backend/internal/externalimage"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/jackc/pgx/v5/pgconn"
)

// Rich é o que só mensagem de bot e de webhook tem (colunas da mensagem rica).
type Rich struct {
	Embeds     []richmessage.Embed `json:"embeds,omitempty"`
	Components []richmessage.Row   `json:"components,omitempty"`
	// WebhookID: a mensagem veio de um webhook (é também o author_id).
	WebhookID *string `json:"webhook_id,omitempty"`
	// Interaction: quem usou qual comando, na resposta de um bot.
	Interaction *Interaction `json:"interaction,omitempty"`
	// ContentIsFallback: o autor não mandou texto; content é o título e a
	// descrição do primeiro embed, para o app que não desenha embeds. O app novo
	// não mostra o content neste caso.
	ContentIsFallback bool `json:"content_is_fallback,omitempty"`
	// SuppressMentions: o "@nick" do texto não avisa ninguém (allowed_mentions).
	SuppressMentions bool `json:"suppress_mentions,omitempty"`
	// Persona: o nome e a foto só desta mensagem. Só na gravação: na leitura eles
	// já vêm em Author.
	Persona Persona `json:"-"`
}

// Persona é o nome e a foto que um webhook pede para uma mensagem ("" = os dele).
type Persona struct {
	Name      string
	AvatarURL string
}

// Interaction é a linha "Fulana usou /comando" acima da resposta de um bot.
type Interaction struct {
	ID      string          `json:"id,omitempty"`
	User    InteractionUser `json:"user"`
	Command string          `json:"command,omitempty"`
}

type InteractionUser struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
}

// forwarded: o que vai numa cópia encaminhada. Os botões ficam: quem responde a
// eles é o bot da original.
func (r Rich) forwarded() Rich {
	return Rich{Embeds: r.Embeds, ContentIsFallback: r.ContentIsFallback, SuppressMentions: r.SuppressMentions}
}

// columns: os valores das colunas da mensagem rica, na ordem do INSERT.
func (r Rich) columns() []any {
	return []any{
		jsonOrNull(r.Embeds, len(r.Embeds) > 0),
		jsonOrNull(r.Components, len(r.Components) > 0),
		nilIfEmpty(r.Persona.Name),
		nilIfEmpty(r.Persona.AvatarURL),
		jsonOrNull(r.Interaction, r.Interaction != nil),
		r.ContentIsFallback,
		r.SuppressMentions,
	}
}

func jsonOrNull(v any, present bool) []byte {
	if !present {
		return nil
	}
	raw, _ := json.Marshal(v)
	return raw
}

// parse lê as colunas JSON. Ilegível vai para o log e a mensagem sai sem ela.
func (r *Rich) parse(embeds, components, interaction []byte) {
	for _, column := range []struct {
		raw  []byte
		dest any
	}{{embeds, &r.Embeds}, {components, &r.Components}, {interaction, &r.Interaction}} {
		if len(column.raw) == 0 {
			continue
		}
		if err := json.Unmarshal(column.raw, column.dest); err != nil {
			log.Printf("[message] coluna da mensagem rica ilegível: %v", err)
		}
	}
}

// imageIDs: as cópias de imagens de fora que a mensagem usa.
func (r Rich) imageIDs() []string {
	copies := slices.Collect(maps.Values(richmessage.Proxies(r.Embeds)))
	return externalimage.IDs(append(copies, r.Persona.AvatarURL))
}

// execer é o pool ou uma transação.
type execer interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// linkImages diz à faxina que a mensagem usa estas imagens.
func linkImages(ctx context.Context, tx execer, messageID string, r Rich) error {
	ids := r.imageIDs()
	if len(ids) == 0 {
		return nil
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO message_external_images (message_id, image_id)
		SELECT $1, id FROM external_images WHERE id = ANY($2::uuid[])
		ON CONFLICT DO NOTHING`, messageID, ids)
	return err
}
