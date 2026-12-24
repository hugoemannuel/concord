package plugin

import "context"

type pageStore interface {
	LivePage(ctx context.Context, pluginID string) (Page, error)
}

// Pages entrega a página que um iframe do app abre: a versão no ar ou uma prévia.
type Pages struct {
	store    pageStore
	previews *Previews
}

func NewPages(store pageStore, previews *Previews) *Pages {
	return &Pages{store: store, previews: previews}
}

// Live é a página que os servidores usam. Versão que o time ainda não aprovou
// nunca sai por aqui: autor e time a veem pela prévia.
func (s *Pages) Live(ctx context.Context, pluginID string) (Page, error) {
	if err := checkPluginID(pluginID); err != nil {
		return Page{}, err
	}
	return s.store.LivePage(ctx, pluginID)
}

func (s *Pages) Preview(token string) (Page, error) { return s.previews.Get(token) }

// PutPreview guarda uma prévia por owner (a pessoa, e a pessoa testando).
func (s *Pages) PutPreview(owner string, page Page) (string, error) {
	return s.previews.Put(owner, page)
}
