// Package richmessage é o formato das mensagens ricas (embeds, botões, listas e
// allowed_mentions) que bots e webhooks mandam: o mesmo do Discord, que as IAs e
// os serviços de fora já conhecem. Aqui só há formato e validação, sem banco nem
// HTTP; quem grava e publica é o message.RichSender.
//
// Os erros dizem onde está o problema (`embeds[0].fields[2].name: ...`) e vêm
// todos de uma vez: é o que uma IA lê para se corrigir sozinha.
package richmessage

// Limites do Discord (documentação de "Embed Limits" e "Message Components").
const (
	MaxEmbeds       = 10
	MaxEmbedChars   = 6000
	MaxFields       = 25
	MaxRows         = 5
	MaxButtonsInRow = 5
	MaxOptions      = 25

	maxTitle       = 256
	maxDescription = 4096
	maxFieldName   = 256
	maxFieldValue  = 1024
	maxFooter      = 2048
	maxAuthorName  = 256
	maxURL         = 2048
	maxLabel       = 80
	maxCustomID    = 100
	maxPlaceholder = 150
	maxOptionText  = 100
	maxEmoji       = 100
	maxColor       = 0xFFFFFF
)

// Tipos e estilos dos componentes.
const (
	TypeRow    = 1
	TypeButton = 2
	TypeSelect = 3

	StyleLink = 5
)

// Embed é um cartão da mensagem.
type Embed struct {
	Title       string  `json:"title,omitempty"`
	Description string  `json:"description,omitempty"`
	URL         string  `json:"url,omitempty"`
	Color       *int    `json:"color,omitempty"`
	Timestamp   string  `json:"timestamp,omitempty"` // RFC 3339, em UTC
	Author      *Author `json:"author,omitempty"`
	Footer      *Footer `json:"footer,omitempty"`
	Image       *Media  `json:"image,omitempty"`
	Thumbnail   *Media  `json:"thumbnail,omitempty"`
	Fields      []Field `json:"fields,omitempty"`
}

// Media é uma imagem do embed. O app só carrega ProxyURL, a cópia guardada no
// servidor; URL é o endereço original, para abrir como link.
type Media struct {
	URL      string `json:"url"`
	ProxyURL string `json:"proxy_url,omitempty"`
}

type Author struct {
	Name         string `json:"name"`
	URL          string `json:"url,omitempty"`
	IconURL      string `json:"icon_url,omitempty"`
	ProxyIconURL string `json:"proxy_icon_url,omitempty"`
}

type Footer struct {
	Text         string `json:"text"`
	IconURL      string `json:"icon_url,omitempty"`
	ProxyIconURL string `json:"proxy_icon_url,omitempty"`
}

type Field struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Inline bool   `json:"inline"`
}

// Row é uma linha de componentes: até 5 botões ou uma lista.
type Row struct {
	Type       int         `json:"type"`
	Components []Component `json:"components"`
}

// Component é um botão (Type 2) ou uma lista de seleção (Type 3).
type Component struct {
	Type     int    `json:"type"`
	CustomID string `json:"custom_id,omitempty"`
	Disabled bool   `json:"disabled,omitempty"`

	// Botão.
	Style int    `json:"style,omitempty"`
	Label string `json:"label,omitempty"`
	Emoji string `json:"emoji,omitempty"`
	URL   string `json:"url,omitempty"`

	// Lista.
	Placeholder string   `json:"placeholder,omitempty"`
	MinValues   *int     `json:"min_values,omitempty"`
	MaxValues   *int     `json:"max_values,omitempty"`
	Options     []Option `json:"options,omitempty"`
}

type Option struct {
	Label       string `json:"label"`
	Value       string `json:"value"`
	Description string `json:"description,omitempty"`
	Emoji       string `json:"emoji,omitempty"`
	Default     bool   `json:"default,omitempty"`
}

// Mentions é o allowed_mentions: quem o texto pode avisar. O valor zero não
// avisa ninguém.
type Mentions struct {
	Users    bool
	Roles    bool
	Everyone bool
}

// DefaultMentions: sem o campo, bot e webhook só mencionam pessoas.
func DefaultMentions() Mentions { return Mentions{Users: true} }
