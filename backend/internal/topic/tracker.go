package topic

import (
	"context"
	"log"
	"slices"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// Tracker acompanha as mensagens dos tópicos no caminho da publicação: conta,
// reabre o arquivado, põe no tópico quem escreveu e quem foi mencionado, e diz
// ao hub e ao push quem deve ser avisado. O pacote message não sabe que tópico
// existe.
type Tracker struct {
	store    trackerStore
	perms    TrackerPermissions
	mentions Mentions
	events   Events
}

type trackerStore interface {
	Find(ctx context.Context, viewerID, id string) (*Topic, error)
	AllMembers(ctx context.Context, id string) ([]string, error)
	Join(ctx context.Context, id string, userIDs ...string) ([]string, error)
	Touch(ctx context.Context, id string) (reopened bool, err error)
	Untouch(ctx context.Context, id string) error
}

// TrackerPermissions: de quem o tópico é filho e quem vê o canal pai.
type TrackerPermissions interface {
	ParentChannel(ctx context.Context, channelID string) string
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
}

// Mentions acha as pessoas citadas pelo @nick (push.Mentions).
type Mentions interface {
	MentionedUserIDs(ctx context.Context, serverID string, m message.Message) ([]string, error)
}

func NewTracker(store trackerStore, perms TrackerPermissions, mentions Mentions, events Events) *Tracker {
	return &Tracker{store: store, perms: perms, mentions: mentions, events: events}
}

// trackTimeout: a publicação não segue o contexto do pedido (a mensagem já está
// gravada quando chega aqui).
const trackTimeout = 5 * time.Second

type publisher struct {
	message.EventPublisher
	tracker *Tracker
}

// WrapMessages põe o Tracker na frente de quem publica as mensagens.
func WrapMessages(inner message.EventPublisher, tracker *Tracker) message.EventPublisher {
	return publisher{EventPublisher: inner, tracker: tracker}
}

func (p publisher) PublishMessageCreate(ev message.CreateEvent) {
	ctx, cancel := context.WithTimeout(context.Background(), trackTimeout)
	defer cancel()
	if !p.tracker.isTopic(ctx, ev.ChannelID) {
		p.EventPublisher.PublishMessageCreate(ev)
		return
	}
	reopened := p.tracker.arrived(ctx, &ev)
	p.EventPublisher.PublishMessageCreate(ev)
	p.tracker.announce(ctx, *ev.ChannelID, reopened)
}

func (p publisher) PublishMessageDelete(ev message.DeleteEvent) {
	p.EventPublisher.PublishMessageDelete(ev)
	ctx, cancel := context.WithTimeout(context.Background(), trackTimeout)
	defer cancel()
	if !p.tracker.isTopic(ctx, ev.ChannelID) {
		return
	}
	if err := p.tracker.store.Untouch(ctx, *ev.ChannelID); err != nil {
		log.Printf("[topic] contagem de %s: %v", *ev.ChannelID, err)
	}
	p.tracker.announce(ctx, *ev.ChannelID, false)
}

func (t *Tracker) isTopic(ctx context.Context, channelID *string) bool {
	return channelID != nil && t.perms.ParentChannel(ctx, *channelID) != *channelID
}

// arrived atualiza o tópico e preenche ev.Topic. Mesmo com erro a mensagem sai:
// quem está com o tópico aberto a recebe.
func (t *Tracker) arrived(ctx context.Context, ev *message.CreateEvent) (reopened bool) {
	id := *ev.ChannelID
	ev.Topic = &message.TopicDelivery{ID: id, ParentID: t.perms.ParentChannel(ctx, id)}
	reopened, err := t.store.Touch(ctx, id)
	if err != nil {
		log.Printf("[topic] atividade de %s: %v", id, err)
		return false
	}
	snap, err := t.perms.Snapshot(ctx, ev.ServerID)
	if err != nil {
		log.Printf("[topic] permissões de %s: %v", ev.ServerID, err)
		return reopened
	}
	joined := t.join(ctx, snap, ev)
	members, err := t.store.AllMembers(ctx, id)
	if err != nil {
		log.Printf("[topic] participantes de %s: %v", id, err)
	}
	ev.Topic.MemberIDs, ev.Topic.MentionedIDs = members, massMentioned(snap, ev.Message)
	t.describe(ctx, ev, joined)
	return reopened
}

// join põe no tópico quem escreveu e quem foi citado pelo nome e vê o canal.
// Aviso de sistema não põe ninguém.
func (t *Tracker) join(ctx context.Context, snap *permission.Snapshot, ev *message.CreateEvent) []string {
	if ev.Message.SystemKind != nil {
		return nil
	}
	mentioned, err := t.mentions.MentionedUserIDs(ctx, ev.ServerID, ev.Message)
	if err != nil {
		log.Printf("[topic] menções de %s: %v", ev.Message.ID, err)
	}
	people := slices.DeleteFunc(append(mentioned, ev.Message.AuthorID), func(id string) bool {
		return !snap.CanView(ev.Topic.ParentID, id)
	})
	if len(people) == 0 {
		return nil
	}
	joined, err := t.store.Join(ctx, ev.Topic.ID, people...)
	if err != nil {
		log.Printf("[topic] participantes novos de %s: %v", ev.Topic.ID, err)
	}
	return joined
}

// massMentioned: @all, @here e cargo avisam quem marcam sem pôr no tópico.
func massMentioned(snap *permission.Snapshot, m message.Message) []string {
	roles := map[string]bool{}
	for _, role := range m.MentionRoles {
		roles[role.ID] = true
	}
	if m.MentionEveryone == nil && len(roles) == 0 {
		return nil
	}
	var ids []string
	for userID, roleIDs := range snap.MemberRoles {
		if m.MentionEveryone != nil || slices.ContainsFunc(roleIDs, func(id string) bool { return roles[id] }) {
			ids = append(ids, userID)
		}
	}
	return ids
}

// describe lê o tópico para o evento e avisa quem acabou de entrar nele.
func (t *Tracker) describe(ctx context.Context, ev *message.CreateEvent, joined []string) {
	found, err := t.store.Find(ctx, "", ev.Topic.ID)
	if err != nil {
		log.Printf("[topic] lendo %s: %v", ev.Topic.ID, err)
		return
	}
	view := found.ForEveryone()
	ev.Topic.Name, ev.Topic.View = found.Name, view
	yes := true
	mine := view
	mine.Joined = &yes
	for _, userID := range joined {
		t.events.PublishToUser(userID, "topic:joined", event{ServerID: found.ServerID, ParentID: found.ParentID, Topic: mine})
	}
}

// announce leva a contagem nova ao cartão e à lista de quem está com o canal
// aberto. Reaberto, volta para a barra lateral de todo mundo que vê o canal.
func (t *Tracker) announce(ctx context.Context, id string, reopened bool) {
	found, err := t.store.Find(ctx, "", id)
	if err != nil {
		return // apagado junto com a última mensagem: nada a avisar
	}
	if reopened {
		t.events.PublishToChannelViewers(found.ServerID, found.ParentID, "topic:update", topicEvent(found))
		return
	}
	t.events.PublishToOpenChannel(found.ParentID, "topic:activity", topicEvent(found))
}
