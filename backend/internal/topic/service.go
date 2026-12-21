package topic

import (
	"context"
	"errors"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/ratelimit"
)

type store interface {
	Find(ctx context.Context, viewerID, id string) (*Topic, error)
	FindBySource(ctx context.Context, viewerID, messageID string) (*Topic, error)
	SourceExists(ctx context.Context, parentID, messageID string) (bool, error)
	ListByParent(ctx context.Context, viewerID, parentID string, archived bool, after *Cursor, limit int) ([]Topic, error)
	ListActive(ctx context.Context, viewerID string, parents, forums []string, limit int) ([]Topic, error)
	Create(ctx context.Context, n NewTopic) (string, error)
	Update(ctx context.Context, id string, s stored) (locked bool, err error)
	Delete(ctx context.Context, id string) error
	Members(ctx context.Context, id string, limit int) ([]string, error)
	Join(ctx context.Context, id string, userIDs ...string) ([]string, error)
	Leave(ctx context.Context, id, userID string) (bool, error)
}

// Permissions: as permissões do canal pai e o índice dos tópicos (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	SetTopic(topicID string, ref permission.ChannelRef)
	ForgetTopic(topicID string)
}

// Channels lê o canal pai (channel.Service).
type Channels interface {
	FindByID(ctx context.Context, id string) (*channel.Channel, error)
}

// Events entrega os eventos (websocket.Hub).
type Events interface {
	PublishToChannelViewers(serverID, channelID, eventType string, payload any)
	PublishToOpenChannel(channelID, eventType string, payload any)
	PublishToUser(userID, eventType string, payload any)
}

// Slowmode é o modo lento do canal pai (message.Slowmode): abrir tópico gasta a
// vez, para o modo lento não ser driblado abrindo um tópico atrás do outro.
type Slowmode interface {
	Take(ctx context.Context, channelID, userID string) (time.Time, error)
	Release(channelID, userID string, at time.Time)
}

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

// TagRules confere as etiquetas de um post (forum.TagRules).
type TagRules interface {
	CheckTags(ctx context.Context, forumID string, tagIDs []string) error
}

// Deps junta o que o Service usa.
type Deps struct {
	Store    store
	Perms    Permissions
	Channels Channels
	Events   Events
	Slowmode Slowmode
	Audit    AuditRecorder
	Tags     TagRules
}

// Teto de tópicos (e posts) novos por pessoa, em qualquer canal.
const (
	createLimit  = 20
	createWindow = 10 * time.Minute
	limiterKeys  = 10000
)

type Service struct {
	Deps
	limiter *ratelimit.Limiter
	editing sync.Mutex
}

// writeTimeout: o prazo de uma gravação que não para se o pedido cair.
const writeTimeout = 10 * time.Second

// detached: o contexto do pedido sem o cancelamento dele. Gravação em mais de um
// passo não pode parar no meio porque a pessoa fechou o app.
func detached(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(ctx), writeTimeout)
}

func NewService(d Deps) *Service {
	return &Service{Deps: d, limiter: ratelimit.New(createLimit, createWindow, limiterKeys)}
}

// CreateInput: o pedido de criar tópico num canal de texto.
type CreateInput struct {
	Name               string
	SourceMessageID    *string
	AutoArchiveMinutes int
}

// Create abre um tópico num canal de texto, do zero ou a partir de uma mensagem.
func (s *Service) Create(ctx context.Context, userID, parentID string, in CreateInput) (*Topic, error) {
	parent, err := s.Parent(ctx, userID, parentID, channel.TypeText, permission.SendMessages)
	if err != nil {
		return nil, err
	}
	if err := s.checkSource(ctx, userID, parentID, in.SourceMessageID); err != nil {
		return nil, err
	}
	created, err := s.CreateIn(ctx, parent, NewTopic{
		Name: in.Name, OwnerID: userID, SourceMessageID: in.SourceMessageID, AutoArchiveMinutes: in.AutoArchiveMinutes,
	}, nil)
	if err != nil {
		return nil, err
	}
	s.Events.PublishToChannelViewers(created.ServerID, created.ParentID, "topic:create", topicEvent(created))
	return created, nil
}

// checkSource: a mensagem de origem existe no canal e ainda não abriu tópico.
func (s *Service) checkSource(ctx context.Context, userID, parentID string, messageID *string) error {
	if messageID == nil {
		return nil
	}
	ok, err := s.Store.SourceExists(ctx, parentID, *messageID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrInvalidSource
	}
	return s.alreadyOpened(ctx, userID, *messageID)
}

func (s *Service) alreadyOpened(ctx context.Context, userID, messageID string) error {
	existing, err := s.Store.FindBySource(ctx, userID, messageID)
	if errors.Is(err, ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return &ExistsError{Topic: existing}
}

// Parent: o canal do tipo pedido em que a pessoa tem want. Canal que ela não vê
// é "não encontrado"; canal de sistema não recebe tópico.
func (s *Service) Parent(ctx context.Context, userID, parentID, chType string, want int64) (*channel.Channel, error) {
	ch, err := s.Channels.FindByID(ctx, parentID)
	if err != nil {
		return nil, permission.ErrChannelNotFound
	}
	if _, err := s.require(ctx, ch.ServerID, ch.ID, userID, want); err != nil {
		return nil, err
	}
	if ch.Type != chType || ch.IsSystem {
		return nil, ErrInvalidParent
	}
	return ch, nil
}

// require: as permissões da pessoa no canal pai, se ela tem want.
func (s *Service) require(ctx context.Context, serverID, channelID, userID string, want int64) (int64, error) {
	snap, err := s.Perms.Snapshot(ctx, serverID)
	if err != nil {
		return 0, err
	}
	if snap.AgeBlocked(channelID, userID) && snap.CanList(channelID, userID) {
		return 0, permission.ErrAgeRestricted
	}
	perms := snap.Granted(channelID, userID)
	if perms&permission.ViewChannel == 0 {
		return 0, permission.ErrChannelNotFound
	}
	if !permission.Has(perms, want) {
		return perms, permission.Refusal(ctx, s.Perms, channelID, userID)
	}
	return perms, nil
}

// CreateIn grava o tópico num canal já conferido (Parent) e chama fill (nil =
// nada), que o fórum usa para a primeira mensagem do post. Se algo falha, o
// tópico não fica e a vez do modo lento volta. Quem chama avisa.
func (s *Service) CreateIn(ctx context.Context, parent *channel.Channel, n NewTopic, fill func(ctx context.Context, t *Topic) error) (*Topic, error) {
	if err := n.normalize(parent); err != nil {
		return nil, err
	}
	if _, ok := s.limiter.Allow(n.OwnerID); !ok {
		return nil, ErrTooMany
	}
	ctx, cancel := detached(ctx)
	defer cancel()
	takenAt, err := s.Slowmode.Take(ctx, parent.ID, n.OwnerID)
	if err != nil {
		s.limiter.Undo(n.OwnerID)
		return nil, err
	}
	created, err := s.saveAndFill(ctx, n, fill)
	if err != nil {
		s.Slowmode.Release(parent.ID, n.OwnerID, takenAt)
		s.limiter.Undo(n.OwnerID)
		return nil, err
	}
	return created, nil
}

func (s *Service) saveAndFill(ctx context.Context, n NewTopic, fill func(ctx context.Context, t *Topic) error) (*Topic, error) {
	created, err := s.save(ctx, n)
	if err != nil || fill == nil {
		return created, err
	}
	if err := fill(ctx, created); err != nil {
		s.discard(ctx, created.ID)
		return nil, err
	}
	return created, nil
}

// discard desfaz um tópico que ninguém viu ainda.
func (s *Service) discard(ctx context.Context, id string) {
	ctx, cancel := detached(ctx)
	defer cancel()
	if err := s.Store.Delete(ctx, id); err != nil {
		log.Printf("[topic] desfazendo %s: %v", id, err)
	}
	s.Perms.ForgetTopic(id)
}

func (n *NewTopic) normalize(parent *channel.Channel) error {
	name, err := CleanName(n.Name)
	if err != nil {
		return err
	}
	if n.AutoArchiveMinutes == 0 {
		n.AutoArchiveMinutes = DefaultAutoArchive
	}
	if !validArchive(n.AutoArchiveMinutes) {
		return ErrInvalidArchive
	}
	n.Name, n.ServerID, n.ParentID = name, parent.ServerID, parent.ID
	return nil
}

func (s *Service) save(ctx context.Context, n NewTopic) (*Topic, error) {
	id, err := s.Store.Create(ctx, n)
	if errors.Is(err, errSourceTaken) {
		if err := s.alreadyOpened(ctx, n.OwnerID, *n.SourceMessageID); err != nil {
			return nil, err
		}
		return nil, ErrInvalidSource // o outro tópico foi apagado no meio do caminho
	}
	if err != nil {
		return nil, err
	}
	s.Perms.SetTopic(id, permission.ChannelRef{ServerID: n.ServerID, ParentID: n.ParentID})
	created, err := s.Store.Find(ctx, n.OwnerID, id)
	if err != nil {
		s.discard(ctx, id)
	}
	return created, err
}

type event struct {
	ServerID string `json:"server_id"`
	ParentID string `json:"parent_id"`
	Topic    Topic  `json:"topic"`
}

func topicEvent(t *Topic) event {
	return event{ServerID: t.ServerID, ParentID: t.ParentID, Topic: t.ForEveryone()}
}

// Get: o tópico, para quem vê o canal pai.
func (s *Service) Get(ctx context.Context, userID, id string) (*Topic, error) {
	t, _, err := s.visible(ctx, userID, id)
	return t, err
}

// visible lê o tópico e as permissões da pessoa no canal pai.
func (s *Service) visible(ctx context.Context, userID, id string) (*Topic, int64, error) {
	t, err := s.Store.Find(ctx, userID, id)
	if err != nil {
		return nil, 0, err
	}
	perms, err := s.require(ctx, t.ServerID, t.ParentID, userID, 0)
	if errors.Is(err, permission.ErrAgeRestricted) {
		return nil, 0, err // o canal está na lista dela: o app mostra o aviso de idade
	}
	if err != nil {
		return nil, 0, ErrNotFound
	}
	return t, perms, nil
}

// Page é uma página de tópicos; NextCursor vazio = acabou.
type Page struct {
	Topics     []Topic `json:"topics"`
	NextCursor string  `json:"next_cursor,omitempty"`
}

// List: os tópicos do canal. Os arquivados pedem o histórico, como as mensagens.
func (s *Service) List(ctx context.Context, userID, parentID string, archived bool, after *Cursor, limit int) (Page, error) {
	ch, err := s.Channels.FindByID(ctx, parentID)
	if err != nil {
		return Page{}, permission.ErrChannelNotFound
	}
	perms, err := s.require(ctx, ch.ServerID, ch.ID, userID, 0)
	if err != nil {
		return Page{}, err
	}
	if archived && !permission.Has(perms, permission.ReadHistory) {
		return Page{Topics: []Topic{}}, nil
	}
	topics, err := s.Store.ListByParent(ctx, userID, parentID, archived, after, limit+1)
	if err != nil {
		return Page{}, err
	}
	if len(topics) <= limit {
		return Page{Topics: topics}, nil
	}
	last := topics[limit-1]
	return Page{Topics: topics[:limit], NextCursor: Cursor{At: last.LastActivityAt, ID: last.ID}.Encode()}, nil
}

// Active: os tópicos ativos dos canais que a pessoa vê, para a barra lateral.
func (s *Service) Active(ctx context.Context, userID, serverID string) ([]Topic, error) {
	snap, err := s.Perms.Snapshot(ctx, serverID)
	if err != nil {
		return nil, err
	}
	if !snap.IsMember(userID) {
		return nil, permission.ErrNotMember
	}
	parents, forums := []string{}, []string{}
	for id := range snap.VisibleChannels(userID) {
		switch snap.Channels[id].Type {
		case permission.ChannelText:
			parents = append(parents, id)
		case permission.ChannelForum:
			forums = append(forums, id)
		}
	}
	return s.Store.ListActive(ctx, userID, parents, forums, ActiveLimit)
}
