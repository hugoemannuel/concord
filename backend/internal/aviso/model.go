// Package aviso: cartões que o time tech envia a qualquer momento, sem
// publicar versão (ADR 0093). Quem está online recebe na hora pelo WS; o
// resto, ao abrir o app. Cada aparelho mostra cada aviso uma vez.
package aviso

import (
	"errors"
	"net/url"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

const (
	maxTitle       = 80
	maxText        = 600
	maxButtonLabel = 30
	maxTarget      = 500
	maxDays        = 30
	// MaxImageBytes: o mesmo limite das imagens das propostas.
	MaxImageBytes int64 = 8 << 20

	// ImagesDir: subpasta de UPLOADS_DIR que a limpeza dos anexos não varre.
	ImagesDir = "avisos"
	imagePath = "/api/avisos/imagens/"

	appTarget = "app:"

	// Destinatários possíveis de um aviso.
	TargetAll    = "todos"
	TargetUser   = "usuario"
	TargetServer = "servidor"
)

// screens: telas do app que o botão pode abrir ("app:<tela>"). O app traduz
// em rota e esconde o botão se não conhecer a tela (versão antiga).
var screens = []string{"apoio", "melhorias", "novidades", "propostas", "ranking", "servidores"}

var (
	ErrInvalid        = errors.New("aviso inválido")
	ErrNotFound       = errors.New("aviso não encontrado")
	ErrTargetNotFound = errors.New("destinatário não encontrado")
	ErrForbidden      = errors.New("só o time tech")
)

// Announcement é o aviso como o app recebe.
type Announcement struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Text  string `json:"text"`
	// ImageURL: caminho no servidor ("" = sem imagem).
	ImageURL     string    `json:"image_url"`
	ButtonLabel  string    `json:"button_label"`
	ButtonTarget string    `json:"button_target"`
	TargetType   string    `json:"target_type"`
	TargetID     string    `json:"target_id,omitempty"`
	TargetLabel  string    `json:"target_label,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
	ExpiresAt    time.Time `json:"expires_at"`
	// EndedAt: tirado do ar antes da hora (só no histórico).
	EndedAt *time.Time `json:"ended_at,omitempty"`
}

// Input é o que o time tech manda para enviar um aviso.
type Input struct {
	Title        string `json:"title"`
	Text         string `json:"text"`
	ButtonLabel  string `json:"button_label"`
	ButtonTarget string `json:"button_target"`
	// TargetType: "todos" (padrão quando vazio), "usuario" ou "servidor".
	TargetType string `json:"target_type"`
	// TargetID: uuid do usuário ou do servidor (vazio para "todos").
	TargetID string `json:"target_id"`
	// Days: por quantos dias ele fica no ar.
	Days int `json:"days"`
	// ImageID: preenchido pelo handler com a imagem já salva ("" = sem).
	ImageID string `json:"-"`
}

// View é a resposta do GET: os avisos no ar e se a pessoa pode enviar.
type View struct {
	Announcements []Announcement `json:"announcements"`
	CanManage     bool           `json:"can_manage"`
}

// normalized apara os textos e confere os limites.
func (in Input) normalized() (Input, error) {
	in.Title = strings.TrimSpace(in.Title)
	in.Text = strings.TrimSpace(in.Text)
	in.ButtonLabel = strings.TrimSpace(in.ButtonLabel)
	in.ButtonTarget = strings.TrimSpace(in.ButtonTarget)
	if !textWithin(in.Title, maxTitle) || !textWithin(in.Text, maxText) || in.Days < 1 || in.Days > maxDays {
		return in, ErrInvalid
	}
	if !validButton(in.ButtonLabel, in.ButtonTarget) {
		return in, ErrInvalid
	}
	tt, tid, err := normalizeTarget(in.TargetType, in.TargetID)
	if err != nil {
		return in, err
	}
	in.TargetType, in.TargetID = tt, tid
	return in, nil
}

func normalizeTarget(targetType, targetID string) (string, string, error) {
	tt := strings.TrimSpace(targetType)
	tid := strings.TrimSpace(targetID)
	if tt == "" {
		tt = TargetAll
	}
	if tt == TargetAll {
		if tid != "" {
			return "", "", ErrInvalid
		}
		return tt, "", nil
	}
	if (tt != TargetUser && tt != TargetServer) || uuid.Validate(tid) != nil {
		return "", "", ErrInvalid
	}
	return tt, strings.ToLower(tid), nil
}

func textWithin(s string, limit int) bool {
	return s != "" && utf8.RuneCountInString(s) <= limit
}

// validButton: rótulo e destino vêm juntos, ou nenhum dos dois.
func validButton(label, target string) bool {
	if label == "" && target == "" {
		return true
	}
	return textWithin(label, maxButtonLabel) && validTarget(target)
}

// validTarget: uma tela conhecida do app ou um endereço https.
func validTarget(target string) bool {
	if screen, ok := strings.CutPrefix(target, appTarget); ok {
		return slices.Contains(screens, screen)
	}
	u, err := url.Parse(target)
	return err == nil && len(target) <= maxTarget && u.Scheme == "https" && u.Hostname() != "" && u.User == nil
}

func (in Input) announcement(now time.Time) Announcement {
	tt := in.TargetType
	if tt == "" {
		tt = TargetAll
	}
	return Announcement{
		ID: uuid.NewString(), Title: in.Title, Text: in.Text, ImageURL: imageURL(in.ImageID),
		ButtonLabel: in.ButtonLabel, ButtonTarget: in.ButtonTarget,
		TargetType: tt, TargetID: in.TargetID,
		CreatedAt: now, ExpiresAt: now.AddDate(0, 0, in.Days),
	}
}

func imageURL(id string) string {
	if id == "" {
		return ""
	}
	return imagePath + id
}
