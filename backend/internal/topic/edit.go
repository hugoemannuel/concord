package topic

import (
	"context"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
)

// Renomear, fechar, fixar, etiquetar e apagar. Sem bit de permissão novo: quem
// criou renomeia, fecha e etiqueta; quem tem MANAGE_MESSAGES faz tudo.

// Edit aplica a mudança e avisa quem vê o canal.
func (s *Service) Edit(ctx context.Context, userID, id string, change Change) (*Topic, error) {
	before, perms, err := s.visible(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	moderator := permission.Has(perms, permission.ManageMessages)
	if err := canEdit(before, userID, moderator, change); err != nil {
		return nil, err
	}
	if err := s.checkChange(ctx, before, &change); err != nil {
		return nil, err
	}
	if change.empty() {
		return before, nil
	}
	// Fechado por quem modera só reabre por quem modera.
	locked := change.Closed != nil && *change.Closed && moderator
	if err := s.Store.Update(ctx, id, stored{Change: change, Locked: locked}); err != nil {
		return nil, err
	}
	after, err := s.Store.Find(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	s.Perms.SetTopic(id, permission.ChannelRef{ServerID: after.ServerID, ParentID: after.ParentID, Locked: after.Locked})
	s.Events.PublishToChannelViewers(after.ServerID, after.ParentID, "topic:update", topicEvent(after))
	s.recordEdit(ctx, userID, before, after)
	return after, nil
}

// canEdit: quem modera pode tudo; quem criou, tudo menos fixar, e nada depois
// que a moderação fechou.
func canEdit(t *Topic, userID string, moderator bool, change Change) error {
	switch {
	case moderator:
		return nil
	case t.OwnerID != userID || change.Pinned != nil:
		return permission.ErrMissingPermission
	case t.Locked:
		return ErrLocked
	}
	return nil
}

// checkChange confere os valores e arruma o nome.
func (s *Service) checkChange(ctx context.Context, t *Topic, change *Change) error {
	if change.Name != nil {
		name, err := CleanName(*change.Name)
		if err != nil {
			return err
		}
		change.Name = &name
	}
	if change.AutoArchiveMinutes != nil && !validArchive(*change.AutoArchiveMinutes) {
		return ErrInvalidArchive
	}
	if !change.forumOnly() {
		return nil
	}
	parent, err := s.Channels.FindByID(ctx, t.ParentID)
	if err != nil {
		return err
	}
	if parent.Type != channel.TypeForum {
		return ErrInvalidChange
	}
	return nil
}

// Delete apaga o tópico e as mensagens dele. Só quem modera.
func (s *Service) Delete(ctx context.Context, userID, id string) error {
	t, perms, err := s.visible(ctx, userID, id)
	if err != nil {
		return err
	}
	if !permission.Has(perms, permission.ManageMessages) {
		return permission.ErrMissingPermission
	}
	if err := s.Discard(ctx, t); err != nil {
		return err
	}
	s.record(ctx, audit.ChannelDelete, userID, t, []audit.Change{{Field: "type", Before: channel.TypeTopic}})
	return nil
}

// Discard apaga o tópico sem conferir permissão: o fórum desfaz por aqui o post
// cuja primeira mensagem não saiu.
func (s *Service) Discard(ctx context.Context, t *Topic) error {
	if err := s.Store.Delete(ctx, t.ID); err != nil {
		return err
	}
	s.Perms.ForgetTopic(t.ID)
	s.Events.PublishToChannelViewers(t.ServerID, t.ParentID, "topic:delete", map[string]string{
		"server_id": t.ServerID, "parent_id": t.ParentID, "topic_id": t.ID,
	})
	return nil
}

// recordEdit: só o que a moderação faz no tópico dos outros vai para o registro.
func (s *Service) recordEdit(ctx context.Context, actorID string, before, after *Topic) {
	changes := audit.Diff(nil, "name", before.Name, after.Name)
	changes = audit.Diff(changes, "locked", before.Locked, after.Locked)
	changes = audit.Diff(changes, "pinned", before.Pinned, after.Pinned)
	if len(changes) > 0 {
		s.record(ctx, audit.ChannelUpdate, actorID, after, changes)
	}
}

func (s *Service) record(ctx context.Context, action audit.Action, actorID string, t *Topic, changes []audit.Change) {
	if s.Audit == nil || t.OwnerID == actorID {
		return
	}
	s.Audit.Record(ctx, audit.Event{
		ServerID: t.ServerID, ActorID: actorID, Action: action,
		TargetType: audit.TargetChannel, TargetID: t.ID, TargetName: t.Name, Changes: changes,
	})
}

// Members: quem participa (até MembersLimit).
func (s *Service) Members(ctx context.Context, userID, id string) ([]string, error) {
	if _, _, err := s.visible(ctx, userID, id); err != nil {
		return nil, err
	}
	return s.Store.Members(ctx, id, MembersLimit)
}

// Follow entra no tópico: passa a receber não lida e notificação.
func (s *Service) Follow(ctx context.Context, userID, id string) (*Topic, error) {
	if _, _, err := s.visible(ctx, userID, id); err != nil {
		return nil, err
	}
	if _, err := s.Store.Join(ctx, id, userID); err != nil {
		return nil, err
	}
	return s.membershipChanged(ctx, userID, id, "topic:joined")
}

// Leave sai do tópico. Escrever ou ser mencionado põe a pessoa de volta.
func (s *Service) Leave(ctx context.Context, userID, id string) (*Topic, error) {
	if _, _, err := s.visible(ctx, userID, id); err != nil {
		return nil, err
	}
	if _, err := s.Store.Leave(ctx, id, userID); err != nil {
		return nil, err
	}
	return s.membershipChanged(ctx, userID, id, "topic:left")
}

// membershipChanged avisa as outras janelas da própria pessoa.
func (s *Service) membershipChanged(ctx context.Context, userID, id, eventType string) (*Topic, error) {
	t, err := s.Store.Find(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	s.Events.PublishToUser(userID, eventType, event{ServerID: t.ServerID, ParentID: t.ParentID, Topic: *t})
	return t, nil
}
