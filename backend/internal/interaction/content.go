package interaction

import (
	"bytes"
	"encoding/json"

	"gin-quickstart/backend/internal/richmessage"
)

// content é uma mensagem do bot já validada. nil = o campo não veio.
type content struct {
	text       *string
	embeds     *[]richmessage.Embed
	components *[]richmessage.Row
	mentions   *richmessage.Mentions
}

// content valida os campos de mensagem; o erro junta os de todos.
func (d Data) content() (content, error) {
	c := content{text: d.Content}
	embeds, embedsErr := richmessage.ParseEmbeds(d.Embeds)
	components, componentsErr := richmessage.ParseComponents(d.Components, false)
	mentions, mentionsErr := richmessage.ParseMentions(d.AllowedMentions)
	if given(d.Embeds) {
		c.embeds = &embeds
	}
	if given(d.Components) {
		c.components = &components
	}
	if given(d.AllowedMentions) {
		c.mentions = &mentions
	}
	return c, richmessage.Join(embedsErr, componentsErr, mentionsErr)
}

func given(raw json.RawMessage) bool {
	raw = bytes.TrimSpace(raw)
	return len(raw) > 0 && !bytes.Equal(raw, []byte("null"))
}

func orZero[T any](p *T) (zero T) {
	if p == nil {
		return zero
	}
	return *p
}
