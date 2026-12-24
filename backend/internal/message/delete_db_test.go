package message

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/google/uuid"
)

// participants: quem recebe os eventos da DM nos testes de banco.
type participants struct{ fakeRooms }

type deletes struct {
	fakePublisher
	events []DeleteEvent
}

func (d *deletes) PublishMessageDelete(e DeleteEvent) { d.events = append(d.events, e) }

// Apagar na DM: só o autor, só naquela conversa, e os dois são avisados. A porta de
// bot (RichSender.Delete) serve para canal e para DM.
func TestDBApagarMensagemDaDM(t *testing.T) {
	e := newExternalDB(t)
	pub := &deletes{}
	e.service.publisher, e.service.convResolver = pub, participants{}
	send := func(room Room) string {
		t.Helper()
		id := uuid.NewString()
		if _, err := e.db.Exec(e.ctx, `INSERT INTO messages (id, author_id, channel_id, conversation_id, content) VALUES ($1, $2, NULLIF($3, '')::uuid, NULLIF($4, '')::uuid, 'oi')`,
			id, e.ana, room.ChannelID, room.ConversationID); err != nil {
			t.Fatal(err)
		}
		return id
	}
	dm, canal := Room{ConversationID: e.dm}, Room{ChannelID: e.canal}
	first := send(dm)
	if err := e.service.DeleteConversationMessage(e.ctx, uuid.NewString(), first, e.ana); !errors.Is(err, ErrMessageNotFound) {
		t.Errorf("outra conversa: %v", err)
	}
	if err := e.service.DeleteConversationMessage(e.ctx, e.dm, first, e.bia); !errors.Is(err, ErrNotAuthor) {
		t.Errorf("de outra pessoa: %v", err)
	}
	if err := e.service.DeleteConversationMessage(e.ctx, e.dm, first, e.ana); err != nil {
		t.Fatal(err)
	}
	sender := NewRichSender(e.service, nil, nil)
	second, third := send(dm), send(canal)
	if err := sender.Delete(e.ctx, dm, second, e.bia); !errors.Is(err, ErrMessageNotFound) {
		t.Errorf("bot apagou a de outro: %v", err)
	}
	if err := errors.Join(sender.Delete(e.ctx, dm, second, e.ana), sender.Delete(e.ctx, canal, third, e.ana)); err != nil {
		t.Fatal(err)
	}
	if len(pub.events) != 3 || len(pub.events[1].UserIDs) != 2 || pub.events[2].ServerID != e.destino {
		t.Errorf("eventos = %+v", pub.events)
	}
}

func TestDBAttachmentIntake(t *testing.T) {
	e := newExternalDB(t)
	dir := t.TempDir()
	files, err := media.NewStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	intake := NewAttachmentIntake(e.repo, files)
	room := Room{ChannelID: e.canal}
	stored := func() int {
		entries, _ := os.ReadDir(dir)
		return len(entries)
	}
	a, err := intake.Save(e.ctx, room, e.ana, "../notas.txt", "text/plain", strings.NewReader("oi"))
	if err != nil || a.Filename != "notas.txt" || a.SizeBytes != 2 || a.Kind != "file" {
		t.Fatalf("anexo = %+v, %v", a, err)
	}
	if f, err := intake.Open(a.ID); err != nil {
		t.Error(err)
	} else {
		f.Close()
	}
	if _, err := intake.Save(e.ctx, room, e.ana, "vazio", "", strings.NewReader("")); !errors.Is(err, ErrEmptyFile) || stored() != 1 {
		t.Errorf("vazio: %v, %d arquivos", err, stored())
	}
	if _, err := intake.Save(e.ctx, room, uuid.NewString(), "x", "", strings.NewReader("x")); err == nil || stored() != 1 {
		t.Errorf("autor que não existe: %v, %d arquivos", err, stored())
	}
	canceled, cancel := context.WithCancel(e.ctx)
	cancel()
	intake.Discard(e.ctx, e.bia, []string{a.ID}) // de outra pessoa: fica
	intake.Discard(e.ctx, e.ana, nil)
	if stored() != 1 {
		t.Fatal("apagou o anexo de outra pessoa")
	}
	intake.Discard(canceled, e.ana, []string{a.ID})
	if stored() != 0 {
		t.Error("com o pedido cancelado, o arquivo ficou")
	}
	intake.Discard(e.ctx, e.ana, []string{"não é id"}) // só registra
}
