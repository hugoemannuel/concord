package xpevent

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/admin"
)

type fakeAudit struct {
	entries []admin.Entry
	err     error
}

func (a *fakeAudit) Record(_ context.Context, e admin.Entry) error {
	if a.err != nil {
		return a.err
	}
	a.entries = append(a.entries, e)
	return nil
}

func TestScheduleValidacoesEConflitos(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, pub := newTestService(&now)
	audit := &fakeAudit{}
	s.WithAudit(audit)
	ctx := context.Background()
	s.tick(ctx) // sorteia HappyHour 8/10 19h–22h

	past := now.Add(-time.Minute)
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, StartsAt: &past, Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("passado = %v, quero ErrInvalid", err)
	}
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindFeriado, Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("feriado = %v, quero ErrInvalid", err)
	}
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, Duration: 25 * time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("duração > 24h = %v, quero ErrInvalid", err)
	}

	holidayStart := time.Date(2026, 10, 12, 10, 0, 0, 0, loc)
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, StartsAt: &holidayStart, Duration: time.Hour}); !errors.Is(err, ErrConflict) {
		t.Errorf("conflito com feriado = %v, quero ErrConflict", err)
	}

	overlapStart := time.Date(2026, 10, 8, 20, 0, 0, 0, loc)
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, StartsAt: &overlapStart, Duration: time.Hour}); !errors.Is(err, ErrConflict) {
		t.Errorf("conflito com sorteado = %v, quero ErrConflict", err)
	}

	future := time.Date(2026, 10, 8, 14, 0, 0, 0, loc)
	ev, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, StartsAt: &future, Duration: time.Hour})
	if err != nil {
		t.Fatalf("schedule futuro: %v", err)
	}
	if !ev.Manual || ev.Status != "scheduled" || len(st.events) != 2 {
		t.Errorf("ev = %+v, events = %d", ev, len(st.events))
	}
	if len(audit.entries) != 1 || audit.entries[0].Action != auditActionSchedule || audit.entries[0].TargetType != auditTargetType {
		t.Errorf("audit = %+v", audit.entries)
	}
	if len(pub.sent) != 1 || pub.sent[0].Next == nil || !pub.sent[0].Next.StartsAt.Equal(future) {
		t.Errorf("ws next = %+v", pub.sent)
	}
}

func TestRescheduleSorteadoEManual(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, pub := newTestService(&now)
	audit := &fakeAudit{}
	s.WithAudit(audit)
	ctx := context.Background()
	s.tick(ctx) // sorteado ID=1 em 8/10 19h–22h

	drawnID := st.events[0].ID

	if _, err := s.Reschedule(ctx, "tech", 0, RescheduleInput{Kind: KindHappyHour, StartsAt: now.Add(time.Hour), Duration: time.Hour}); !errors.Is(err, ErrHoliday) {
		t.Errorf("id 0 = %v, quero ErrHoliday", err)
	}
	if _, err := s.Reschedule(ctx, "tech", -1, RescheduleInput{Kind: KindHappyHour, StartsAt: now.Add(time.Hour), Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("id -1 = %v, quero ErrInvalid", err)
	}
	if _, err := s.Reschedule(ctx, "tech", 999, RescheduleInput{Kind: KindHappyHour, StartsAt: now.Add(time.Hour), Duration: time.Hour}); !errors.Is(err, ErrNotFound) {
		t.Errorf("inexistente = %v, quero ErrNotFound", err)
	}

	// Mudar o sorteado para weekend de 48h sem exigir minGap de 10 dias.
	weekendStart := time.Date(2026, 10, 10, 0, 0, 0, 0, loc)
	updated, err := s.Reschedule(ctx, "tech", drawnID, RescheduleInput{Kind: KindWeekend, StartsAt: weekendStart, Duration: 48 * time.Hour})
	if err != nil {
		t.Fatalf("reschedule weekend 48h: %v", err)
	}
	if updated.Kind != KindWeekend || !updated.EndsAt.Equal(weekendStart.Add(48*time.Hour)) {
		t.Errorf("updated = %+v", updated)
	}
	if len(audit.entries) != 1 || audit.entries[0].Action != auditActionUpdate {
		t.Errorf("audit = %+v", audit.entries)
	}

	// Alterar apenas a duração deve emitir WS porque eventKey inclui EndsAt.
	sentBefore := len(pub.sent)
	updated, err = s.Reschedule(ctx, "tech", drawnID, RescheduleInput{Kind: KindWeekend, StartsAt: weekendStart, Duration: 24 * time.Hour})
	if err != nil {
		t.Fatalf("reschedule duração: %v", err)
	}
	if len(pub.sent) != sentBefore+1 || !updated.EndsAt.Equal(weekendStart.Add(24*time.Hour)) {
		t.Errorf("esperava aviso WS ao mudar só a duração: sent=%d -> %d", sentBefore, len(pub.sent))
	}

	// Conflito com feriado.
	natal := time.Date(2026, 12, 25, 10, 0, 0, 0, loc)
	if _, err := s.Reschedule(ctx, "tech", drawnID, RescheduleInput{Kind: KindHappyHour, StartsAt: natal, Duration: time.Hour}); !errors.Is(err, ErrConflict) {
		t.Errorf("natal = %v, quero ErrConflict", err)
	}

	// Evento já iniciado não é editável.
	now = weekendStart.Add(time.Minute)
	if _, err := s.Reschedule(ctx, "tech", drawnID, RescheduleInput{Kind: KindHappyHour, StartsAt: now.Add(time.Hour), Duration: time.Hour}); !errors.Is(err, ErrNotEditable) {
		t.Errorf("ativo = %v, quero ErrNotEditable", err)
	}
}

func TestCancelByIDResortearFuturo(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	audit := &fakeAudit{}
	s.WithAudit(audit)
	ctx := context.Background()

	// Cria um sorteado já encerrado para testar a âncora do minGap.
	old := newEvent(KindHappyHour, now.Add(-48*time.Hour), now.Add(-45*time.Hour))
	old, _ = st.Insert(ctx, old)
	future := newEvent(KindMaratona, now.Add(15*24*time.Hour), now.Add(16*24*time.Hour))
	future, _ = st.Insert(ctx, future)
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}

	if err := s.CancelByID(ctx, "tech", 0); !errors.Is(err, ErrHoliday) {
		t.Errorf("id 0 = %v, quero ErrHoliday", err)
	}
	if err := s.CancelByID(ctx, "tech", old.ID); !errors.Is(err, ErrNotEditable) {
		t.Errorf("encerrado = %v, quero ErrNotEditable", err)
	}
	if err := s.CancelByID(ctx, "tech", future.ID); err != nil {
		t.Fatalf("cancelar sorteado futuro: %v", err)
	}
	if len(audit.entries) != 1 || audit.entries[0].Action != auditActionCancel {
		t.Errorf("audit = %+v", audit.entries)
	}
	// Novo sorteado foi criado automaticamente respeitando minGap a partir de old.EndsAt.
	if len(st.events) != 3 {
		t.Fatalf("esperava re-sorteio automático (3 linhas), veio %d: %+v", len(st.events), st.events)
	}
	replacement := st.events[2]
	if replacement.CancelledAt != nil || replacement.StartsAt.Before(old.EndsAt.Add(minGap)) {
		t.Errorf("substituto inválido: %+v (old=%+v)", replacement, old)
	}
}

// Regressão: se o sorteado ativo A foi cancelado e existe um sorteado antigo P
// não cancelado, cancelar o futuro B precisa ancorar o minGap em A, não em P.
func TestCancelFuturoAncoraNoAtivoCancelado(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	ctx := context.Background()

	older, _ := st.Insert(ctx, newEvent(KindHappyHour, now.Add(-30*24*time.Hour), now.Add(-30*24*time.Hour+3*time.Hour)))
	cancelledAt := now.Add(-time.Minute)
	activeCancelled := newEvent(KindMaratona, now.Add(-2*time.Hour), now.Add(22*time.Hour))
	activeCancelled.CancelledAt = &cancelledAt
	activeCancelled, _ = st.Insert(ctx, activeCancelled)
	future, _ := st.Insert(ctx, newEvent(KindMaratona, now.Add(15*24*time.Hour), now.Add(16*24*time.Hour)))
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}

	if err := s.CancelByID(ctx, "tech", future.ID); err != nil {
		t.Fatalf("cancelar futuro: %v", err)
	}
	if len(st.events) != 4 {
		t.Fatalf("esperava 4 eventos após re-sorteio, veio %d", len(st.events))
	}
	replacement := st.events[3]
	if replacement.StartsAt.Before(activeCancelled.EndsAt.Add(minGap)) {
		t.Errorf("âncora errada (older=%v): substituto=%+v deveria esperar %v", older.EndsAt, replacement, activeCancelled.EndsAt.Add(minGap))
	}
}

func TestRefreshEvitaManualAgendado(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	st, pub := &fakeStore{}, &fakePub{}
	// Sorteia Maratona no dia 8/10 00h–24h (como começa antes de now, vai para dia 9/10).
	s := NewService(st, pub, &fixedRNG{vals: []int{kindIndex(KindMaratona), 0}})
	s.now = func() time.Time { return now }
	ctx := context.Background()

	manual := newEvent(KindHappyHour, time.Date(2026, 10, 9, 19, 0, 0, 0, loc), time.Date(2026, 10, 9, 22, 0, 0, 0, loc))
	manual.Manual = true
	if _, err := st.Insert(ctx, manual); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	if len(st.events) != 2 {
		t.Fatalf("events = %+v", st.events)
	}
	drawn := st.events[1]
	if overlaps(drawn, manual) {
		t.Errorf("sorteado %+v sobrepôs manual %+v", drawn, manual)
	}
}

func TestAdminOverview(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, st, _ := newTestService(&now)
	ctx := context.Background()

	old := newEvent(KindSurpresa, now.Add(-24*time.Hour), now.Add(-23*time.Hour))
	if _, err := st.Insert(ctx, old); err != nil {
		t.Fatal(err)
	}
	if err := s.Refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ov, err := s.AdminOverview(ctx)
	if err != nil {
		t.Fatalf("overview: %v", err)
	}
	if ov.Active != nil {
		t.Errorf("active = %+v, quero nil", ov.Active)
	}
	if len(ov.Upcoming) != 1 || ov.Upcoming[0].Status != "scheduled" || ov.Upcoming[0].Manual {
		t.Errorf("upcoming = %+v", ov.Upcoming)
	}
	if ov.NextHoliday == nil || ov.NextHoliday.Holiday != "Nossa Senhora Aparecida" {
		t.Errorf("next_holiday = %+v", ov.NextHoliday)
	}
	if len(ov.History) != 1 || ov.History[0].Status != "ended" {
		t.Errorf("history = %+v", ov.History)
	}
}

func TestAuditErrorNaoFalhaOperacao(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 10, 8, 10, 0, 0, 0, loc)
	s, _, _ := newTestService(&now)
	s.WithAudit(&fakeAudit{err: errors.New("audit down")})
	if _, err := s.Schedule(context.Background(), "tech", ScheduleInput{Kind: KindSurpresa, Duration: time.Hour}); err != nil {
		t.Fatalf("falha de auditoria não deve derrubar operação: %v", err)
	}
}
