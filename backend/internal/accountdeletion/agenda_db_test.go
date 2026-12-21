package accountdeletion

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// As mensagens agendadas e os lembretes são só da pessoa: somem com a conta. O
// lembrete que outra pessoa pediu de uma DM dela fica, sem a mensagem.
func TestDBEraseApagaAgendadasELembretes(t *testing.T) {
	db := eraseDB(t)
	f := fixture{t, db}
	me, other := f.user(), f.user()
	ch := f.channel(f.server(other, me), other)
	dm := f.dm(me, other)
	noCanal, naDM := f.message(other, ch, ""), f.message(me, "", dm)
	alheio := uuid.NewString()
	f.exec(`INSERT INTO scheduled_messages (id, user_id, channel_id, content, send_at) VALUES ($1, $2, $3, 'oi', now())`, uuid.NewString(), me, ch)
	f.exec(`INSERT INTO message_reminders (id, user_id, message_id, remind_at) VALUES ($1, $2, $3, now())`, uuid.NewString(), me, noCanal)
	f.exec(`INSERT INTO message_reminders (id, user_id, message_id, remind_at) VALUES ($1, $2, $3, now())`, alheio, other, naDM)

	if _, err := NewRepository(db).Erase(context.Background(), me); err != nil {
		t.Fatalf("Erase: %v", err)
	}
	for _, tabela := range []string{"scheduled_messages", "message_reminders"} {
		if f.exists(`SELECT 1 FROM `+tabela+` WHERE user_id = $1`, me) {
			t.Errorf("%s ainda tem linhas da conta excluída", tabela)
		}
	}
	if !f.exists(`SELECT 1 FROM message_reminders WHERE id = $1 AND message_id IS NULL`, alheio) {
		t.Error("o lembrete da outra pessoa deveria ficar, sem a mensagem")
	}
}
