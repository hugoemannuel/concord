package plugin

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

const maxReportRunes = 500

var (
	ErrInvalidReport   = errors.New("escolha um motivo da lista e escreva até 500 caracteres")
	ErrOwnPlugin       = errors.New("você não pode denunciar o próprio plugin")
	ErrAlreadyReported = errors.New("você já denunciou este plugin; o time vai olhar")
)

// ReportReasons: os motivos, iguais ao CHECK da tabela.
var ReportReasons = []string{"golpe", "dados", "ofensivo", "quebrado", "outro"}

// ReportInput é o que a pessoa envia.
type ReportInput struct {
	Reason  string `json:"reason"`
	Details string `json:"details"`
}

// Report é uma denúncia em aberto, como o time a vê.
type Report struct {
	ID               string    `json:"id"`
	PluginID         string    `json:"plugin_id"`
	PluginName       string    `json:"plugin_name"`
	Version          int       `json:"version"`
	Reason           string    `json:"reason"`
	Details          string    `json:"details"`
	ReporterUsername string    `json:"reporter_username"`
	CreatedAt        time.Time `json:"created_at"`
}

type reportStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	SeesPlugin(ctx context.Context, userID, pluginID string) (bool, error)
	CreateReport(ctx context.Context, p Plugin, userID string, in ReportInput) error
	OpenReports(ctx context.Context) ([]Report, error)
	ResolveReports(ctx context.Context, pluginID, userID string) error
}

// Reports são as denúncias de plugins, que só o time lê.
type Reports struct {
	store reportStore
	team  Team
}

func NewReports(store reportStore, team Team) *Reports {
	return &Reports{store: store, team: team}
}

// Create denuncia um plugin que a pessoa consegue ver.
func (s *Reports) Create(ctx context.Context, userID, pluginID string, in ReportInput) error {
	in.Details = strings.TrimSpace(in.Details)
	if !slices.Contains(ReportReasons, in.Reason) || utf8.RuneCountInString(in.Details) > maxReportRunes {
		return ErrInvalidReport
	}
	if err := checkPluginID(pluginID); err != nil {
		return err
	}
	p, err := s.store.Get(ctx, pluginID)
	if err != nil {
		return err
	}
	if p.AuthorID == userID {
		return ErrOwnPlugin
	}
	if err := s.visible(ctx, p, userID); err != nil {
		return err
	}
	return s.store.CreateReport(ctx, p, userID, in)
}

// visible: pela vitrine, pelo link ou instalado num servidor da pessoa.
func (s *Reports) visible(ctx context.Context, p Plugin, userID string) error {
	if p.OpenTo(userID) {
		return nil
	}
	ok, err := s.store.SeesPlugin(ctx, userID, p.ID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotFound
	}
	return nil
}

// Open lista as denúncias em aberto.
func (s *Reports) Open(ctx context.Context, userID string) ([]Report, error) {
	if !s.team.Has(userID) {
		return nil, ErrForbidden
	}
	list, err := s.store.OpenReports(ctx)
	if list == nil {
		list = []Report{}
	}
	return list, err
}

// Resolve fecha todas as denúncias em aberto de um plugin.
func (s *Reports) Resolve(ctx context.Context, userID, pluginID string) error {
	if !s.team.Has(userID) {
		return ErrForbidden
	}
	if err := checkPluginID(pluginID); err != nil {
		return err
	}
	return s.store.ResolveReports(ctx, pluginID, userID)
}
