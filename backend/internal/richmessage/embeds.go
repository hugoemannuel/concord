package richmessage

import (
	"encoding/json"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// ParseEmbeds lê e valida o campo embeds. Ausente ou null: nil. Campo que não
// conhecemos (type, provider, id...) é ignorado: os serviços mandam.
func ParseEmbeds(raw json.RawMessage) ([]Embed, error) {
	n, report := root(raw, "embeds")
	out := readEmbeds(n)
	if err := report.err(); err != nil {
		return nil, err
	}
	return out, nil
}

func readEmbeds(n node) []Embed {
	var out []Embed
	for _, item := range n.list(MaxEmbeds) {
		if e, ok := parseEmbed(item); ok {
			out = append(out, e)
		}
	}
	if total := embedChars(out); total > MaxEmbedChars {
		n.fail("somam %d letras; o máximo é %d em todos os embeds da mensagem", total, MaxEmbedChars)
	}
	return out
}

func parseEmbed(n node) (Embed, bool) {
	if n.missing() {
		n.fail("precisa ser um objeto, veio null")
	}
	if !n.object() {
		return Embed{}, false
	}
	before := len(n.report.problems)
	e := Embed{
		Title:       n.get("title").text(maxTitle),
		Description: n.get("description").text(maxDescription),
		URL:         n.get("url").link(),
		Color:       parseColor(n.get("color")),
		Timestamp:   parseTimestamp(n.get("timestamp")),
		Author:      parseAuthor(n.get("author")),
		Footer:      parseFooter(n.get("footer")),
		Image:       parseMedia(n.get("image")),
		Thumbnail:   parseMedia(n.get("thumbnail")),
		Fields:      parseFields(n.get("fields")),
	}
	if len(n.report.problems) == before && e.empty() {
		n.fail("está vazio: coloque ao menos title, description, fields, author, footer ou image")
	}
	return e, true
}

// empty: não há nada para mostrar (cor, link e data sozinhos não aparecem).
func (e Embed) empty() bool {
	return e.Title == "" && e.Description == "" && len(e.Fields) == 0 &&
		e.Author == nil && e.Footer == nil && e.Image == nil && e.Thumbnail == nil
}

// parseColor: inteiro (como no Discord) ou "#rrggbb".
func parseColor(n node) *int {
	s, isText := n.value.(string)
	if !isText {
		return n.integer(0, maxColor)
	}
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	base, digits := 10, s
	if hex, ok := strings.CutPrefix(s, "#"); ok {
		base, digits = 16, hex
	}
	v, err := strconv.ParseUint(digits, base, 32)
	if err != nil || v > maxColor || (base == 16 && len(digits) != 6) {
		n.fail(`use um número de 0 a 16777215 ou um texto como "#5865f2"`)
		return nil
	}
	color := int(v)
	return &color
}

// timestampLayouts: o ISO 8601 e o "2026-12-23 10:00:00.000" que alguns serviços
// mandam (Uptime Kuma). Sem fuso, vale UTC.
var timestampLayouts = []string{time.RFC3339, "2006-01-02T15:04:05", "2006-01-02 15:04:05", "2006-01-02"}

func parseTimestamp(n node) string {
	raw := n.text(maxTitle)
	if raw == "" {
		return ""
	}
	for _, layout := range timestampLayouts {
		if at, err := time.Parse(layout, raw); err == nil {
			return at.UTC().Format(time.RFC3339)
		}
	}
	n.fail(`precisa ser uma data como "2026-12-23T18:30:00Z"`)
	return ""
}

func parseAuthor(n node) *Author {
	if !n.object() {
		return nil
	}
	a := &Author{Name: n.get("name").text(maxAuthorName), URL: n.get("url").link(), IconURL: n.get("icon_url").link()}
	if a.Name != "" {
		return a
	}
	if a.URL != "" || a.IconURL != "" {
		n.get("name").fail("é obrigatório quando há author")
	}
	return nil
}

func parseFooter(n node) *Footer {
	if !n.object() {
		return nil
	}
	f := &Footer{Text: n.get("text").text(maxFooter), IconURL: n.get("icon_url").link()}
	if f.Text != "" {
		return f
	}
	if f.IconURL != "" {
		n.get("text").fail("é obrigatório quando há footer")
	}
	return nil
}

func parseMedia(n node) *Media {
	if !n.object() {
		return nil
	}
	target := n.get("url")
	raw := target.text(maxURL)
	if raw == "" {
		return nil
	}
	if !IsWebURL(raw) && !strings.HasPrefix(raw, attachmentScheme) {
		target.fail("precisa ser um endereço que começa com http:// ou https://")
		return nil
	}
	return &Media{URL: raw}
}

func parseFields(n node) []Field {
	var out []Field
	for _, item := range n.list(MaxFields) {
		if item.missing() {
			item.fail("precisa ser um objeto, veio null")
		}
		if !item.object() {
			continue
		}
		out = append(out, Field{
			Name:   item.get("name").required(maxFieldName),
			Value:  item.get("value").required(maxFieldValue),
			Inline: item.get("inline").boolean(),
		})
	}
	return out
}

// embedChars: a soma que o limite de 6.000 letras conta.
func embedChars(embeds []Embed) int {
	total := 0
	for _, e := range embeds {
		for _, s := range e.texts() {
			total += utf8.RuneCountInString(s)
		}
	}
	return total
}

// texts: tudo que a pessoa lê no embed, na ordem da tela.
func (e Embed) texts() []string {
	var out []string
	if e.Author != nil {
		out = append(out, e.Author.Name)
	}
	out = append(out, e.Title, e.Description)
	for _, f := range e.Fields {
		out = append(out, f.Name, f.Value)
	}
	if e.Footer != nil {
		out = append(out, e.Footer.Text)
	}
	return out
}
