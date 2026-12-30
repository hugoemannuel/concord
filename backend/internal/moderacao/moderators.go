package moderacao

import "context"

// AccessEvent avisa a pessoa de que o acesso dela à moderação mudou (o app
// pergunta de novo em GET /salinha/moderation/access).
const AccessEvent = "moderation:access"

type moderatorStore interface {
	AddModerator(ctx context.Context, userID string) (bool, error)
	RemoveModerator(ctx context.Context, userID string) (bool, error)
}

// UserPublisher entrega um evento a uma pessoa (websocket.Hub).
type UserPublisher interface {
	PublishToUser(userID, eventType string, payload any)
}

// Moderators dá e tira o papel de moderador global (ADR 0160). Quem pode
// chamar e a auditoria ficam no painel do time (admin.Actions).
type Moderators struct {
	store moderatorStore
	pub   UserPublisher
}

func NewModerators(store moderatorStore, pub UserPublisher) *Moderators {
	return &Moderators{store: store, pub: pub}
}

func (m *Moderators) GrantModerator(ctx context.Context, userID string) (bool, error) {
	return m.changed(userID)(m.store.AddModerator(ctx, userID))
}

func (m *Moderators) RevokeModerator(ctx context.Context, userID string) (bool, error) {
	return m.changed(userID)(m.store.RemoveModerator(ctx, userID))
}

func (m *Moderators) changed(userID string) func(bool, error) (bool, error) {
	return func(changed bool, err error) (bool, error) {
		if err != nil || !changed {
			return false, err
		}
		m.pub.PublishToUser(userID, AccessEvent, nil)
		return true, nil
	}
}
