package webhook

import (
	"bytes"
	"encoding/json"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

// Payload é o corpo de uma mensagem, já validado. Na edição, o que é nil fica como
// está.
type Payload struct {
	Content    *string
	Embeds     *[]richmessage.Embed
	Components *[]richmessage.Row
	Mentions   *richmessage.Mentions
	Username   string
	AvatarURL  string
	// Files: os anexos já guardados deste envio.
	Files []message.Attachment
	// Images: "attachment://nome" -> cópia guardada.
	Images map[string]string
}

// body são os campos do Discord que valem aqui. Os outros (tts, flags,
// thread_name, attachments...) são ignorados: os serviços mandam.
type body struct {
	Content         json.RawMessage `json:"content"`
	Username        json.RawMessage `json:"username"`
	AvatarURL       json.RawMessage `json:"avatar_url"`
	Embeds          json.RawMessage `json:"embeds"`
	Components      json.RawMessage `json:"components"`
	AllowedMentions json.RawMessage `json:"allowed_mentions"`
}

// parsePayload valida o corpo e junta os erros de todos os campos.
func parsePayload(raw []byte) (Payload, error) {
	var b body
	if err := json.Unmarshal(raw, &b); err != nil {
		return Payload{}, richmessage.Invalid("corpo", "precisa ser um objeto JSON (Content-Type: application/json)")
	}
	return b.parse()
}

func (b body) parse() (Payload, error) {
	var p Payload
	content, contentErr := richmessage.ParseText(b.Content, "content", message.MaxMessageLength)
	username, usernameErr := richmessage.ParseText(b.Username, "username", MaxUsername)
	avatar, avatarErr := richmessage.ParseLink(b.AvatarURL, "avatar_url")
	embeds, embedsErr := richmessage.ParseEmbeds(b.Embeds)
	components, componentsErr := richmessage.ParseComponents(b.Components, true)
	mentions, mentionsErr := richmessage.ParseMentions(b.AllowedMentions)
	p.Username, p.AvatarURL = username, avatar
	if present(b.Content) {
		p.Content = &content
	}
	if present(b.Embeds) {
		p.Embeds = &embeds
	}
	if present(b.Components) {
		p.Components = &components
	}
	if present(b.AllowedMentions) {
		p.Mentions = &mentions
	}
	return p, richmessage.Join(contentErr, usernameErr, avatarErr, embedsErr, componentsErr, mentionsErr)
}

func present(raw json.RawMessage) bool {
	return len(raw) > 0 && !bytes.Equal(raw, []byte("null"))
}

func (p Payload) fileIDs() []string {
	ids := make([]string, len(p.Files))
	for i, f := range p.Files {
		ids[i] = f.ID
	}
	return ids
}

func orZero[T any](v *T) (zero T) {
	if v == nil {
		return zero
	}
	return *v
}
