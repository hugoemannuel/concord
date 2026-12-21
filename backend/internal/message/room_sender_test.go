package message

import (
	"context"
	"errors"
	"testing"
)

type fakeRoomWriter struct {
	ids   []string
	rooms []string
	roles []string
	err   error
	reply error
}

func (f *fakeRoomWriter) replyTarget(_ context.Context, id *string, _, _ string) (*string, error) {
	return id, f.reply
}

func (f *fakeRoomWriter) CreateChannelMessageWithRoles(ctx context.Context, channelID, _, _ string, _ *string, _ []string, _, _ *string, _ *GifMetadata, roles []string) (*Message, error) {
	f.ids, f.rooms, f.roles = append(f.ids, newMessageID(ctx)), append(f.rooms, "canal:"+channelID), roles
	return &Message{}, f.err
}

func (f *fakeRoomWriter) CreateConversationMessage(ctx context.Context, conversationID, _, _ string, _ *string, _ []string, _, _ *string, _ *GifMetadata) (*Message, error) {
	f.ids, f.rooms = append(f.ids, newMessageID(ctx)), append(f.rooms, "conversa:"+conversationID)
	return &Message{}, f.err
}

type fakeSendAccess struct{ err error }

func (f fakeSendAccess) CanSend(context.Context, Room, string, bool) error { return f.err }

func channelOut(content string) Outgoing {
	return Outgoing{ID: "m-1", Room: Room{ChannelID: "c1"}, AuthorID: "ana", Content: content, MentionRoleIDs: []string{"r1"}}
}

func TestRoomSenderUsaOIdDecidido(t *testing.T) {
	w := &fakeRoomWriter{}
	s := &RoomSender{messages: w, access: fakeSendAccess{}}
	if err := s.Send(context.Background(), channelOut("oi")); err != nil {
		t.Fatal(err)
	}
	dm := Outgoing{ID: "m-2", Room: Room{ConversationID: "d1"}, AuthorID: "ana", Content: "oi"}
	if err := s.Send(context.Background(), dm); err != nil {
		t.Fatal(err)
	}
	if len(w.ids) != 2 || w.ids[0] != "m-1" || w.ids[1] != "m-2" {
		t.Errorf("ids = %v", w.ids)
	}
	if w.rooms[0] != "canal:c1" || w.rooms[1] != "conversa:d1" || len(w.roles) != 1 {
		t.Errorf("salas = %v, cargos = %v", w.rooms, w.roles)
	}
}

func TestRoomSenderRecusaSemAcesso(t *testing.T) {
	w := &fakeRoomWriter{}
	s := &RoomSender{messages: w, access: fakeSendAccess{err: ErrBlocked}}
	if err := s.Send(context.Background(), channelOut("oi")); !errors.Is(err, ErrBlocked) {
		t.Errorf("Send = %v; quer ErrBlocked", err)
	}
	if err := s.Check(context.Background(), channelOut("oi")); !errors.Is(err, ErrBlocked) {
		t.Errorf("Check = %v; quer ErrBlocked", err)
	}
	if len(w.ids) != 0 {
		t.Errorf("criou mensagem sem acesso: %v", w.ids)
	}
}

func TestRoomSenderComandoNaoViraMensagem(t *testing.T) {
	w := &fakeRoomWriter{}
	s := &RoomSender{messages: w, access: fakeSendAccess{}, command: func(_ context.Context, _, _, content string) bool { return content == "/play x" }}
	if err := s.Send(context.Background(), channelOut("/play x")); err != nil || len(w.ids) != 0 {
		t.Errorf("comando: err %v, mensagens %v", err, w.ids)
	}
	if err := s.Send(context.Background(), channelOut("oi")); err != nil || len(w.ids) != 1 {
		t.Errorf("texto comum: err %v, mensagens %v", err, w.ids)
	}
}

func TestRoomSenderCheckConfereTextoEResposta(t *testing.T) {
	s := &RoomSender{messages: &fakeRoomWriter{}, access: fakeSendAccess{}}
	if err := s.Check(context.Background(), channelOut("  ")); !errors.Is(err, ErrContentRequired) {
		t.Errorf("sem texto = %v", err)
	}
	s.messages = &fakeRoomWriter{reply: ErrInvalidReply}
	if err := s.Check(context.Background(), channelOut("oi")); !errors.Is(err, ErrInvalidReply) {
		t.Errorf("resposta apagada = %v", err)
	}
}

func TestNewMessageIDSemContextoENovo(t *testing.T) {
	a, b := newMessageID(context.Background()), newMessageID(context.Background())
	if a == b || len(a) != 36 {
		t.Errorf("ids = %q, %q", a, b)
	}
}
