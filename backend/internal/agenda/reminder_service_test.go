package agenda

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
)

func lembretes(store *memReminders, found ...message.Favorite) (*ReminderService, *fakePub, *fakePush) {
	pub, push := &fakePub{}, &fakePush{}
	return NewReminderService(ReminderDeps{
		Store: store, Messages: fakeMessages{found: found}, Pub: pub, Push: push, Ages: adultRooms{},
		Now: func() time.Time { return agora },
	}), pub, push
}

func canalFav() message.Favorite {
	return message.Favorite{
		MessageID: msg1,
		Message:   &message.Message{ID: msg1, ChannelID: ptr(canal1), Content: "reunião às 10", Author: &message.Author{DisplayName: "Caio"}},
		Origin:    &message.FavoriteOrigin{ServerID: "s1", ChannelName: "geral"},
	}
}

func TestSetReminder(t *testing.T) {
	ctx, at := context.Background(), agora.Add(20*time.Minute)
	store := &memReminders{}
	svc, pub, _ := lembretes(store, canalFav())
	if err := svc.Set(ctx, "ana", msg1, at); err != nil || len(store.set) != 1 || len(pub.events) != 1 {
		t.Fatalf("Set = %v, %v, %v", err, store.set, pub.events)
	}
	for _, ruim := range []time.Time{agora, agora.Add(400 * 24 * time.Hour)} {
		if err := svc.Set(ctx, "ana", msg1, ruim); !errors.Is(err, ErrInvalidTime) {
			t.Errorf("Set(%v) = %v; quer ErrInvalidTime", ruim, err)
		}
	}
}

func TestSetReminderNaoContaOQueExiste(t *testing.T) {
	for nome, found := range map[string][]message.Favorite{
		"apagada":    nil,
		"sem acesso": {{MessageID: msg1, Unavailable: true}},
	} {
		svc, _, _ := lembretes(&memReminders{}, found...)
		if err := svc.Set(context.Background(), "ana", msg1, agora.Add(time.Hour)); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s: Set = %v; quer ErrNotFound", nome, err)
		}
	}
}

func TestListDizASituacaoDeCadaMensagem(t *testing.T) {
	semAcesso := "33333333-3333-4333-8333-333333333333"
	store := &memReminders{rows: []Reminder{{ID: "a", MessageID: ptr(msg1)}, {ID: "b", MessageID: ptr(semAcesso)}, {ID: "c"}}}
	svc, _, _ := lembretes(store, canalFav(), message.Favorite{MessageID: semAcesso, Unavailable: true})
	list, err := svc.List(context.Background(), "ana")
	if err != nil {
		t.Fatal(err)
	}
	quer := []string{StateOK, StateNoAccess, StateDeleted}
	for i, estado := range quer {
		if list[i].State != estado || (list[i].Message != nil) != (estado == StateOK) {
			t.Errorf("lembrete %d = %+v; quer %s", i, list[i], estado)
		}
	}
}

func TestPushFiredNaoMostraOQueAPessoaNaoLe(t *testing.T) {
	store := &memReminders{rows: []Reminder{{ID: "a", MessageID: ptr(msg1), userID: "ana"}}}
	casos := []struct {
		nome  string
		found []message.Favorite
		corpo string
		canal string
	}{
		{"lê", []message.Favorite{canalFav()}, "Caio: reunião às 10", canal1},
		{"apagada", nil, "A mensagem que você pediu para lembrar foi apagada.", ""},
		{"sem acesso", []message.Favorite{{MessageID: msg1, Unavailable: true}}, "Você não tem mais acesso à mensagem que pediu para lembrar.", ""},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			svc, _, push := lembretes(store, caso.found...)
			svc.PushFired(context.Background())
			if len(push.sent) != 1 {
				t.Fatalf("push = %+v", push.sent)
			}
			n := push.sent[0]
			if n.UserID != "ana" || n.Body != caso.corpo || n.Data["channel_id"] != caso.canal || n.Data["type"] != "reminder" {
				t.Errorf("aviso = %+v", n)
			}
		})
	}
}

// Canal 18+ (ADR 0111): o aviso aparece na tela bloqueada, então não leva o texto
// nem o nome do tópico, que é escrito por quem o criou.
func TestPushFiredDeCanal18SaiSemConteudo(t *testing.T) {
	for _, noTopico := range []bool{false, true} {
		fav, nome := canalFav(), "geral"
		if noTopico {
			fav.Origin.TopicParentID, nome = "pai", "Canal 18+"
		}
		svc, _, push := lembretes(&memReminders{rows: []Reminder{{ID: "a", MessageID: ptr(msg1), userID: "ana"}}}, fav)
		svc.Ages = adultRooms{canal1: true}
		svc.PushFired(context.Background())
		if len(push.sent) != 1 {
			t.Fatalf("push = %+v", push.sent)
		}
		n := push.sent[0]
		if n.Body != "Lembrete de uma mensagem em um canal 18+" || n.Data["channel_id"] != canal1 || n.Data["name"] != nome {
			t.Errorf("tópico %v: aviso = %+v", noTopico, n)
		}
	}
}

func TestPushFiredComErroDeLeituraSaiSemConteudo(t *testing.T) {
	svc, _, push := lembretes(&memReminders{rows: []Reminder{{ID: "a", MessageID: ptr(msg1), userID: "ana"}}})
	svc.Messages = fakeMessages{err: errors.New("banco fora")}
	svc.PushFired(context.Background())
	if len(push.sent) != 1 || push.sent[0].Body != "Abra a Salinha para ver o seu lembrete." {
		t.Errorf("push = %+v", push.sent)
	}
}

func TestReminderNoticeLevaAConversa(t *testing.T) {
	dm := message.Message{ID: msg1, ConversationID: ptr("cv1"), Attachments: []message.Attachment{{}}}
	casos := map[string]message.FavoriteOrigin{
		"Caio":   {ConversationType: "dm", DMUser: &message.Author{DisplayName: "Caio"}},
		"Galera": {ConversationType: "group", ConversationName: "Galera"},
		"Grupo":  {ConversationType: "group"},
	}
	for nome, origem := range casos {
		n := reminderNotice(Reminder{State: StateOK, Message: &dm, Origin: &origem})
		if n.Data["name"] != nome || n.Data["conversation_id"] != "cv1" || n.Body != "Alguém: Enviou um anexo" {
			t.Errorf("%s: aviso = %+v", nome, n)
		}
	}
	if n := reminderNotice(Reminder{State: StateOK, Message: &message.Message{ID: msg1}}); n.Body != "Mensagem de Alguém" || n.Data["message_id"] != msg1 {
		t.Errorf("sem texto nem origem = %+v", n)
	}
}

func TestReminderNoticeDeTopicoLevaOCanalPai(t *testing.T) {
	f := canalFav()
	if n := reminderNotice(Reminder{State: StateOK, Message: f.Message, Origin: f.Origin}); n.Data["parent_id"] != "" {
		t.Errorf("canal comum = %+v", n.Data)
	}
	f.Origin.TopicParentID = "pai"
	n := reminderNotice(Reminder{State: StateOK, Message: f.Message, Origin: f.Origin})
	if n.Data["parent_id"] != "pai" || n.Data["channel_id"] != canal1 {
		t.Errorf("tópico = %+v; quer o tópico e o canal pai", n.Data)
	}
}

func TestLembreteMudarApagarVerEDisparar(t *testing.T) {
	ctx := context.Background()
	svc, pub, _ := lembretes(&memReminders{news: true})
	if err := svc.Move(ctx, "ana", "a", agora.Add(time.Hour)); err != nil {
		t.Error(err)
	}
	if err := svc.Move(ctx, "ana", "a", agora); !errors.Is(err, ErrInvalidTime) {
		t.Errorf("Move no passado = %v", err)
	}
	if err := svc.Delete(ctx, "ana", "a"); err != nil {
		t.Error(err)
	}
	if err := svc.See(ctx, "ana", nil); err != nil {
		t.Error(err)
	}
	svc.FireDue(ctx)
	if len(pub.events) != 4 {
		t.Errorf("eventos = %v; quer mudar, apagar, ver e disparar", pub.events)
	}

	svc, pub, _ = lembretes(&memReminders{err: ErrFull})
	if err := svc.Move(ctx, "ana", "a", agora.Add(time.Hour)); !errors.Is(err, ErrFull) {
		t.Errorf("Move no teto = %v", err)
	}
	if err := svc.Delete(ctx, "ana", "a"); err == nil {
		t.Error("Delete com erro = nil")
	}
	if _, err := svc.List(ctx, "ana"); err == nil || len(pub.events) != 0 {
		t.Errorf("com erro: List = %v, eventos %v", err, pub.events)
	}
}
