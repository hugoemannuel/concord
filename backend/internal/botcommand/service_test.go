package botcommand

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// world faz de banco, salas e permissões: quem vê, quem escreve e os bots.
type world struct {
	bots         []Bot
	saved        map[Source][]Command
	view         map[string]bool
	write        map[string]bool
	participants []string
	fail         error
}

func (w *world) Set(_ context.Context, _ string, from Source, commands []Command) error {
	w.saved[from] = commands
	return w.fail
}
func (w *world) Get(_ context.Context, _ string, from Source) ([]Command, error) {
	return w.saved[from], w.fail
}
func (w *world) InServer(context.Context, string) ([]Bot, error) { return slices.Clone(w.bots), w.fail }
func (w *world) Among(_ context.Context, ids []string) ([]Bot, error) {
	return slices.DeleteFunc(slices.Clone(w.bots), func(b Bot) bool { return !slices.Contains(ids, b.ID) }), w.fail
}
func (w *world) CanRead(_ context.Context, _ message.Room, userID string) error {
	if !w.view[userID] {
		return message.ErrRoomNotFound
	}
	return nil
}
func (w *world) CanSend(_ context.Context, _ message.Room, userID string, _ bool) error {
	if !w.write[userID] {
		return message.ErrNoRoomAccess
	}
	return nil
}
func (w *world) ChannelServerID(context.Context, string) (string, error) { return "s1", w.fail }
func (w *world) ChannelPerms(_ context.Context, _, userID string) (int64, error) {
	if !w.view[userID] {
		return 0, permission.ErrNotMember
	}
	return permission.ViewChannel, nil
}
func (w *world) ConversationParticipantIDs(context.Context, string) ([]string, error) {
	return w.participants, w.fail
}

var (
	inChannel = message.Room{ChannelID: "c1"}
	inDM      = message.Room{ConversationID: "d1"}
)

func newWorld() (*world, *Service) {
	w := &world{
		saved: map[Source][]Command{},
		bots:  []Bot{{ID: "b1", Commands: []Command{{Name: "ola"}}}, {ID: "b2", Commands: []Command{{Name: "dado"}}}},
		view:  map[string]bool{"ana": true, "leitor": true, "b1": true}, write: map[string]bool{"ana": true},
		participants: []string{"ana", "b2"},
	}
	return w, NewService(w, w, w, w)
}

func ids(bots []Bot) []string {
	out := []string{}
	for _, b := range bots {
		out = append(out, b.ID)
	}
	return out
}

func TestForRoomSoOsBotsQueEnxergamOCanal(t *testing.T) {
	_, s := newWorld()
	ctx := context.Background()
	tests := []struct {
		name, user string
		room       message.Room
		want       []string
	}{
		{"canal", "ana", inChannel, []string{"b1"}},
		{"quem só lê não usa comando", "leitor", inChannel, []string{}},
		{"DM: o bot da conversa", "ana", inDM, []string{"b2"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			bots, err := s.ForRoom(ctx, tt.room, tt.user)
			if err != nil || bots == nil || !slices.Equal(ids(bots), tt.want) {
				t.Errorf("ForRoom = %v, %v; quer %v", ids(bots), err, tt.want)
			}
		})
	}
	if _, err := s.ForRoom(ctx, inChannel, "estranho"); !errors.Is(err, message.ErrRoomNotFound) {
		t.Errorf("quem não vê o canal: %v", err)
	}
}

func TestForRoomNaoEscondeFalhaDoBanco(t *testing.T) {
	w, s := newWorld()
	w.fail = errors.New("banco")
	for _, room := range []message.Room{inChannel, inDM} {
		if _, err := s.ForRoom(context.Background(), room, "ana"); !errors.Is(err, w.fail) {
			t.Errorf("%+v: %v", room, err)
		}
	}
	w.view["b1"] = false
	if _, err := s.Find(context.Background(), inChannel, "b1", "ola"); !errors.Is(err, ErrNotFound) {
		t.Errorf("Find: %v", err)
	}
	w.view["b1"] = true
	if _, err := s.Find(context.Background(), inChannel, "b1", "ola"); !errors.Is(err, w.fail) {
		t.Errorf("Find com o banco fora: %v", err)
	}
}

func TestFindSoOComandoDoBotQueEstaNaSala(t *testing.T) {
	_, s := newWorld()
	ctx := context.Background()
	if c, err := s.Find(ctx, inChannel, "b1", "ola"); err != nil || c.Name != "ola" {
		t.Errorf("Find = %+v, %v", c, err)
	}
	if c, err := s.Find(ctx, inDM, "b2", "dado"); err != nil || c.Name != "dado" {
		t.Errorf("Find na DM = %+v, %v", c, err)
	}
	for _, q := range [][2]string{{"b1", "dado"}, {"b2", "dado"}, {"ana", "ola"}} {
		if _, err := s.Find(ctx, inChannel, q[0], q[1]); !errors.Is(err, ErrNotFound) {
			t.Errorf("Find(%v) = %v", q, err)
		}
	}
}

func TestReplaceSoGravaListaValida(t *testing.T) {
	w, s := newWorld()
	ctx := context.Background()
	if _, err := s.Replace(ctx, "b1", json.RawMessage(`[{"name":"X"}]`)); err == nil || w.saved[FromAPI] != nil {
		t.Errorf("lista inválida gravou: %v", err)
	}
	if got, err := s.Replace(ctx, "b1", json.RawMessage(`[{"name":"x","description":"y"}]`)); err != nil || len(got) != 1 {
		t.Errorf("Replace = %v, %v", got, err)
	}
	if err := s.SetRules(ctx, "b1", []Command{{Name: "regra"}}); err != nil {
		t.Fatal(err)
	}
	if own, _ := s.Own(ctx, "b1"); len(own) != 1 || own[0].Name != "x" {
		t.Errorf("a API só vê a lista dela: %+v", own)
	}
}
