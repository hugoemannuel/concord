package topic

import (
	"context"
	"errors"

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
	if err := s.rulesAccepted(ctx, before, userID); err != nil {
		return nil, err
	}
	moderator := permission.Has(perms, permission.ManageMessages)
	if err := canEdit(before, userID, perms, change); err != nil {
		return nil, err
	}
	if err := s.checkChange(ctx, before, &change); err != nil {
		return nil, err
	}
	if change.empty() {
		return before, nil
	}
	if err := s.update(ctx, before, stored{Change: change, Moderator: moderator}); err != nil {
		return nil, err
	}
	after, err := s.Store.Find(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	s.Events.PublishToChannelViewers(after.ServerID, after.ParentID, "topic:update", topicEvent(after))
	s.recordEdit(ctx, userID, before, after)
	return after, nil
}

// update grava e leva o cadeado para o índice de permissões. Um de cada vez, para
// a memória ficar com o que o banco decidiu por último; e sem seguir o pedido,
// que pode cair no meio.
func (s *Service) update(ctx context.Context, t *Topic, change stored) error {
	ctx, cancel := detached(ctx)
	defer cancel()
	s.editing.Lock()
	defer s.editing.Unlock()
	locked, err := s.Store.Update(ctx, t.ID, change)
	if err != nil {
		s.Perms.ForgetTopic(t.ID) // na dúvida, a próxima checagem lê do banco
		return err
	}
	s.Perms.SetTopic(t.ID, permission.ChannelRef{ServerID: t.ServerID, ParentID: t.ParentID, Locked: locked})
	return nil
}

// canEdit: quem modera pode tudo; quem criou, tudo menos fixar, enquanto pode
// escrever no canal e a moderação não fechou.
func canEdit(t *Topic, userID string, perms int64, change Change) error {
	switch {
	case permission.Has(perms, permission.ManageMessages):
		return nil
	case t.OwnerID != userID || change.Pinned != nil || !permission.Has(perms, permission.SendMessages):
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
	if change.TagIDs == nil {
		return nil
	}
	return s.Tags.CheckTags(ctx, parent.ID, *change.TagIDs)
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
	if err := s.Store.Delete(ctx, t.ID); err != nil {
		return err
	}
	s.Perms.ForgetTopic(t.ID)
	s.Events.PublishToChannelViewers(t.ServerID, t.ParentID, "topic:delete", map[string]string{
		"server_id": t.ServerID, "parent_id": t.ParentID, "topic_id": t.ID,
	})
	s.record(ctx, audit.ChannelDelete, userID, t, []audit.Change{{Field: "type", Before: channel.TypeTopic}})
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

// rulesAccepted: quem ainda não aceitou as regras do servidor só lê (ADR 0119).
// Seguir pede só ver o canal, então confere aqui.
func (s *Service) rulesAccepted(ctx context.Context, t *Topic, userID string) error {
	err := permission.Refusal(ctx, s.Perms, t.ParentID, userID)
	if errors.Is(err, permission.ErrRulesPending) {
		return err
	}
	return nil
}

// Follow entra no tópico: passa a receber não lida e notificação.
func (s *Service) Follow(ctx context.Context, userID, id string) (*Topic, error) {
	t, _, err := s.visible(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	if err := s.rulesAccepted(ctx, t, userID); err != nil {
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
