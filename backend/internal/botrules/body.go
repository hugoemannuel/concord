package botrules

import (
	"context"
	"encoding/json"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

// body é a mensagem de uma ação com as variáveis no lugar.
type body struct {
	content    string
	embeds     []richmessage.Embed
	components []richmessage.Row
	mentions   richmessage.Mentions
	// roleIDs: os cargos escritos na regra, os únicos que a mensagem pode avisar.
	roleIDs []string
}

// Limites de cada campo do embed (os do richmessage): a variável pode passar deles.
const (
	maxTitle       = 256
	maxDescription = 4096
	maxFieldName   = 256
	maxFieldValue  = 1024
	maxFooter      = 2048
)

func (v *values) body(ctx context.Context, a Action, channelID string) body {
	fill := func(text string, max int) string { return cut(v.fill(ctx, text, channelID), max) }
	b := body{content: fill(a.Content, maxContent), components: a.Components}
	b.mentions, b.roleIDs = v.mentions(ctx, a.Content)
	for _, e := range a.Embeds {
		b.embeds = append(b.embeds, fillEmbed(e, fill))
	}
	fitEmbeds(b.embeds)
	return b
}

func fillEmbed(e richmessage.Embed, fill func(text string, max int) string) richmessage.Embed {
	e.Title, e.Description = fill(e.Title, maxTitle), fill(e.Description, maxDescription)
	if e.Author != nil {
		author := *e.Author
		author.Name = fill(author.Name, maxTitle)
		e.Author = &author
	}
	if e.Footer != nil {
		footer := *e.Footer
		footer.Text = fill(footer.Text, maxFooter)
		e.Footer = &footer
	}
	fields := make([]richmessage.Field, len(e.Fields))
	for i, f := range e.Fields {
		// Variável vazia (uma opção que a pessoa não preencheu) não deixa o campo sem nada.
		fields[i] = richmessage.Field{Name: orDash(fill(f.Name, maxFieldName)), Value: orDash(fill(f.Value, maxFieldValue)), Inline: f.Inline}
	}
	e.Fields = fields
	return e
}

func orDash(s string) string {
	if strings.TrimSpace(s) == "" {
		return "–"
	}
	return s
}

// fitEmbeds corta os textos mais longos por natureza (descrição, valor, rodapé) até
// a soma caber no limite de todos os embeds.
func fitEmbeds(embeds []richmessage.Embed) {
	texts := embedTexts(embeds)
	over := -richmessage.MaxEmbedChars
	for _, text := range texts {
		over += utf8.RuneCountInString(*text)
	}
	for _, text := range texts {
		if over <= 0 {
			return
		}
		size := utf8.RuneCountInString(*text)
		*text = cut(*text, max(size-over, 1))
		over -= size - utf8.RuneCountInString(*text)
	}
}

// embedTexts: os textos dos embeds, na ordem em que podem ser cortados.
func embedTexts(embeds []richmessage.Embed) []*string {
	var descriptions, values, rest []*string
	for i := range embeds {
		e := &embeds[i]
		descriptions, rest = append(descriptions, &e.Description), append(rest, &e.Title)
		for j := range e.Fields {
			values, rest = append(values, &e.Fields[j].Value), append(rest, &e.Fields[j].Name)
		}
		if e.Footer != nil {
			values = append(values, &e.Footer.Text)
		}
		if e.Author != nil {
			rest = append(rest, &e.Author.Name)
		}
	}
	return append(append(descriptions, values...), rest...)
}

// mentions diz quem a mensagem pode avisar. Pessoas, sempre. @all e cargo, só se
// estão escritos na própria regra (e ainda pedem a permissão do bot): um nome ou um
// texto que vem de fora não avisa ninguém a mais, nem quem se chama como um cargo.
func (v *values) mentions(ctx context.Context, template string) (richmessage.Mentions, []string) {
	m := richmessage.DefaultMentions()
	written := literal(template)
	m.Everyone = message.DetectEveryoneMention(written) != ""
	if !strings.Contains(written, "@") {
		return m, nil
	}
	var ids []string
	if snap := v.snapshot(ctx); snap != nil {
		for id, role := range snap.Roles {
			if message.MentionsWord(written, message.RoleHandle(role.Name)) {
				ids = append(ids, id)
			}
		}
	}
	m.Roles = len(ids) > 0
	return m, ids
}

// literal é o que está escrito na regra, com um espaço no lugar de cada variável.
func literal(template string) string {
	pieces, err := parseTemplate(template)
	if err != nil {
		return ""
	}
	return literalOf(pieces)
}

func literalOf(pieces []piece) string {
	var b strings.Builder
	for _, p := range pieces {
		if p.name == "" {
			b.WriteString(p.text)
			continue
		}
		for _, choice := range p.choices {
			b.WriteString(" " + literalOf(choice))
		}
		b.WriteString(" ")
	}
	return b.String()
}

func (b body) post(room message.Room, botID string) message.RichPost {
	return message.RichPost{
		Room: room, AuthorID: botID, Content: b.content, Embeds: b.embeds, Components: b.components, Mentions: b.mentions, MentionRoleIDs: b.roleIDs,
		// O motor tem o próprio limite, como a resposta a comando.
		NoSlowmode: true,
	}
}

// callback é a mensagem no formato de resposta a uma interação.
func (b body) callback(ephemeral bool) interaction.Callback {
	parse := []string{}
	for _, kind := range []struct {
		name string
		on   bool
	}{{"users", b.mentions.Users}, {"roles", b.mentions.Roles}, {"everyone", b.mentions.Everyone}} {
		if kind.on {
			parse = append(parse, kind.name)
		}
	}
	d := interaction.Data{Content: &b.content, Ephemeral: ephemeral, MentionRoleIDs: b.roleIDs, AllowedMentions: encode(map[string]any{"parse": parse})}
	if len(b.embeds) > 0 {
		d.Embeds = encode(b.embeds)
	}
	if len(b.components) > 0 {
		d.Components = encode(b.components)
	}
	return interaction.Callback{Type: interaction.Reply, Data: d}
}

func encode(v any) json.RawMessage {
	raw, _ := json.Marshal(v)
	return raw
}
