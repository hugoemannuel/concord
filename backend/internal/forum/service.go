package forum

import (
	"context"
	"log"
	"strings"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/topic"
)

type store interface {
	Settings(ctx context.Context, channelID string) (Settings, error)
	SaveSettings(ctx context.Context, s Settings) error
	Posts(ctx context.Context, viewerID, channelID string, f Filter) ([]Post, error)
	Pinned(ctx context.Context, viewerID, channelID string, f Filter) ([]Post, error)
	Post(ctx context.Context, viewerID, topicID string) (*Post, error)
	MoveAttachments(ctx context.Context, userID, from, to string, ids []string) (int, error)
	SetFirstMessage(ctx context.Context, topicID, messageID string) error
}

// Topics é o que o fórum usa de internal/topic.
type Topics interface {
	Parent(ctx context.Context, userID, parentID, chType string, want int64) (*channel.Channel, error)
	CreateIn(ctx context.Context, parent *channel.Channel, n topic.NewTopic, fill func(ctx context.Context, t *topic.Topic) error) (*topic.Topic, error)
}

// Messages grava a primeira mensagem do post (message.Service).
type Messages interface {
	CreateChannelMessageWithRoles(ctx context.Context, channelID string, authorID string, content string, replyToID *string, attachmentIDs []string, stickerID *string, gifURL *string, gifMetadata *message.GifMetadata, mentionRoleIDs []string) (*message.Message, error)
}

// Events entrega os eventos a quem vê o fórum (websocket.Hub).
type Events interface {
	PublishToChannelViewers(serverID, channelID, eventType string, payload any)
}

// Deps junta o que o Service usa.
type Deps struct {
	Store    store
	Topics   Topics
	Messages Messages
	Events   Events
	Audit    topic.AuditRecorder
}

type Service struct{ Deps }

func NewService(d Deps) *Service { return &Service{d} }

// Settings: os ajustes, para quem vê o fórum.
func (s *Service) Settings(ctx context.Context, userID, channelID string) (Settings, error) {
	if _, err := s.Topics.Parent(ctx, userID, channelID, channel.TypeForum, 0); err != nil {
		return Settings{}, err
	}
	return s.Store.Settings(ctx, channelID)
}

// SaveSettings: quem gerencia o canal troca diretrizes, etiquetas e ordem.
func (s *Service) SaveSettings(ctx context.Context, userID, channelID string, in Settings) (Settings, error) {
	forum, err := s.Topics.Parent(ctx, userID, channelID, channel.TypeForum, permission.ManageChannels)
	if err != nil {
		return Settings{}, err
	}
	if err := in.normalize(); err != nil {
		return Settings{}, err
	}
	in.ChannelID = channelID
	before, err := s.Store.Settings(ctx, channelID)
	if err != nil {
		return Settings{}, err
	}
	if err := s.Store.SaveSettings(ctx, in); err != nil {
		return Settings{}, err
	}
	after, err := s.Store.Settings(ctx, channelID)
	if err != nil {
		return Settings{}, err
	}
	s.Events.PublishToChannelViewers(forum.ServerID, channelID, "forum:update", map[string]any{"server_id": forum.ServerID, "settings": after})
	s.record(ctx, userID, forum, before, after)
	return after, nil
}

func (s *Service) record(ctx context.Context, userID string, forum *channel.Channel, before, after Settings) {
	changes := audit.Diff(nil, "guidelines", before.Guidelines, after.Guidelines)
	changes = audit.Diff(changes, "default_sort", before.DefaultSort, after.DefaultSort)
	changes = audit.Diff(changes, "require_tag", before.RequireTag, after.RequireTag)
	changes = audit.Diff(changes, "tags", tagNames(before.Tags), tagNames(after.Tags))
	if s.Audit == nil || len(changes) == 0 {
		return
	}
	s.Audit.Record(ctx, audit.Event{
		ServerID: forum.ServerID, ActorID: userID, Action: audit.ChannelUpdate,
		TargetType: audit.TargetChannel, TargetID: forum.ID, TargetName: forum.Name, Changes: changes,
	})
}

func tagNames(tags []Tag) string {
	names := make([]string, len(tags))
	for i, tag := range tags {
		names[i] = tag.Name
	}
	return strings.Join(names, ", ")
}

// List: uma página de posts. Sem ler o histórico a lista vem vazia, como o canal.
func (s *Service) List(ctx context.Context, userID, channelID string, f Filter) (Page, error) {
	page := Page{Pinned: []Post{}, Posts: []Post{}}
	if _, err := s.Topics.Parent(ctx, userID, channelID, channel.TypeForum, 0); err != nil {
		return page, err
	}
	if _, err := s.Topics.Parent(ctx, userID, channelID, channel.TypeForum, permission.ReadHistory); err != nil {
		return page, nil
	}
	var err error
	if f.Cursor == nil {
		if page.Pinned, err = s.Store.Pinned(ctx, userID, channelID, f); err != nil {
			return page, err
		}
	}
	limit := f.Limit
	f.Limit++ // um a mais diz se há outra página
	page.Posts, err = s.Store.Posts(ctx, userID, channelID, f)
	if len(page.Posts) > limit {
		page.Posts = page.Posts[:limit]
		page.NextCursor = cursorOf(page.Posts[limit-1], f.Sort).Encode()
	}
	return page, err
}

func cursorOf(p Post, sort string) topic.Cursor {
	if sort == SortCreated {
		return topic.Cursor{At: p.CreatedAt, ID: p.ID}
	}
	return topic.Cursor{At: p.LastActivityAt, ID: p.ID}
}

// Create abre um post: o tópico, a primeira mensagem e o aviso a quem vê o fórum.
// Se a mensagem não sai, o post não fica.
func (s *Service) Create(ctx context.Context, userID, channelID string, in NewPost) (*Post, error) {
	want := permission.SendMessages
	if len(in.AttachmentIDs) > 0 {
		want |= permission.AttachFiles
	}
	forum, err := s.Topics.Parent(ctx, userID, channelID, channel.TypeForum, want)
	if err != nil {
		return nil, err
	}
	settings, err := s.Store.Settings(ctx, channelID)
	if err != nil {
		return nil, err
	}
	if err := settings.checkTags(in.TagIDs); err != nil {
		return nil, err
	}
	created, err := s.Topics.CreateIn(ctx, forum, topic.NewTopic{Name: in.Title, OwnerID: userID, TagIDs: in.TagIDs},
		func(ctx context.Context, t *topic.Topic) error {
			err := s.firstMessage(ctx, userID, t, in)
			if err != nil {
				s.giveBack(ctx, userID, t, in.AttachmentIDs)
			}
			return err
		})
	if err != nil {
		return nil, err
	}
	return s.announce(context.WithoutCancel(ctx), userID, created.ID)
}

// firstMessage leva os anexos do fórum para o tópico e grava a mensagem.
func (s *Service) firstMessage(ctx context.Context, userID string, t *topic.Topic, in NewPost) error {
	if len(in.AttachmentIDs) > 0 {
		moved, err := s.Store.MoveAttachments(ctx, userID, t.ParentID, t.ID, in.AttachmentIDs)
		if err != nil {
			return err
		}
		if moved != len(in.AttachmentIDs) {
			return message.ErrInvalidAttachment
		}
	}
	msg, err := s.Messages.CreateChannelMessageWithRoles(ctx, t.ID, userID, in.Content, nil, in.AttachmentIDs, in.StickerID, in.GifURL, in.GifMetadata, in.MentionRoleIDs)
	if err != nil {
		return err
	}
	return s.Store.SetFirstMessage(ctx, t.ID, msg.ID)
}

// giveBack devolve os anexos ao fórum antes de o tópico sumir: a pessoa tenta de
// novo sem reenviar.
func (s *Service) giveBack(ctx context.Context, userID string, t *topic.Topic, attachmentIDs []string) {
	if _, err := s.Store.MoveAttachments(ctx, userID, t.ID, t.ParentID, attachmentIDs); err != nil {
		log.Printf("[forum] devolvendo anexos do post %s: %v", t.ID, err)
	}
}

// TagRules confere as etiquetas que alguém põe num post já criado.
type TagRules struct {
	Store interface {
		Settings(ctx context.Context, channelID string) (Settings, error)
	}
}

func (r TagRules) CheckTags(ctx context.Context, forumID string, tagIDs []string) error {
	settings, err := r.Store.Settings(ctx, forumID)
	if err != nil {
		return err
	}
	return settings.checkTags(tagIDs)
}

// announce: o post novo conta como não lida no fórum, como mensagem nova num canal.
func (s *Service) announce(ctx context.Context, userID, topicID string) (*Post, error) {
	post, err := s.Store.Post(ctx, userID, topicID)
	if err != nil {
		return nil, err
	}
	shared := *post
	shared.Topic = post.ForEveryone()
	s.Events.PublishToChannelViewers(post.ServerID, post.ParentID, "forum:post", map[string]any{
		"server_id": post.ServerID, "channel_id": post.ParentID, "post": shared,
	})
	return post, nil
}
