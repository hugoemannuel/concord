package auth

import (
	"context"
	"errors"
	"testing"
	"time"
)

type fakeReminderStore struct {
	candidates []ReminderCandidate
	claimed    map[string]bool
	listErr    error
	claimErr   error
	releaseErr error
	lastFrom   time.Time
	lastTo     time.Time
	listCalls  int
}

func newFakeReminderStore(candidates ...ReminderCandidate) *fakeReminderStore {
	return &fakeReminderStore{
		candidates: candidates,
		claimed:    make(map[string]bool),
	}
}

func (s *fakeReminderStore) ListUnverifiedForReminder(_ context.Context, from, to time.Time, limit int) ([]ReminderCandidate, error) {
	s.listCalls++
	s.lastFrom = from
	s.lastTo = to
	if s.listErr != nil {
		return nil, s.listErr
	}
	var out []ReminderCandidate
	for _, c := range s.candidates {
		if s.claimed[c.UserID] {
			continue
		}
		out = append(out, c)
		if len(out) == limit {
			break
		}
	}
	return out, nil
}

func (s *fakeReminderStore) ClaimVerificationReminder(_ context.Context, userID string, _ time.Time) (bool, error) {
	if s.claimErr != nil {
		return false, s.claimErr
	}
	if s.claimed[userID] {
		return false, nil
	}
	s.claimed[userID] = true
	return true, nil
}

func (s *fakeReminderStore) ReleaseVerificationReminder(_ context.Context, userID string) error {
	if s.releaseErr != nil {
		return s.releaseErr
	}
	delete(s.claimed, userID)
	return nil
}

type fakeReminderSender struct {
	sent   []string
	failOn map[string]error
}

func (f *fakeReminderSender) SendVerificationReminder(_ context.Context, userID, _, _ string) error {
	if err := f.failOn[userID]; err != nil {
		return err
	}
	f.sent = append(f.sent, userID)
	return nil
}

func newTestReminderJob(store reminderStore, sender reminderSender, now *time.Time) *EmailReminderJob {
	brt := time.FixedZone("BRT", -3*60*60)
	j := NewEmailReminderJob(store, sender)
	j.zone = brt
	j.now = func() time.Time { return *now }
	j.sendDelay = 0
	return j
}

func TestEmailReminderWaitsUntilConfiguredHour(t *testing.T) {
	brt := time.FixedZone("BRT", -3*60*60)
	now := time.Date(2026, 12, 27, 9, 59, 0, 0, brt)
	store := newFakeReminderStore(ReminderCandidate{UserID: "u1", Email: "a@x.com", DisplayName: "Ana"})
	sender := &fakeReminderSender{}
	job := newTestReminderJob(store, sender, &now)

	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 0 || store.listCalls != 0 {
		t.Fatalf("não deveria rodar antes das 10h: enviados=%v listCalls=%d", sender.sent, store.listCalls)
	}
}

func TestEmailReminderSendsOncePerDayAndNeverTwicePerUser(t *testing.T) {
	brt := time.FixedZone("BRT", -3*60*60)
	now := time.Date(2026, 12, 27, 10, 5, 0, 0, brt)
	store := newFakeReminderStore(
		ReminderCandidate{UserID: "u1", Email: "a@x.com", DisplayName: "Ana"},
		ReminderCandidate{UserID: "u2", Email: "b@x.com", DisplayName: "Bia"},
	)
	sender := &fakeReminderSender{}
	job := newTestReminderJob(store, sender, &now)
	job.batchSize = 1 // força paginação em múltiplos lotes

	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 2 {
		t.Fatalf("enviados = %v, quer 2", sender.sent)
	}
	if !store.lastFrom.Equal(now.Add(-7*24*time.Hour)) || !store.lastTo.Equal(now.Add(-24*time.Hour)) {
		t.Fatalf("janela inesperada: from=%v to=%v", store.lastFrom, store.lastTo)
	}

	// Segundo tick no mesmo dia não consulta o banco de novo.
	callsBefore := store.listCalls
	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if store.listCalls != callsBefore {
		t.Fatalf("mesmo dia consultou o banco de novo: %d -> %d", callsBefore, store.listCalls)
	}

	// No dia seguinte, um usuário novo recebe, mas u1/u2 já marcados não recebem.
	now = now.Add(24 * time.Hour)
	store.candidates = append(store.candidates, ReminderCandidate{UserID: "u3", Email: "c@x.com", DisplayName: "Caio"})
	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 3 || sender.sent[2] != "u3" {
		t.Fatalf("enviados no dia seguinte = %v, quer [u1 u2 u3]", sender.sent)
	}
}

func TestEmailReminderReleasesClaimOnSendFailureForNextDay(t *testing.T) {
	brt := time.FixedZone("BRT", -3*60*60)
	now := time.Date(2026, 12, 27, 10, 0, 0, 0, brt)
	store := newFakeReminderStore(
		ReminderCandidate{UserID: "u1", Email: "a@x.com", DisplayName: "Ana"},
		ReminderCandidate{UserID: "u2", Email: "b@x.com", DisplayName: "Bia"},
	)
	sender := &fakeReminderSender{failOn: map[string]error{"u1": errors.New("smtp fora")}}
	job := newTestReminderJob(store, sender, &now)
	job.batchSize = 1 // garante que u1 não entra em loop infinito na paginação

	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 1 || sender.sent[0] != "u2" {
		t.Fatalf("u2 deveria receber mesmo com falha em u1: %v", sender.sent)
	}
	if store.claimed["u1"] {
		t.Fatal("claim de u1 deveria ter sido liberado após falha de SMTP")
	}
	if !store.claimed["u2"] {
		t.Fatal("claim de u2 deveria continuar gravado")
	}

	// No dia seguinte, com SMTP recuperado, u1 recebe.
	now = now.Add(24 * time.Hour)
	delete(sender.failOn, "u1")
	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 2 || sender.sent[1] != "u1" {
		t.Fatalf("u1 deveria receber no dia seguinte: %v", sender.sent)
	}
}

func TestEmailReminderListErrorDoesNotMarkDayDone(t *testing.T) {
	brt := time.FixedZone("BRT", -3*60*60)
	now := time.Date(2026, 12, 27, 10, 0, 0, 0, brt)
	store := newFakeReminderStore(ReminderCandidate{UserID: "u1", Email: "a@x.com", DisplayName: "Ana"})
	store.listErr = errors.New("db indisponível")
	sender := &fakeReminderSender{}
	job := newTestReminderJob(store, sender, &now)

	if err := job.Tick(context.Background()); err == nil {
		t.Fatal("esperava erro na listagem")
	}
	// Quando o banco volta no mesmo dia, o próximo tick consegue rodar.
	store.listErr = nil
	if err := job.Tick(context.Background()); err != nil {
		t.Fatal(err)
	}
	if len(sender.sent) != 1 || sender.sent[0] != "u1" {
		t.Fatalf("após recuperação do banco deveria enviar: %v", sender.sent)
	}
}

func TestEmailReminderRunStopsOnContextCancel(t *testing.T) {
	brt := time.FixedZone("BRT", -3*60*60)
	now := time.Date(2026, 12, 27, 10, 0, 0, 0, brt)
	store := newFakeReminderStore()
	sender := &fakeReminderSender{}
	job := newTestReminderJob(store, sender, &now)
	job.every = time.Hour

	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		job.Run(ctx)
		close(done)
	}()
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run não encerrou ao cancelar o contexto")
	}
}

func TestSendVerificationReminderGeneratesWorkingVerifyLink(t *testing.T) {
	e := newEmailEnv()
	if err := e.h.emails.SendVerificationReminder(context.Background(), e.users.u.ID, e.users.u.Email, e.users.u.DisplayName); err != nil {
		t.Fatal(err)
	}
	if len(e.mail.sent) != 1 {
		t.Fatalf("e-mails enviados = %d, quer 1", len(e.mail.sent))
	}
	if e.mail.sent[0].Subject != "Falta confirmar seu e-mail na Salinha" {
		t.Fatalf("assunto inesperado: %q", e.mail.sent[0].Subject)
	}
	token := e.tokenFromMail(t)
	if err := e.h.emails.VerifyEmail(context.Background(), token); err != nil {
		t.Fatalf("link do lembrete não confirmou o e-mail: %v", err)
	}
	if !e.users.verified {
		t.Fatal("conta não foi marcada como verificada")
	}
}
