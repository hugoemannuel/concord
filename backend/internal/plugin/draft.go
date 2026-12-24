package plugin

import (
	"net/url"
	"strings"
	"unicode/utf8"
)

// MaxHTMLBytes é o teto da página hospedada.
const MaxHTMLBytes = 512 << 10

// IconPuzzle é o ícone de quem não escolhe um.
const (
	IconPuzzle = "quebra-cabeca"
	IconBall   = "bola"
)

// icons: nomes de SVGs do app. Nunca uma URL do autor, que vazaria o IP de quem
// vê o botão. A lista está também no CHECK da tabela e no app (lib/pluginIcon).
var icons = map[string]bool{
	IconPuzzle: true, IconBall: true, "enquete": true, "relogio": true, "dado": true,
	"estrela": true, "musica": true, "jogo": true, "calendario": true, "grafico": true,
}

// Draft é o que o autor envia ao cadastrar um plugin ou publicar uma versão.
// Sem source, vale o cadastro antigo, por panel_url.
type Draft struct {
	Source      Source   `json:"source"`
	Name        string   `json:"name"`
	Description string   `json:"description"`
	PanelURL    string   `json:"panel_url"`
	Icon        string   `json:"icon"` // vazio = padrão (quebra-cabeça)
	HTML        string   `json:"html"`
	Permissions []string `json:"permissions"`
}

// ValidateDraft apara os campos, valida limites e normaliza a URL.
func ValidateDraft(d Draft) (Draft, error) {
	d.Name = strings.TrimSpace(d.Name)
	d.Description = strings.TrimSpace(d.Description)
	if !runesBetween(d.Name, maxNameRunes) {
		return Draft{}, ErrInvalidName
	}
	if !runesBetween(d.Description, maxDescRunes) {
		return Draft{}, ErrInvalidDescription
	}
	if d.Icon == "" {
		d.Icon = IconPuzzle
	}
	if !icons[d.Icon] {
		return Draft{}, ErrInvalidIcon
	}
	return validateContent(d)
}

// validateContent confere a parte que muda conforme a origem.
func validateContent(d Draft) (Draft, error) {
	switch d.Source {
	case "", SourceURL:
		panel, err := normalizePanelURL(strings.TrimSpace(d.PanelURL))
		if err != nil {
			return Draft{}, err
		}
		d.Source, d.PanelURL, d.HTML, d.Permissions = SourceURL, panel, "", []string{}
		return d, nil
	case SourceHosted:
		perms, err := NormalizePermissions(d.Permissions)
		if err != nil {
			return Draft{}, err
		}
		d.PanelURL, d.Permissions = "", perms
		return d, ValidateHTML(d.HTML)
	}
	return Draft{}, ErrInvalidSource
}

// ValidateHTML: tamanho e o byte nulo, que o Postgres não guarda em texto.
func ValidateHTML(html string) error {
	if strings.TrimSpace(html) == "" || len(html) > MaxHTMLBytes || strings.ContainsRune(html, 0) {
		return ErrInvalidHTML
	}
	return nil
}

func runesBetween(s string, max int) bool {
	n := utf8.RuneCountInString(s)
	return n >= 1 && n <= max
}

func normalizePanelURL(raw string) (string, error) {
	if raw == "" || len(raw) > maxURLLen {
		return "", ErrInvalidURL
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.Hostname() == "" {
		return "", ErrInvalidURL
	}
	return u.String(), nil
}
