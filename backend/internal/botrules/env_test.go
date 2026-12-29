package botrules

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/ticket"
	"gin-quickstart/backend/internal/user"
)

// O motor com as permissões de verdade e o resto de mentira. Dois servidores: no
// sala há ana (com o cargo vip), bia, o dono e o bot; no "outra", bia e o bot.

const (
	theBot  = "robo"
	sala    = "33333333-0000-4000-8000-000000000001"
	general = "11111111-0000-4000-8000-000000000001"
	secret  = "11111111-0000-4000-8000-000000000002"
	foreign = "11111111-0000-4000-8000-000000000003"
	gone    = "11111111-0000-4000-8000-000000000009"
	topic   = "11111111-0000-4000-8000-00000000000a"
	vip     = "22222222-0000-4000-8000-000000000001"
	staff   = "22222222-0000-4000-8000-000000000002"
	alien   = "22222222-0000-4000-8000-000000000003"
	dead    = "22222222-0000-4000-8000-000000000009"
)

type env struct {
	t      *testing.T
	engine *Engine
	snap   *permission.Snapshot
	now    time.Time
	// log: tudo que o bot fez, na ordem.
	log      []string
	marks    map[string]string
	counters map[string]int64
	rules    map[string][]Rule
	due      []Due
	online   map[string]int
	posts    []message.RichPost
	answers  []interaction.Callback
	deleted  map[string]bool
	// tickets: canal → quem abriu; asked: os pedidos.
	tickets map[string]string
	asked   []ticket.Request
	team    []permission.Role
	// lookups: consultas por nome e por pessoa.
	lookups int
	// fail: erro de cada serviço ("dm", "send:<canal>", "respond", "role", "react", "delete", "store").
	fail map[string]error
}

func botID(id string) *string { return &id }

func newEnv(t *testing.T, rules ...string) *env {
	t.Helper()
	everyone := permission.ViewChannel | permission.SendMessages | permission.AddReactions
	e := &env{t: t, now: time.Date(2026, 12, 24, 13, 0, 0, 0, time.UTC), marks: map[string]string{}, counters: map[string]int64{}, rules: map[string][]Rule{}, online: map[string]int{}, deleted: map[string]bool{}, tickets: map[string]string{}, fail: map[string]error{}}
	e.snap = permission.NewSnapshot(sala, "dono", everyone).WithRole(vip, 1, 0).WithRole("bot", 5, permission.ManageRoles).WithRole(staff, 9, 0).
		WithMember("dono").WithMember("ana", vip).WithMember("bia").WithMember(theBot, "bot").
		WithChannel(general, "text").WithChannel(secret, "text", permission.Overwrite{TargetType: "role", TargetID: "everyone", Deny: permission.ViewChannel}).WithTopic(topic, general, false)
	for id, name := range map[string]string{vip: "Bia", staff: "Suporte Geral"} {
		named := e.snap.Roles[id]
		named.Name = name
		e.snap.Roles[id] = named
	}
	own := e.snap.Roles["bot"]
	own.BotID = botID(theBot)
	e.snap.Roles["bot"] = own
	other := permission.NewSnapshot("outra", "bia", everyone).WithMember("bia").WithMember(theBot).WithRole(alien, 1, 0).WithChannel(foreign, "text")
	perms := permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{sala: e.snap, "outra": other}})
	e.engine = NewEngine(Deps{
		Store: fakeStore{e}, Perms: perms, Sender: fakeSender{e}, Messages: fakeMessages{e}, Roles: fakeRoles{e}, DMs: fakeDMs{e}, Tickets: fakeTickets{e},
		Members: fakePeople{e}, Users: fakeUsers{e}, Presence: fakePresence{e},
	})
	e.engine.now = func() time.Time { return e.now }
	e.engine.actions.SetClock(e.engine.now)
	e.engine.dms.SetClock(e.engine.now)
	e.engine.SetResponder(fakeResponder{e})
	e.load(rules...)
	return e
}

// load troca as regras do bot; a regra i ganha o id "r<i>".
func (e *env) load(rules ...string) {
	e.t.Helper()
	parsed, err := Parse([]byte("[" + strings.Join(rules, ",") + "]"))
	if err != nil {
		e.t.Fatal(err)
	}
	for i := range parsed {
		parsed[i].ID = fmt.Sprintf("r%d", i)
	}
	e.rules[theBot] = slices.DeleteFunc(parsed, func(r Rule) bool { return !r.Enabled })
	if err := e.engine.Reload(context.Background(), theBot); err != nil {
		e.t.Fatal(err)
	}
}

// drain roda o que ficou na fila.
func (e *env) drain() {
	for _, queue := range e.engine.queues {
		for len(queue) > 0 {
			e.engine.runJob(context.Background(), <-queue)
		}
	}
}

func (e *env) did() string {
	out := strings.Join(e.log, "\n")
	e.log = nil
	return out
}

func (e *env) deliver(typ, serverID, channelID, conversationID string, addressed bool, payload any) string {
	ev := botevent.NewEvent(typ, payload)
	ev.ServerID, ev.ChannelID, ev.ConversationID, ev.Addressed = serverID, channelID, conversationID, addressed
	e.engine.Deliver(theBot, ev)
	e.drain()
	return e.did()
}

func (e *env) say(who, channelID, text string) string {
	return e.deliver(botevent.MessageCreate, sala, channelID, "", false, botevent.MessageData{Message: message.Message{ID: "m1", AuthorID: who, Content: text}})
}

func (e *env) join(who, serverID string) string {
	return e.deliver(botevent.MemberJoin, serverID, "", "", false, botevent.MemberData{ServerID: serverID, Member: server.ServerMember{UserID: who}})
}

func (e *env) use(ev interaction.Event, who, channelID string) string {
	e.t.Helper()
	ev.ID, ev.Token, ev.User.ID, ev.ChannelID, ev.ServerID = "i1", "t", who, channelID, sala
	if channelID == "" {
		ev.ServerID, ev.ConversationID = "", "dm-"+who
	}
	if !e.engine.Handles(theBot, ev) {
		return "ninguém atende"
	}
	if cb, err := e.engine.Interact(context.Background(), theBot, ev); err != nil || cb != nil {
		e.log = append(e.log, fmt.Sprintf("erro: %v", err))
	}
	return e.did()
}

func pressed(id string) interaction.Event {
	return interaction.Event{Type: interaction.TypeComponent, Component: &interaction.ComponentUse{CustomID: id, Kind: "button"}}
}

func used(name string, options map[string]any) interaction.Event {
	return interaction.Event{Type: interaction.TypeCommand, Command: &interaction.CommandUse{Name: name, Options: options}}
}

type fakeStore struct{ *env }

func (s fakeStore) Running(_ context.Context, id string) (map[string][]Rule, error) {
	if id == "" {
		return s.rules, s.fail["store"]
	}
	return map[string][]Rule{id: s.rules[id]}, s.fail["store"]
}

func (s fakeStore) Mark(_ context.Context, ruleID, reason string, _ time.Time) error {
	if reason == "" {
		reason = "ok"
	}
	s.marks[ruleID] = reason
	return nil
}

func (s fakeStore) ClaimDue(_ context.Context, now time.Time, limit int, next func(t Trigger) *time.Time) ([]Due, error) {
	due := s.due[:min(len(s.due), limit)]
	s.due = s.due[len(due):]
	for i, d := range due {
		if next(d.Rule.Trigger).Before(now) {
			s.t.Error("o próximo horário já passou")
		}
		if d.At.IsZero() {
			due[i].At = now
		}
	}
	return due, s.fail["store"]
}

func (s fakeStore) Count(_ context.Context, _, serverID, name string) (int64, error) {
	s.counters[serverID+name]++
	return s.counters[serverID+name], s.fail["count"]
}

func (s fakeStore) Counter(_ context.Context, _, serverID, name string) (int64, error) {
	return s.counters[serverID+name], nil
}

func (s fakeStore) ServerName(context.Context, string) (string, error) { return "Sala @all", nil }
func (s fakeStore) ChannelName(_ context.Context, id string) (string, error) {
	s.lookups++
	return map[string]string{general: "geral", topic: "assunto", foreign: "fora"}[id], s.fail["name"]
}
func (s fakeStore) RoleServer(_ context.Context, id string) (string, error) {
	return map[string]string{vip: sala, staff: sala, alien: "outra"}[id], nil
}

type fakeSender struct{ *env }

func (s fakeSender) Publish(_ context.Context, p message.RichPost) (*message.Message, error) {
	room := p.Room.ChannelID + p.Room.ConversationID
	if err := s.fail["send:"+room]; err != nil {
		return nil, err
	}
	if p.AuthorID != theBot {
		s.t.Errorf("publicou como %s", p.AuthorID)
	}
	if p.ReplyToID != nil && s.deleted[*p.ReplyToID] {
		return nil, message.ErrInvalidReply
	}
	line := room + ": " + p.Content
	if p.ReplyToID != nil {
		line = room + " em " + *p.ReplyToID + ": " + p.Content
	}
	s.posts = append(s.posts, p)
	s.log = append(s.log, line)
	return &message.Message{}, nil
}

type fakeMessages struct{ *env }

func (m fakeMessages) act(kind, line string) error {
	if err := m.fail[kind]; err != nil {
		return err
	}
	m.log = append(m.log, line)
	return nil
}
func (m fakeMessages) AddChannelReaction(_ context.Context, channelID, messageID, who string, in message.ReactionInput) error {
	return m.act("react", who+" reage "+in.Emoji+" em "+messageID)
}
func (m fakeMessages) AddConversationReaction(_ context.Context, conversationID, messageID, who string, in message.ReactionInput) error {
	return m.act("react", who+" reage "+in.Emoji+" no privado")
}
func (m fakeMessages) DeleteChannelMessage(_ context.Context, channelID, messageID, who string) error {
	m.deleted[messageID] = true
	return m.act("delete", who+" apaga "+messageID)
}

type fakeRoles struct{ *env }

func (r fakeRoles) SetMemberRole(_ context.Context, serverID, actorID, targetID, roleID string, add bool) ([]string, error) {
	switch current, ok := r.snap.Roles[roleID]; {
	case r.fail["role"] != nil:
		return nil, r.fail["role"]
	case !ok:
		return nil, role.ErrRoleNotFound
	case !r.snap.CanManageRole(actorID, current):
		return nil, role.ErrRoleHierarchy
	}
	r.log = append(r.log, fmt.Sprintf("%s: cargo de %s = %v", actorID, targetID, add))
	roles := slices.DeleteFunc(slices.Clone(r.snap.MemberRoles[targetID]), func(id string) bool { return id == roleID })
	if add {
		roles = append(roles, roleID)
	}
	r.snap.MemberRoles[targetID] = roles
	return roles, nil
}

type fakeDMs struct{ *env }

func (d fakeDMs) GetOrCreateWith(_ context.Context, userID, otherUserID string) (*conversation.Conversation, error) {
	return &conversation.Conversation{ID: "dm-" + otherUserID}, d.fail["dm"]
}

type fakeTickets struct{ *env }

func (f fakeTickets) Open(_ context.Context, r ticket.Request) (ticket.Opened, error) {
	f.asked = append(f.asked, r)
	if err := f.fail["ticket"]; err != nil {
		return ticket.Opened{}, err
	}
	f.tickets["c-"+r.OpenerID] = r.OpenerID
	f.log = append(f.log, "abre c-"+r.OpenerID)
	return ticket.Opened{ChannelID: "c-" + r.OpenerID, Name: "ticket-" + r.Username, Team: f.team}, nil
}
func (f fakeTickets) Check(_ context.Context, _, channelID string) error {
	if f.tickets[channelID] == "" {
		return ticket.ErrNotTicket
	}
	return nil
}
func (f fakeTickets) Close(_ context.Context, _, channelID string) error {
	delete(f.tickets, channelID)
	f.log = append(f.log, "fecha "+channelID)
	return f.fail["close"]
}
func (f fakeTickets) Undo(_ context.Context, _, channelID string) error {
	delete(f.tickets, channelID)
	f.log = append(f.log, "desfaz "+channelID)
	return f.fail["undo"]
}

type fakePeople struct{ *env }

func (p fakePeople) FindMemberByUserID(_ context.Context, serverID, userID string) (*server.ServerMember, error) {
	if userID == "saiu" {
		return nil, server.ErrMemberNotFound
	}
	m := &server.ServerMember{UserID: userID}
	if userID == "ana" {
		nick := "Aninha @here"
		m.Nickname = &nick
	}
	return m, nil
}

type fakeUsers struct{ *env }

func (u fakeUsers) FindByID(_ context.Context, id string) (*user.User, error) {
	u.lookups++
	if id == "sumiu" {
		return nil, errors.New("não achei")
	}
	return &user.User{ID: id, Username: id, DisplayName: strings.ToUpper(id), IsBot: id == theBot || id == "outrobo"}, nil
}

type fakePresence struct{ *env }

func (p fakePresence) BotConnected(id string)    { p.online[id]++ }
func (p fakePresence) BotDisconnected(id string) { p.online[id]-- }

type fakeResponder struct{ *env }

func (r fakeResponder) Respond(_ context.Context, id, token string, cb interaction.Callback) (*interaction.Message, error) {
	if id != "i1" || token != "t" {
		r.t.Errorf("respondeu a %s/%s", id, token)
	}
	if err := r.fail["respond"]; err != nil && !cb.Data.Ephemeral {
		return nil, err
	}
	line := cb.Type
	if cb.Data.Content != nil {
		line += ": " + *cb.Data.Content
	}
	if cb.Data.Ephemeral {
		line = "só para você " + line
	}
	r.answers = append(r.answers, cb)
	r.log = append(r.log, line)
	return nil, nil
}
