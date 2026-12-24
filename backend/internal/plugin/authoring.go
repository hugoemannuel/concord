package plugin

import (
	"context"
	"log"
)

// MaxPerAuthor: quantos plugins uma conta pode ter.
const MaxPerAuthor = 10

type authoringStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	Create(ctx context.Context, authorID string, d Draft, limit int) (Plugin, error)
	Publish(ctx context.Context, id string, d Draft) (Plugin, error)
	Versions(ctx context.Context, id string) ([]Version, error)
	VersionHTML(ctx context.Context, id string, version int) (Version, error)
	SetLink(ctx context.Context, id string, on bool) error
	RequestListing(ctx context.Context, id string) error
	CancelListing(ctx context.Context, id string) error
	Delete(ctx context.Context, id string) error
	ServersWith(ctx context.Context, pluginID string) ([]string, error)
}

// Authoring é o que o autor faz com o próprio plugin.
type Authoring struct {
	store authoringStore
	pub   Publisher
	team  Team
}

func NewAuthoring(store authoringStore, pub Publisher, team Team) *Authoring {
	return &Authoring{store: store, pub: pub, team: team}
}

// Create valida e grava a ficha.
func (s *Authoring) Create(ctx context.Context, userID string, d Draft) (Plugin, error) {
	d, err := ValidateDraft(d)
	if err != nil {
		return Plugin{}, err
	}
	return s.store.Create(ctx, userID, d, MaxPerAuthor)
}

// Publish grava uma versão nova e, se ela já vale, avisa os servidores.
func (s *Authoring) Publish(ctx context.Context, userID, pluginID string, d Draft) (Plugin, error) {
	if _, err := s.editable(ctx, userID, pluginID); err != nil {
		return Plugin{}, err
	}
	d.Source = SourceHosted
	d, err := ValidateDraft(d)
	if err != nil {
		return Plugin{}, err
	}
	p, err := s.store.Publish(ctx, pluginID, d)
	if err != nil {
		return Plugin{}, err
	}
	if p.Status != StatusApproved {
		s.notify(ctx, pluginID)
	}
	return p, nil
}

// Versions lista as versões guardadas, para o autor e o time.
func (s *Authoring) Versions(ctx context.Context, userID, pluginID string) ([]Version, error) {
	if err := s.readable(ctx, userID, pluginID); err != nil {
		return nil, err
	}
	list, err := s.store.Versions(ctx, pluginID)
	if list == nil {
		list = []Version{}
	}
	return list, err
}

// Version abre uma versão com o HTML, para o autor e o time.
func (s *Authoring) Version(ctx context.Context, userID, pluginID string, version int) (Version, error) {
	if err := s.readable(ctx, userID, pluginID); err != nil {
		return Version{}, err
	}
	return s.store.VersionHTML(ctx, pluginID, version)
}

// SetLink liga ou desliga "quem tem o link pode instalar".
func (s *Authoring) SetLink(ctx context.Context, userID, pluginID string, on bool) (Plugin, error) {
	return s.change(ctx, userID, pluginID, func() error { return s.store.SetLink(ctx, pluginID, on) })
}

// RequestListing pede a vitrine com a última versão publicada.
func (s *Authoring) RequestListing(ctx context.Context, userID, pluginID string) (Plugin, error) {
	return s.change(ctx, userID, pluginID, func() error { return s.store.RequestListing(ctx, pluginID) })
}

// CancelListing desiste do pedido.
func (s *Authoring) CancelListing(ctx context.Context, userID, pluginID string) (Plugin, error) {
	return s.change(ctx, userID, pluginID, func() error { return s.store.CancelListing(ctx, pluginID) })
}

func (s *Authoring) change(ctx context.Context, userID, pluginID string, apply func() error) (Plugin, error) {
	if _, err := s.editable(ctx, userID, pluginID); err != nil {
		return Plugin{}, err
	}
	if err := apply(); err != nil {
		return Plugin{}, err
	}
	return s.store.Get(ctx, pluginID)
}

// Delete apaga o plugin de vez. Vale até para o que o time tirou do ar.
func (s *Authoring) Delete(ctx context.Context, userID, pluginID string) error {
	if _, err := s.owned(ctx, userID, pluginID); err != nil {
		return err
	}
	servers, err := s.store.ServersWith(ctx, pluginID)
	if err != nil {
		return err
	}
	if err := s.store.Delete(ctx, pluginID); err != nil {
		return err
	}
	emitServers(s.pub, servers)
	return nil
}

func (s *Authoring) notify(ctx context.Context, pluginID string) {
	servers, err := s.store.ServersWith(ctx, pluginID)
	if err != nil {
		log.Printf("plugin: versão de %s salva, mas listar servidores falhou: %v", pluginID, err)
		return
	}
	emitServers(s.pub, servers)
}

// owned: a ficha, se for de quem pede. De outra pessoa, é como se não existisse.
func (s *Authoring) owned(ctx context.Context, userID, pluginID string) (Plugin, error) {
	if err := checkPluginID(pluginID); err != nil {
		return Plugin{}, err
	}
	p, err := s.store.Get(ctx, pluginID)
	if err != nil {
		return Plugin{}, err
	}
	if p.AuthorID != userID {
		return Plugin{}, ErrNotFound
	}
	return p, nil
}

func (s *Authoring) editable(ctx context.Context, userID, pluginID string) (Plugin, error) {
	p, err := s.owned(ctx, userID, pluginID)
	if err != nil {
		return Plugin{}, err
	}
	if p.Source != SourceHosted {
		return Plugin{}, ErrNotHosted
	}
	if p.Status == StatusRemoved {
		return Plugin{}, ErrRemoved
	}
	return p, nil
}

func (s *Authoring) readable(ctx context.Context, userID, pluginID string) error {
	if s.team.Has(userID) {
		return checkPluginID(pluginID)
	}
	_, err := s.owned(ctx, userID, pluginID)
	return err
}
