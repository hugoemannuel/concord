package interaction

import (
	"context"
	"crypto/ed25519"
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

// world faz de tudo que as interações usam: um servidor com o canal "geral", a ana,
// a bia (que só lê) e o bot "robo", com o comando /ola.
type world struct {
	t *testing.T
	*Service
	mu sync.Mutex

	snap      *permission.Snapshot
	perms     *permission.Service
	target    botapp.InteractionTarget
	connected bool
	messages  map[string]message.Message
	posts     []message.RichPost
	edits     []message.RichEdit
	disabled  []string
	sendErr   error
	// quote: a mensagem que as do bot respondem.
	quote *message.ReplyPreview
	http  func(headers map[string]string, body []byte) (int, []byte, error)

	toBot []Event
	toApp []appLog
}

// appLog é um evento recebido pelo app de alguém.
type appLog struct {
	user, typ string
	appEvent
}

var geral = message.Room{ChannelID: "geral"}

func newWorld(t *testing.T) *world {
	const writes = permission.ViewChannel | permission.SendMessages
	everyone := permission.NewSnapshot("s1", "dono", writes).WithRole("mod", 1, 0).
		WithMember("dono").WithMember("ana", "mod").WithMember("bia").WithMember("robo").WithChannel("geral", "text")
	w := &world{t: t, snap: everyone, connected: true, messages: map[string]message.Message{}}
	w.perms = permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": everyone}})
	w.Service = NewService(t.Context(), Deps{
		Commands: w, Rooms: w, Perms: w.perms, Conversations: w, Members: w, Users: w, Messages: messagesStore{w}, Sender: w, Bots: w, Apps: w, Gateway: w, Bus: w, HTTP: w,
	})
	return w
}

func (w *world) Find(_ context.Context, _ message.Room, botID, name string) (botcommand.Command, error) {
	if botID != "robo" || name != "ola" {
		return botcommand.Command{}, botcommand.ErrNotFound
	}
	return botcommand.Command{Name: "ola", Options: []botcommand.Option{{Name: "nome", Type: botcommand.String}, {Name: "quem", Type: botcommand.User}, {Name: "onde", Type: botcommand.Channel}, {Name: "cargo", Type: botcommand.Role}}}, nil
}
func (w *world) Sees(ctx context.Context, room message.Room, botID string) bool {
	if room.ConversationID != "" {
		return botID == "robo"
	}
	perms, err := w.perms.ChannelPerms(ctx, room.ChannelID, botID)
	return err == nil && perms&permission.ViewChannel != 0
}
func (w *world) CanRead(_ context.Context, _ message.Room, userID string) error {
	if userID == "estranho" {
		return message.ErrRoomNotFound
	}
	return nil
}
func (w *world) CanSend(_ context.Context, room message.Room, userID string, _ bool) error {
	switch {
	case userID == "estranho":
		return message.ErrRoomNotFound
	case userID == "bia":
		return message.ErrNoRoomAccess
	}
	return nil
}
func (w *world) ConversationParticipantIDs(context.Context, string) ([]string, error) {
	return []string{"ana", "robo"}, nil
}
func (w *world) FindMemberByUserID(context.Context, string, string) (*server.ServerMember, error) {
	nick := "Aninha"
	return &server.ServerMember{Nickname: &nick, RoleIDs: []string{"mod"}}, nil
}

func (w *world) FindByID(_ context.Context, id string) (*user.User, error) {
	return &user.User{ID: id, Username: id, DisplayName: strings.ToUpper(id[:1]) + id[1:]}, nil
}

// messagesStore separa o FindByID das mensagens do das pessoas.
type messagesStore struct{ w *world }

func (m messagesStore) FindByID(_ context.Context, id string) (*message.Message, error) {
	m.w.mu.Lock()
	defer m.w.mu.Unlock()
	msg, ok := m.w.messages[id]
	if !ok {
		return nil, errors.New("não achou")
	}
	return &msg, nil
}

func (w *world) Publish(_ context.Context, p message.RichPost) (*message.Message, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if p.ReplyToID != nil {
		if _, ok := w.messages[*p.ReplyToID]; !ok {
			return nil, message.ErrInvalidReply
		}
	}
	if w.sendErr != nil {
		return nil, w.sendErr
	}
	w.posts = append(w.posts, p)
	msg := message.Message{ID: "m" + strconv.Itoa(len(w.posts)), AuthorID: p.AuthorID, Content: p.Content, ChannelID: &p.Room.ChannelID,
		Rich: message.Rich{Embeds: p.Embeds, Components: p.Components, Interaction: p.Interaction}}
	w.messages[msg.ID] = msg
	return &msg, nil
}
func (w *world) Edit(_ context.Context, e message.RichEdit) (*message.Message, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	msg, ok := w.messages[e.MessageID]
	if !ok {
		return nil, message.ErrMessageNotFound
	}
	w.edits = append(w.edits, e)
	if msg.ReplyTo == nil && w.quote != nil {
		msg.ReplyTo = w.quote
	}
	if e.Content != nil {
		msg.Content = *e.Content
	}
	w.messages[msg.ID] = msg
	return &msg, w.sendErr
}
func (w *world) Delete(_ context.Context, _ message.Room, messageID, authorID string) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.messages[messageID].AuthorID != authorID {
		return message.ErrMessageNotFound
	}
	delete(w.messages, messageID)
	return nil
}
func (w *world) LocalizeEmbeds(_ context.Context, owner string, embeds []richmessage.Embed) []richmessage.Embed {
	if owner != "s1" {
		w.t.Errorf("imagens na conta de %q, quer o servidor", owner)
	}
	proxies := map[string]string{}
	for _, url := range richmessage.ImageURLs(embeds) {
		proxies[url] = "/api/external-images/x"
	}
	return richmessage.WithProxies(embeds, proxies)
}
func (w *world) InteractionTarget(_ context.Context, botID string) (botapp.InteractionTarget, error) {
	if botID != "robo" {
		return botapp.InteractionTarget{}, botapp.ErrNotFound
	}
	return w.target, nil
}
func (w *world) DisableInteractions(_ context.Context, botID, url, reason string) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.disabled = append(w.disabled, botID+" "+url+" "+reason)
	return nil
}
func (w *world) SendToUser(userID string, raw []byte) {
	var ev struct {
		Type    string   `json:"type"`
		Payload appEvent `json:"payload"`
	}
	if err := json.Unmarshal(raw, &ev); err != nil {
		w.t.Errorf("evento ilegível: %s", raw)
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	w.toApp = append(w.toApp, appLog{userID, strings.TrimPrefix(ev.Type, "interaction:"), ev.Payload})
}
func (w *world) Wants(string) bool { return w.connected }
func (w *world) SendTo(_ string, ev botevent.Event) bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.toBot = append(w.toBot, ev.Payload.(Event))
	return true
}
func (w *world) PostJSON(_ context.Context, _ string, headers map[string]string, body []byte, _ int64) (int, []byte, error) {
	return w.http(headers, body)
}

// open usa como a pessoa e devolve o evento que o bot recebeu.
func (w *world) open(userID string, in Input) Event {
	w.t.Helper()
	opened, err := w.Open(context.Background(), geral, userID, in)
	if err != nil {
		w.t.Fatalf("Open(%+v): %v", in, err)
	}
	opened.Deliver()
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(w.toBot) == 0 || w.toBot[len(w.toBot)-1].ID != opened.ID {
		w.t.Fatalf("o bot não recebeu %s", opened.ID)
	}
	return w.toBot[len(w.toBot)-1]
}

func (w *world) ola() Event {
	return w.open("ana", Input{Type: TypeCommand, BotID: "robo", Command: "ola"})
}

// reply responde como o bot.
func (w *world) reply(ev Event, typ, data string) *Message {
	w.t.Helper()
	msg, err := w.Respond(context.Background(), ev.ID, ev.Token, callback(w.t, typ, data))
	if err != nil {
		w.t.Fatalf("%s %s: %v", typ, data, err)
	}
	return msg
}

func callback(t *testing.T, typ, data string) Callback {
	t.Helper()
	return Callback{Type: typ, Data: parse(t, data)}
}

func parse(t *testing.T, raw string) (d Data) {
	t.Helper()
	if err := json.Unmarshal([]byte(raw), &d); err != nil {
		t.Fatal(err)
	}
	return d
}

// events: os tipos que o app recebeu, na ordem.
func (w *world) events() []string {
	w.mu.Lock()
	defer w.mu.Unlock()
	out := []string{}
	for _, e := range w.toApp {
		out = append(out, e.typ)
	}
	return out
}

func (w *world) last() appLog {
	w.t.Helper()
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(w.toApp) == 0 {
		w.t.Fatal("o app não recebeu nada")
	}
	return w.toApp[len(w.toApp)-1]
}

func (w *world) wantEvents(want ...string) {
	w.t.Helper()
	if got := w.events(); !slices.Equal(got, want) {
		w.t.Errorf("eventos no app = %v, quer %v", got, want)
	}
}

func testKey() ed25519.PrivateKey { return ed25519.NewKeyFromSeed(make([]byte, ed25519.SeedSize)) }
