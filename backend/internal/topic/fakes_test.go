package topic

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// memStore é o repositório em memória dos testes de regra.
type memStore struct {
	topics   map[string]*Topic
	members  map[string][]string
	messages map[string]string // mensagem -> canal
	next     int
	err      error
	// raceSource simula outra pessoa abrindo o tópico da mesma mensagem.
	raceSource bool
}

func newMemStore() *memStore {
	return &memStore{topics: map[string]*Topic{}, members: map[string][]string{}, messages: map[string]string{"m1": "geral"}}
}

func (m *memStore) Find(_ context.Context, viewer, id string) (*Topic, error) {
	t, ok := m.topics[id]
	if !ok {
		return nil, ErrNotFound
	}
	out := *t
	joined := slices.Contains(m.members[id], viewer)
	out.Joined, out.MemberCount = &joined, len(m.members[id])
	return &out, nil
}

func (m *memStore) FindBySource(ctx context.Context, viewer, messageID string) (*Topic, error) {
	for id, t := range m.topics {
		if t.SourceMessageID != nil && *t.SourceMessageID == messageID {
			return m.Find(ctx, viewer, id)
		}
	}
	return nil, ErrNotFound
}

func (m *memStore) SourceExists(_ context.Context, parentID, messageID string) (bool, error) {
	return m.messages[messageID] == parentID, m.err
}

func (m *memStore) ListByParent(_ context.Context, _, parentID string, archived bool, _ *Cursor, limit int) ([]Topic, error) {
	out := []Topic{}
	for _, t := range m.topics {
		if t.ParentID == parentID && t.Archived == archived && len(out) < limit {
			out = append(out, *t)
		}
	}
	slices.SortFunc(out, func(a, b Topic) int { return strings.Compare(a.ID, b.ID) })
	return out, m.err
}

func (m *memStore) ListActive(_ context.Context, _ string, parents, forums []string, _ int) ([]Topic, error) {
	slices.Sort(parents)
	return []Topic{{Name: fmt.Sprint(parents, forums)}}, m.err
}

func (m *memStore) Create(_ context.Context, n NewTopic) (string, error) {
	if m.err != nil {
		return "", m.err
	}
	if m.raceSource {
		m.topics["outro"] = &Topic{ID: "outro", ServerID: "s1", ParentID: n.ParentID, SourceMessageID: n.SourceMessageID}
		return "", errSourceTaken
	}
	m.next++
	id := fmt.Sprintf("t%d", m.next)
	m.topics[id] = &Topic{ID: id, ServerID: n.ServerID, ParentID: n.ParentID, Name: n.Name, OwnerID: n.OwnerID,
		SourceMessageID: n.SourceMessageID, AutoArchiveMinutes: n.AutoArchiveMinutes, TagIDs: n.TagIDs}
	m.members[id] = []string{n.OwnerID}
	return id, nil
}

func (m *memStore) Update(ctx context.Context, id string, s stored) (bool, error) {
	t := m.topics[id]
	if t.Locked && !s.Moderator {
		return false, ErrLocked
	}
	if s.Name != nil {
		t.Name = *s.Name
	}
	if s.Closed != nil {
		t.Archived, t.Locked = *s.Closed, *s.Closed && s.Moderator
	}
	if s.Pinned != nil {
		t.Pinned = *s.Pinned
	}
	return t.Locked, errors.Join(m.err, ctx.Err())
}

func (m *memStore) Delete(ctx context.Context, id string) error {
	if ctx.Err() == nil {
		delete(m.topics, id)
	}
	return errors.Join(m.err, ctx.Err())
}

func (m *memStore) Members(_ context.Context, id string, _ int) ([]string, error) {
	return m.members[id], m.err
}

func (m *memStore) AllMembers(_ context.Context, id string) ([]string, error) {
	return m.members[id], m.err
}

func (m *memStore) Join(_ context.Context, id string, userIDs ...string) ([]string, error) {
	var joined []string
	for _, u := range userIDs {
		if !slices.Contains(m.members[id], u) {
			m.members[id] = append(m.members[id], u)
			joined = append(joined, u)
		}
	}
	return joined, m.err
}

func (m *memStore) Leave(_ context.Context, id, userID string) (bool, error) {
	before := len(m.members[id])
	m.members[id] = slices.DeleteFunc(slices.Clone(m.members[id]), func(u string) bool { return u == userID })
	return len(m.members[id]) < before, m.err
}

func (m *memStore) Touch(_ context.Context, id string) (bool, error) {
	t := m.topics[id]
	reopened := t.Archived && !t.Locked
	t.MessageCount++
	t.Archived = t.Archived && t.Locked
	return reopened, m.err
}

func (m *memStore) Untouch(_ context.Context, id string) error {
	m.topics[id].MessageCount--
	return m.err
}

// memChannels: geral (texto), forum, musica (sistema) e secreto (privado).
type memChannels struct{}

func (memChannels) FindByID(_ context.Context, id string) (*channel.Channel, error) {
	kinds := map[string]string{"geral": channel.TypeText, "forum": channel.TypeForum, "musica": channel.TypeText, "secreto": channel.TypeText}
	kind, ok := kinds[id]
	if !ok {
		return nil, channel.ErrChannelNotFound
	}
	return &channel.Channel{ID: id, ServerID: "s1", Type: kind, IsSystem: id == "musica"}, nil
}

// published guarda "evento>destino", na ordem.
type published struct{ log []string }

func (p *published) PublishToChannelViewers(_, channelID, eventType string, _ any) {
	p.log = append(p.log, eventType+">"+channelID)
}
func (p *published) PublishToOpenChannel(channelID, eventType string, _ any) {
	p.log = append(p.log, eventType+">aberto:"+channelID)
}
func (p *published) PublishToUser(userID, eventType string, _ any) {
	p.log = append(p.log, eventType+">"+userID)
}

type memSlow struct {
	err      error
	released int
}

func (s *memSlow) Take(context.Context, string, string) (time.Time, error) { return time.Time{}, s.err }
func (s *memSlow) Release(string, string, time.Time)                       { s.released++ }

// memTags: a etiqueta "a" existe; post sem etiqueta não pode.
type memTags struct{}

func (memTags) CheckTags(_ context.Context, _ string, ids []string) error {
	switch {
	case len(ids) == 0:
		return ErrTagRequired
	case !slices.Equal(ids, []string{"a"}):
		return ErrInvalidTags
	}
	return nil
}

type memAudit struct{ events []audit.Event }

func (a *memAudit) Record(_ context.Context, e audit.Event) { a.events = append(a.events, e) }

type rig struct {
	*Service
	store  *memStore
	events *published
	slow   *memSlow
	audit  *memAudit
	perms  *permission.Service
	ctx    context.Context
}

// newRig: ana e bia são membros, mod modera, mudo não escreve, e só o dono vê o
// canal secreto.
func newRig(t *testing.T) *rig {
	t.Helper()
	hidden := permission.Overwrite{TargetType: permission.TargetRole, TargetID: "everyone", Deny: permission.ViewChannel}
	quiet := permission.Overwrite{TargetType: permission.TargetMember, TargetID: "mudo", Deny: permission.SendMessages | permission.ReadHistory}
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithRole("mod", 1, permission.ManageMessages).
		WithMember("dono").WithMember("ana").WithMember("bia").WithMember("mod", "mod").WithMember("mudo").
		WithChannel("geral", permission.ChannelText, quiet).WithChannel("musica", permission.ChannelText).
		WithChannel("forum", permission.ChannelForum).WithChannel("secreto", permission.ChannelText, hidden)
	r := &rig{store: newMemStore(), events: &published{}, slow: &memSlow{}, audit: &memAudit{}, ctx: context.Background(),
		perms: permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}})}
	r.Service = NewService(Deps{Store: r.store, Perms: r.perms, Channels: memChannels{}, Events: r.events, Slowmode: r.slow, Audit: r.audit, Tags: memTags{}})
	return r
}

// opened cria um tópico da ana e limpa os eventos.
func (r *rig) opened(t *testing.T, parentID string) *Topic {
	t.Helper()
	parent, _ := memChannels{}.FindByID(r.ctx, parentID)
	created, err := r.CreateIn(r.ctx, parent, NewTopic{Name: "Sorvete", OwnerID: "ana"}, nil)
	if err != nil {
		t.Fatal(err)
	}
	r.events.log = nil
	return created
}

// byNick: as menções dos testes são "@id".
type byNick struct{ err error }

func (b byNick) MentionedUserIDs(_ context.Context, _ string, m message.Message) ([]string, error) {
	var ids []string
	for word := range strings.FieldsSeq(m.Content) {
		if id, ok := strings.CutPrefix(word, "@"); ok {
			ids = append(ids, id)
		}
	}
	return ids, b.err
}
