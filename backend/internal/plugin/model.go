// Package plugin guarda os plugins da comunidade: páginas de qualquer pessoa
// mostradas num iframe isolado. A página fica na Salinha (hosted) ou no endereço
// do autor (url); a vitrine só mostra o que o time aprovou.
package plugin

import (
	"errors"
	"time"
)

const (
	maxNameRunes = 40
	maxDescRunes = 120
	maxURLLen    = 2048
	maxNoteRunes = 500
)

var (
	ErrInvalidName        = errors.New("nome do plugin deve ter de 1 a 40 caracteres")
	ErrInvalidDescription = errors.New("descrição do plugin deve ter de 1 a 120 caracteres")
	ErrInvalidIcon        = errors.New("ícone do plugin fora da lista permitida")
	ErrInvalidURL         = errors.New("a URL do painel deve usar https e ter até 2048 caracteres")
	ErrInvalidTransition  = errors.New("transição de status inválida")
	ErrNotFound           = errors.New("plugin não encontrado")
	ErrNotApproved        = errors.New("plugin não aprovado")
	ErrForbidden          = errors.New("sem permissão para esta ação com o plugin")
	ErrNoteRequired       = errors.New("retirar um plugin aprovado exige um motivo")
	ErrInvalidNote        = errors.New("o motivo deve ter até 500 caracteres")
	ErrInvalidHTML        = errors.New("a página do plugin deve ter de 1 letra a 512 KB, sem caracteres nulos")
	ErrInvalidPermission  = errors.New("permissão de plugin desconhecida")
	ErrInvalidSource      = errors.New("a origem do plugin deve ser url ou hosted")
	ErrPluginLimit        = errors.New("você já tem 10 plugins; apague um para criar outro")
	ErrNotHosted          = errors.New("este plugin fica no endereço do autor e não pode ser editado por aqui")
	ErrRemoved            = errors.New("este plugin foi tirado do ar pelo time da Salinha")
	ErrVersionChanged     = errors.New("o autor mudou a versão em revisão; abra a nova antes de decidir")
)

type Source string

const (
	SourceURL    Source = "url"
	SourceHosted Source = "hosted"
)

type Status string

const (
	// StatusDraft: rascunho, usado pelo autor sem pedir a vitrine.
	StatusDraft    Status = "draft"
	StatusPending  Status = "pending"
	StatusApproved Status = "approved"
	StatusRejected Status = "rejected"
	// StatusRemoved: o time tirou do ar para todos.
	StatusRemoved Status = "removed"
)

type Plugin struct {
	ID             string    `json:"id"`
	Name           string    `json:"name"`
	Description    string    `json:"description"`
	PanelURL       string    `json:"panel_url"`
	Icon           string    `json:"icon"`
	AuthorID       string    `json:"author_id"`
	AuthorUsername string    `json:"author_username"`
	Status         Status    `json:"status"`
	ReviewNote     *string   `json:"review_note"`
	ReviewedBy     *string   `json:"-"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
	Source         Source    `json:"source"`
	// Version é a última que o autor publicou; LiveVersion, a que os servidores usam.
	Version     int `json:"version"`
	LiveVersion int `json:"live_version"`
	// ReviewVersion: a versão que espera o time (nulo = nenhuma).
	ReviewVersion *int     `json:"review_version"`
	Permissions   []string `json:"permissions"`
	LinkEnabled   bool     `json:"link_enabled"`
	// AuthorSuspended: conta suspensa; o que não foi aprovado sai do ar.
	AuthorSuspended bool `json:"-"`
}

// Live diz se o plugin funciona nos servidores: aprovado, ou hospedado e não
// tirado do ar. O de URL sem aprovação nunca funciona, como sempre foi.
// A mesma regra está em SQL no liveSQL (repository.go).
func (p Plugin) Live() bool {
	if p.Status == StatusApproved {
		return true
	}
	return p.Source == SourceHosted && p.Status != StatusRemoved && !p.AuthorSuspended
}

// ForOthers tira da ficha o que é conversa entre o autor e o time.
func (p Plugin) ForOthers() Plugin {
	p.ReviewNote, p.ReviewVersion = nil, nil
	return p
}

// ServerPlugin é um plugin visto por um servidor, com a escolha de quem pediu.
type ServerPlugin struct {
	Plugin
	Enabled bool `json:"enabled"`
	// Granted são as permissões que a pessoa aceitou ao ligar.
	Granted []string `json:"granted"`
}

// OpenTo diz se a pessoa pode instalar o plugin: no ar e dela, da vitrine ou com
// o link ligado.
func (p Plugin) OpenTo(userID string) bool {
	return p.Live() && (p.Status == StatusApproved || p.LinkEnabled || p.AuthorID == userID)
}
