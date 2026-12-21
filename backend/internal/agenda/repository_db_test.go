package agenda

import (
	"context"
	"errors"
	"os"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável).

type banco struct {
	t  *testing.T
	db *pgxpool.Pool
	*Repository
}

func abrirBanco(t *testing.T) banco {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	return banco{t, db, NewRepository(db)}
}

func (b banco) exec(sql string, args ...any) {
	b.t.Helper()
	if _, err := b.db.Exec(context.Background(), sql, args...); err != nil {
		b.t.Fatalf("%s: %v", sql, err)
	}
}

func (b banco) pessoa() string {
	b.t.Helper()
	id := uuid.NewString()
	b.exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, "u"+id[:8])
	b.t.Cleanup(func() { b.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// canal cria um servidor com um canal e devolve o id do canal.
func (b banco) canal(dono string) string {
	b.t.Helper()
	servidor, canal := uuid.NewString(), uuid.NewString()
	b.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Salinha', $2)`, servidor, dono)
	b.t.Cleanup(func() { b.db.Exec(context.Background(), `DELETE FROM servers WHERE id = $1`, servidor) })
	b.exec(`INSERT INTO channels (id, server_id, name, created_by) VALUES ($1, $2, 'geral', $3)`, canal, servidor, dono)
	return canal
}

func (b banco) agendar(userID, canal string, at time.Time) string {
	b.t.Helper()
	m := Scheduled{ID: uuid.NewString(), userID: userID, ChannelID: &canal, Content: "oi", MentionRoleIDs: []string{"r1"}, SendAt: at}
	if err := b.InsertScheduled(context.Background(), m, MaxScheduled); err != nil {
		b.t.Fatal(err)
	}
	return m.ID
}

// minhas: das reservadas, só as desta pessoa (o banco de teste é compartilhado).
func minhas(list []Scheduled, userID string) []Scheduled {
	var out []Scheduled
	for _, m := range list {
		if m.userID == userID {
			out = append(out, m)
		}
	}
	return out
}

func TestAgendadasNoBanco(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC().Truncate(time.Second)
	ana, caio := b.pessoa(), b.pessoa()
	canal := b.canal(ana)
	vencida := b.agendar(ana, canal, now.Add(-time.Minute))
	depois := b.agendar(ana, canal, now.Add(time.Hour))

	list, err := b.ListScheduled(ctx, ana)
	if err != nil || len(list) != 2 || list[0].ID != vencida || list[0].Origin.ChannelName != "geral" || list[0].Origin.ServerName != "Salinha" {
		t.Fatalf("ListScheduled = %+v, %v", list, err)
	}
	if list, _ := b.ListScheduled(ctx, caio); len(list) != 0 {
		t.Errorf("outra pessoa vê %+v", list)
	}
	if err := b.InsertScheduled(ctx, Scheduled{ID: uuid.NewString(), userID: ana, ChannelID: &canal, Content: "x", MentionRoleIDs: []string{}, SendAt: now}, 2); !errors.Is(err, ErrFull) {
		t.Errorf("acima do teto = %v", err)
	}

	// Dois processos ao mesmo tempo: só um reserva.
	var wg sync.WaitGroup
	pegas := make([][]Scheduled, 4)
	for i := range pegas {
		wg.Add(1)
		go func() {
			defer wg.Done()
			got, err := b.ClaimDue(ctx, now, now.Add(-claimTTL), 1000)
			if err != nil {
				t.Error(err)
			}
			pegas[i] = minhas(got, ana)
		}()
	}
	wg.Wait()
	total := 0
	for _, p := range pegas {
		total += len(p)
	}
	if total != 1 {
		t.Fatalf("reservada %d vezes; quer 1", total)
	}
	if ok, _ := b.DeleteScheduled(ctx, ana, vencida); ok || !errors.Is(b.missing(ctx, ana, vencida), ErrSending) {
		t.Error("a que está saindo não pode ser apagada")
	}

	// O servidor caiu: a reserva vence e outra rodada pega de novo.
	mais := now.Add(claimTTL + time.Second)
	if got, err := b.ClaimDue(ctx, mais, mais.Add(-claimTTL), 1000); err != nil || len(minhas(got, ana)) != 1 {
		t.Errorf("reserva vencida = %+v, %v", got, err)
	}
	if err := b.Fail(ctx, vencida, ReasonLate, now); err != nil {
		t.Fatal(err)
	}
	if m, err := b.FindScheduled(ctx, ana, vencida); err != nil || m.Status != StatusFailed || *m.FailReason != ReasonLate {
		t.Errorf("falha = %+v, %v", m, err)
	}

	// Não perturbe segura o aviso; ao sair dele, o aviso vai uma vez só.
	b.exec(`UPDATE users SET status = 'dnd' WHERE id = $1`, ana)
	for _, passo := range []struct {
		status string
		quer   int
	}{{"dnd", 0}, {"online", 1}, {"online", 0}} {
		b.exec(`UPDATE users SET status = $2 WHERE id = $1`, ana, passo.status)
		got, err := b.ClaimFailNotices(ctx, now, 1000)
		if err != nil || len(minhas(got, ana)) != passo.quer {
			t.Errorf("avisos em %s = %d, %v; quer %d", passo.status, len(minhas(got, ana)), err, passo.quer)
		}
	}
	for i, quer := range []bool{true, false} {
		if ok, err := b.SeeScheduled(ctx, ana, now); err != nil || ok != quer {
			t.Errorf("SeeScheduled %d = %v, %v", i, ok, err)
		}
	}

	if ok, err := b.EditScheduled(ctx, ana, vencida, "novo"); !ok || err != nil {
		t.Errorf("EditScheduled = %v, %v", ok, err)
	}
	if ok, _ := b.RescheduleScheduled(ctx, ana, vencida, "novo", now.Add(time.Hour), 1); ok || !errors.Is(b.missing(ctx, ana, vencida), ErrFull) {
		t.Error("reagendar acima do teto deveria dar ErrFull")
	}
	if ok, err := b.RescheduleScheduled(ctx, ana, vencida, "novo", now.Add(time.Hour), 2); !ok || err != nil {
		t.Errorf("RescheduleScheduled = %v, %v", ok, err)
	}
	if ok, _ := b.EditScheduled(ctx, caio, depois, "invasão"); ok {
		t.Error("outra pessoa editou")
	}
}

func TestEnviarAgoraNoBanco(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC().Truncate(time.Second)
	ana := b.pessoa()
	canal := b.canal(ana)
	amanha := now.Add(24 * time.Hour)
	id := b.agendar(ana, canal, amanha)
	b.exec(`UPDATE scheduled_messages SET reply_to_id = $2 WHERE id = $1`, id, uuid.NewString())

	m, err := b.ClaimOne(ctx, ana, id, now)
	if err != nil || m.Status != StatusPending || !m.SendAt.Equal(amanha) || len(m.MentionRoleIDs) != 1 {
		t.Fatalf("ClaimOne = %+v, %v; quer a linha como era", m, err)
	}
	if _, err := b.ClaimOne(ctx, ana, id, now); !errors.Is(err, ErrNotFound) {
		t.Errorf("reservar de novo = %v", err)
	}
	if err := b.Release(ctx, *m, true); err != nil {
		t.Fatal(err)
	}
	volta, err := b.FindScheduled(ctx, ana, id)
	if err != nil || volta.Status != StatusPending || !volta.SendAt.Equal(amanha) || volta.ReplyToID != nil {
		t.Errorf("devolvida = %+v, %v", volta, err)
	}
	if _, err := b.ClaimOne(ctx, ana, id, now); err != nil {
		t.Fatal(err)
	}
	if err := b.Finish(ctx, id); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(b.missing(ctx, ana, id), ErrNotFound) {
		t.Error("a que saiu deveria sumir")
	}
	outra := b.agendar(ana, canal, amanha)
	if ok, err := b.DeleteScheduled(ctx, ana, outra); !ok || err != nil {
		t.Errorf("DeleteScheduled = %v, %v", ok, err)
	}
}

func TestContaSuspensaNaoEnviaNemRecebeAviso(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC()
	ana := b.pessoa()
	id := b.agendar(ana, b.canal(ana), now.Add(-time.Minute))
	b.exec(`INSERT INTO message_reminders (id, user_id, remind_at, fired_at) VALUES ($1, $2, $3, $3)`, uuid.NewString(), ana, now)
	for _, passo := range []struct {
		suspensa string
		quer     int
	}{{"now()", 0}, {"NULL", 1}} {
		b.exec(`UPDATE users SET suspended_at = `+passo.suspensa+` WHERE id = $1`, ana)
		got, err := b.ClaimDue(ctx, now, now.Add(-claimTTL), 1000)
		if err != nil || len(minhas(got, ana)) != passo.quer {
			t.Errorf("suspended_at %s: reservadas %d, %v; quer %d", passo.suspensa, len(minhas(got, ana)), err, passo.quer)
		}
		avisos, err := b.ClaimReminderNotices(ctx, now, 1000)
		n := 0
		for _, r := range avisos {
			if r.userID == ana {
				n++
			}
		}
		if err != nil || n != passo.quer {
			t.Errorf("suspended_at %s: avisos %d, %v; quer %d", passo.suspensa, n, err, passo.quer)
		}
	}
	if m, err := b.FindScheduled(ctx, ana, id); err != nil || m.Status != StatusSending {
		t.Errorf("depois da suspensão = %+v, %v", m, err)
	}
}

// Quem usa muito passa do teto da lista: os vistos antigos é que ficam de fora.
func TestListaCheiaMantemOsPendentes(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC()
	ana := b.pessoa()
	b.exec(`INSERT INTO message_reminders (id, user_id, remind_at, fired_at, seen_at)
		SELECT gen_random_uuid(), $1, $2::timestamptz - g * interval '1 hour', $2, $2 FROM generate_series(1, 210) g`, ana, now)
	pendente := uuid.NewString()
	b.exec(`INSERT INTO message_reminders (id, user_id, remind_at) VALUES ($1, $2, $3)`, pendente, ana, now.Add(time.Hour))
	list, err := b.ListReminders(ctx, ana)
	if err != nil || len(list) != listLimit || list[len(list)-1].ID != pendente {
		t.Errorf("lista = %d, %v; quer %d com o pendente no fim", len(list), err, listLimit)
	}
}

func TestCanalApagadoNaoLevaOTexto(t *testing.T) {
	b, ctx := abrirBanco(t), context.Background()
	ana := b.pessoa()
	canal := b.canal(ana)
	id := b.agendar(ana, canal, time.Now().Add(time.Hour))
	b.exec(`DELETE FROM channels WHERE id = $1`, canal)
	if m, err := b.FindScheduled(ctx, ana, id); err != nil || m.Content != "oi" {
		t.Errorf("depois de apagar o canal = %+v, %v", m, err)
	}
}

func TestLembretesNoBanco(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC().Truncate(time.Second)
	ana, caio := b.pessoa(), b.pessoa()
	canal := b.canal(ana)
	m1, m2 := uuid.NewString(), uuid.NewString()
	for _, id := range []string{m1, m2} {
		b.exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, 'oi')`, id, caio, canal)
	}
	set := func(msg string, at time.Time, max int) error {
		return b.SetReminder(ctx, uuid.NewString(), ana, msg, at, max)
	}
	if err := set(m1, now.Add(time.Hour), 1); err != nil {
		t.Fatal(err)
	}
	if err := set(m1, now.Add(-time.Minute), 1); err != nil {
		t.Errorf("mudar o mesmo lembrete no teto = %v", err)
	}
	if err := set(m2, now.Add(time.Hour), 1); !errors.Is(err, ErrFull) {
		t.Errorf("acima do teto = %v", err)
	}
	list, err := b.ListReminders(ctx, ana)
	if err != nil || len(list) != 1 || !list[0].RemindAt.Equal(now.Add(-time.Minute)) {
		t.Fatalf("ListReminders = %+v, %v; quer um só, com o horário novo", list, err)
	}
	id := list[0].ID

	disparados := 0
	for range 2 {
		users, err := b.FireDue(ctx, now, 1000)
		if err != nil {
			t.Fatal(err)
		}
		for _, u := range users {
			if u == ana {
				disparados++
			}
		}
	}
	if disparados != 1 {
		t.Errorf("disparou %d vezes; quer 1", disparados)
	}

	// A mensagem apagada não leva o lembrete; em Não perturbe o aviso espera.
	b.exec(`DELETE FROM messages WHERE id = $1`, m1)
	for _, passo := range []struct {
		status string
		quer   int
	}{{"dnd", 0}, {"idle", 1}, {"idle", 0}} {
		b.exec(`UPDATE users SET status = $2 WHERE id = $1`, ana, passo.status)
		got, err := b.ClaimReminderNotices(ctx, now, 1000)
		if err != nil {
			t.Fatal(err)
		}
		n := 0
		for _, r := range got {
			if r.ID == id {
				n++
				if r.MessageID != nil {
					t.Error("o lembrete deveria ter perdido a mensagem")
				}
			}
		}
		if n != passo.quer {
			t.Errorf("avisos em %s = %d; quer %d", passo.status, n, passo.quer)
		}
	}
	if ok, err := b.SeeReminders(ctx, ana, []string{uuid.NewString()}, now); ok || err != nil {
		t.Errorf("ver outro = %v, %v", ok, err)
	}
	if ok, err := b.SeeReminders(ctx, ana, []string{}, now); !ok || err != nil {
		t.Errorf("ver todos = %v, %v", ok, err)
	}

	if err := b.MoveReminder(ctx, caio, id, now.Add(time.Hour), 1); !errors.Is(err, ErrNotFound) {
		t.Errorf("mudar o de outra pessoa = %v", err)
	}
	if err := b.MoveReminder(ctx, ana, id, now.Add(time.Hour), 1); err != nil {
		t.Errorf("MoveReminder = %v", err)
	}
	if err := set(m2, now.Add(time.Hour), 2); err != nil {
		t.Fatal(err)
	}
	if err := b.MoveReminder(ctx, ana, id, now.Add(time.Hour), 1); !errors.Is(err, ErrFull) {
		t.Errorf("mudar acima do teto = %v", err)
	}
	if err := b.DeleteReminder(ctx, ana, id); err != nil {
		t.Error(err)
	}
	if list, _ := b.ListReminders(ctx, ana); len(list) != 1 {
		t.Errorf("depois de apagar = %+v", list)
	}
}

func TestPurgeNoBanco(t *testing.T) {
	b, ctx, now := abrirBanco(t), context.Background(), time.Now().UTC()
	ana := b.pessoa()
	canal := b.canal(ana)
	velha, nova, esquecida := b.agendar(ana, canal, now), b.agendar(ana, canal, now), b.agendar(ana, canal, now)
	dias := func(n int) time.Time { return now.Add(-time.Duration(n) * 24 * time.Hour) }
	b.exec(`UPDATE scheduled_messages SET status = 'failed', failed_at = $2, seen_at = $2 WHERE id = $1`, velha, dias(31))
	b.exec(`UPDATE scheduled_messages SET status = 'failed', failed_at = $2 WHERE id = $1`, nova, dias(31))
	b.exec(`UPDATE scheduled_messages SET status = 'failed', failed_at = $2 WHERE id = $1`, esquecida, dias(91))
	b.exec(`INSERT INTO message_reminders (id, user_id, remind_at, fired_at, seen_at) VALUES ($1, $2, $3, $3, $3)`, uuid.NewString(), ana, dias(31))
	if err := b.Purge(ctx, now); err != nil {
		t.Fatal(err)
	}
	list, _ := b.ListScheduled(ctx, ana)
	if len(list) != 1 || list[0].ID != nova {
		t.Errorf("sobrou %+v; quer só a não vista de 31 dias", list)
	}
	if rem, _ := b.ListReminders(ctx, ana); len(rem) != 0 {
		t.Errorf("lembretes = %+v", rem)
	}
}
