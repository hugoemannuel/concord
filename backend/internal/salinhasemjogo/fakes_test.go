package salinhasemjogo

import (
	"context"
	"sort"
	"strings"
	"sync"
	"time"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/guest"
	"gin-quickstart/backend/internal/permission"
)

// memStore: as partidas em memória, com as mesmas regras do Repository.
type memStore struct {
	mu      sync.Mutex
	matches map[string]*Match
	seats   map[string][]*Seat
	optIn   map[string]bool
	names   map[string]string
	// postChannels: o canal configurado de cada servidor.
	postChannels map[string]string
	reminded     map[string]bool
}

func newMemStore() *memStore {
	return &memStore{matches: map[string]*Match{}, seats: map[string][]*Seat{}, optIn: map[string]bool{}, names: map[string]string{},
		postChannels: map[string]string{}, reminded: map[string]bool{}}
}

func (m *memStore) UserName(_ context.Context, id string) (string, error) {
	return strings.ToUpper(id[:1]) + id[1:], nil
}

func (m *memStore) PostTargets(_ context.Context, except string) ([]PostTarget, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []PostTarget{}
	for srv, on := range m.optIn {
		if on && srv != except {
			out = append(out, PostTarget{ServerID: srv, ChannelID: m.channelOf(srv)})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ServerID < out[j].ServerID })
	return out, nil
}

func (m *memStore) channelOf(srv string) *string {
	if ch, ok := m.postChannels[srv]; ok {
		return &ch
	}
	return nil
}

func (m *memStore) PostChannel(_ context.Context, srv string) (*string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.channelOf(srv), nil
}

func (m *memStore) SetPostChannel(_ context.Context, srv string, ch *string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if ch == nil {
		delete(m.postChannels, srv)
	} else {
		m.postChannels[srv] = *ch
	}
	return nil
}

func (m *memStore) DueReminders(_ context.Context, now time.Time, lead time.Duration) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []string{}
	for id, x := range m.matches {
		if x.Status == statusOpen && !m.reminded[id] && x.StartsAt.After(now) && !x.StartsAt.After(now.Add(lead)) {
			m.reminded[id] = true
			out = append(out, id)
		}
	}
	return out, nil
}

func (m *memStore) Create(_ context.Context, x *Match, filled int) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	c := *x
	m.matches[x.ID] = &c
	for _, s := range seatRows(x, filled) {
		st := s
		m.seats[x.ID] = append(m.seats[x.ID], &st)
	}
	return nil
}

func (m *memStore) Get(_ context.Context, id string) (*Match, []Seat, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	x, ok := m.matches[id]
	if !ok {
		return nil, nil, ErrNotFound
	}
	c := *x
	out := []Seat{}
	for _, s := range m.seats[id] {
		out = append(out, *s)
	}
	return &c, out, nil
}

func (m *memStore) ListOpen(_ context.Context, _ string, kind Kind, now time.Time) ([]Match, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Match{}
	for _, x := range m.matches {
		if x.Status == statusOpen && x.Audience == AudienceNetwork && x.Kind == kind && x.StartsAt.After(now) && m.optIn[x.ServerID] {
			out = append(out, *x)
		}
	}
	return out, nil
}

func (m *memStore) ListServer(_ context.Context, serverID string, now time.Time) ([]Match, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Match{}
	for _, x := range m.matches {
		if x.ServerID == serverID && x.Audience == AudienceServer && x.Status == statusOpen && x.StartsAt.After(now) {
			out = append(out, *x)
		}
	}
	return out, nil
}

func (m *memStore) ListMine(_ context.Context, userID string, _ time.Time) ([]Match, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []Match{}
	for id, seats := range m.seats {
		for _, s := range seats {
			if s.UserID != nil && *s.UserID == userID && m.matches[id].Status == statusOpen {
				out = append(out, *m.matches[id])
			}
		}
	}
	return out, nil
}

func (m *memStore) Claim(_ context.Context, id string, side Side, userID string) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, s := range m.seats[id] {
		if s.UserID != nil && *s.UserID == userID {
			return 0, ErrAlreadyIn
		}
	}
	for _, s := range m.seats[id] {
		if s.Side == side && s.UserID == nil && !s.Placeholder {
			u := userID
			s.UserID = &u
			return s.Position, nil
		}
	}
	return 0, ErrFull
}

func (m *memStore) find(id, userID string) *Seat {
	for _, s := range m.seats[id] {
		if s.UserID != nil && *s.UserID == userID {
			return s
		}
	}
	return nil
}

func (m *memStore) SetPass(_ context.Context, id, userID, passID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if s := m.find(id, userID); s != nil {
		p := passID
		s.GuestPassID = &p
	}
	return nil
}

func (m *memStore) Release(_ context.Context, id, userID string) (*Seat, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	s := m.find(id, userID)
	if s == nil {
		return nil, ErrNotFound
	}
	old := *s
	s.UserID, s.GuestPassID = nil, nil
	return &old, nil
}

func (m *memStore) SetChallenger(_ context.Context, id, serverID string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	x := m.matches[id]
	if x.ChallengerServerID != nil {
		return false, nil
	}
	c := serverID
	x.ChallengerServerID = &c
	return true, nil
}

func (m *memStore) ClearChallenger(_ context.Context, id string) ([]Seat, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.matches[id].ChallengerServerID = nil
	return m.empty(id, func(s *Seat) bool { return s.Side == SideB }), nil
}

func (m *memStore) empty(id string, keep func(*Seat) bool) []Seat {
	out := []Seat{}
	for _, s := range m.seats[id] {
		if s.UserID != nil && keep(s) {
			out = append(out, *s)
			s.UserID, s.GuestPassID = nil, nil
		}
	}
	return out
}

func (m *memStore) Cancel(_ context.Context, id string) ([]Seat, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	x := m.matches[id]
	if x.Status != statusOpen {
		return nil, ErrGone
	}
	x.Status = statusCancelled
	out := []Seat{}
	for _, s := range m.seats[id] {
		if s.UserID != nil {
			out = append(out, *s)
		}
	}
	return out, nil
}

func (m *memStore) CountOpenBy(_ context.Context, userID string, now time.Time) (int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	n := 0
	for _, x := range m.matches {
		if x.CreatedBy == userID && x.Status == statusOpen && x.StartsAt.After(now) {
			n++
		}
	}
	return n, nil
}

func (m *memStore) EndDue(_ context.Context, now time.Time) (int64, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var n int64
	for _, x := range m.matches {
		if x.Status == statusOpen && !now.Before(x.endsAt()) {
			x.Status = statusEnded
			n++
		}
	}
	return n, nil
}

func (m *memStore) OptIn(_ context.Context, serverID string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	on, ok := m.optIn[serverID]
	if !ok {
		return false, ErrNotFound
	}
	return on, nil
}

func (m *memStore) SetOptIn(_ context.Context, serverID string, on bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.optIn[serverID] = on
	return nil
}

func (m *memStore) OpenOfServer(_ context.Context, serverID string) ([]string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := []string{}
	for id, x := range m.matches {
		if x.ServerID == serverID && x.Audience == AudienceNetwork && x.Status == statusOpen {
			out = append(out, id)
		}
	}
	sort.Strings(out)
	return out, nil
}

func (m *memStore) Views(_ context.Context, matches []Match) ([]MatchView, error) {
	out := []MatchView{}
	for _, x := range matches {
		_, seats, _ := m.Get(context.Background(), x.ID)
		v := MatchView{ID: x.ID, Kind: x.Kind, Audience: x.Audience, Server: ServerRef{ID: x.ServerID, Name: m.names[x.ServerID]}, Status: x.Status, TeamSize: x.TeamSize}
		for _, s := range seats {
			v.Seats = append(v.Seats, SeatView{Side: s.Side, Position: s.Position, UserID: s.UserID, Placeholder: s.Placeholder})
		}
		out = append(out, v)
	}
	return out, nil
}

func (m *memStore) ServerName(_ context.Context, id string) (string, error) {
	return m.names[id], nil
}

// fakeMembers: quem é membro de cada servidor e quem foi banido.
type fakeMembers struct {
	members map[string]bool // "srv|user"
	banned  map[string]bool
}

func (f fakeMembers) IsMember(_ context.Context, serverID, userID string) (bool, error) {
	return f.members[serverID+"|"+userID], nil
}

func (f fakeMembers) IsBanned(_ context.Context, serverID, userID string) (bool, error) {
	return f.banned[serverID+"|"+userID], nil
}

// fakePerms: membros têm ver e conectar; "admin|srv" tem Gerenciar servidor.
type fakePerms struct {
	members fakeMembers
	admins  map[string]bool
}

func (f fakePerms) Require(_ context.Context, serverID, userID string, _ int64) error {
	if !f.members.members[serverID+"|"+userID] {
		return permission.ErrNotMember
	}
	if !f.admins[serverID+"|"+userID] {
		return permission.ErrMissingPermission
	}
	return nil
}

func (f fakePerms) RequireChannel(_ context.Context, channelID, userID string, _ int64) error {
	srv, _, _ := strings.Cut(channelID, ":")
	if !f.members.members[srv+"|"+userID] {
		return permission.ErrNotMember
	}
	return nil
}

// fakeChannels: "srv:texto" e "srv:geral" são de texto; o resto é voz.
type fakeChannels struct{}

func (fakeChannels) ListByServerID(_ context.Context, srv string) ([]channel.Channel, error) {
	return []channel.Channel{
		{ID: srv + ":musica", ServerID: srv, Type: "text", IsSystem: true},
		{ID: srv + ":voz", ServerID: srv, Type: channel.TypeVoice},
		{ID: srv + ":texto", ServerID: srv, Type: "text"},
	}, nil
}

func (fakeChannels) FindByID(_ context.Context, id string) (*channel.Channel, error) {
	srv, name, ok := strings.Cut(id, ":")
	if !ok {
		return nil, ErrNotFound
	}
	typ := channel.TypeVoice
	if name == "texto" || name == "geral" {
		typ = "text"
	}
	return &channel.Channel{ID: id, ServerID: srv, Name: name, Type: typ, AgeRestricted: name == "adulto"}, nil
}

// fakeAccess: membro não ganha acesso; banido recebe guest.ErrNotFound.
type fakeAccess struct {
	mu      sync.Mutex
	members fakeMembers
	issued  []guest.IssueInput
	ended   []string
	fail    error
}

func (f *fakeAccess) IssuePass(_ context.Context, in guest.IssueInput) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fail != nil {
		return "", f.fail
	}
	if f.members.banned[in.ServerID+"|"+in.UserID] {
		return "", guest.ErrNotFound
	}
	if f.members.members[in.ServerID+"|"+in.UserID] {
		return "", nil
	}
	f.issued = append(f.issued, in)
	return "pass-" + in.UserID, nil
}

func (f *fakeAccess) EndPassByID(_ context.Context, passID, _ string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.ended = append(f.ended, passID)
}

type fakeNotify struct {
	mu   sync.Mutex
	sent map[string][]string
}

func (f *fakeNotify) Notify(_ context.Context, userID, text string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.sent[userID] = append(f.sent[userID], text)
	return nil
}

type fakePub struct {
	mu     sync.Mutex
	events int
	rooms  map[string][]string
}

func (f *fakePub) BroadcastAll([]byte) { f.events++ }

func (f *fakePub) BroadcastToRoom(room string, event []byte) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.rooms == nil {
		f.rooms = map[string][]string{}
	}
	f.rooms[room] = append(f.rooms[room], string(event))
}

// noticesTo: os avisos na tela de uma pessoa (o JSON inteiro do evento).
func (f *fakePub) noticesTo(user string) []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string(nil), f.rooms["user:"+user]...)
}

// fakePoster: os posts do Salinha Bot nos canais.
type fakePost struct {
	channel, text string
	all           bool
}

type fakePoster struct {
	mu    sync.Mutex
	posts []fakePost
}

func (f *fakePoster) PostNotice(_ context.Context, channelID, text string, all bool) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.posts = append(f.posts, fakePost{channelID, text, all})
	return nil
}

func (f *fakePoster) in(channelID string) []fakePost {
	f.mu.Lock()
	defer f.mu.Unlock()
	out := []fakePost{}
	for _, p := range f.posts {
		if p.channel == channelID {
			out = append(out, p)
		}
	}
	return out
}

// world: servidores "toca" (dono ana, membros ana e caio) e "cla" (membros
// bia, duda e lia; bia e duda gerenciam), os dois participando; "fora" não
// participa (membro edu).
// "zeca" não é membro de nada; "mau" foi banido da toca.
type world struct {
	svc     *Service
	store   *memStore
	access  *fakeAccess
	members fakeMembers
	notify  *fakeNotify
	pub     *fakePub
	poster  *fakePoster
	now     time.Time
}

func newWorld() *world {
	members := fakeMembers{
		members: map[string]bool{"toca|ana": true, "toca|caio": true, "cla|bia": true, "cla|duda": true, "cla|lia": true, "fora|edu": true, "cla|mau": true},
		banned:  map[string]bool{"toca|mau": true},
	}
	w := &world{
		store:   newMemStore(),
		access:  &fakeAccess{members: members},
		members: members,
		notify:  &fakeNotify{sent: map[string][]string{}},
		pub:     &fakePub{},
		poster:  &fakePoster{},
		now:     time.Date(2026, 12, 18, 15, 0, 0, 0, time.UTC),
	}
	w.store.optIn = map[string]bool{"toca": true, "cla": true, "fora": false}
	w.store.names = map[string]string{"toca": "Toca do Mugis", "cla": "Clã do Pão", "fora": "Fora"}
	w.svc = NewService(w.store, Deps{
		Members: members, Perms: fakePerms{members: members, admins: map[string]bool{"toca|ana": true, "cla|duda": true, "cla|bia": true}},
		Channels: fakeChannels{}, Access: w.access, Notify: w.notify, Pub: w.pub, Post: w.poster,
	})
	w.svc.now = func() time.Time { return w.now }
	return w
}

// publish: ana publica na toca.
func (w *world) publish(kind Kind, size, filled int) *MatchView {
	v, err := w.svc.Publish(context.Background(), "ana", PublishInput{
		Kind: kind, ServerID: "toca", ChannelID: "toca:voz", PostChannelID: "toca:texto", Game: "Valorant",
		StartsAt: w.now.Add(time.Hour), TeamSize: size, Filled: filled, Origin: "https://salinha.app",
	})
	if err != nil {
		panic(err)
	}
	return v
}

func (w *world) seat(user, matchID string, side Side) error {
	_, err := w.svc.Claim(context.Background(), SeatInput{UserID: user, MatchID: matchID, Side: side, Origin: "https://salinha.app"})
	return err
}
