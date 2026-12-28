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
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, Duration: 7*24*time.Hour + time.Minute}); !errors.Is(err, ErrInvalid) {
		t.Errorf("duração > 7d = %v, quero ErrInvalid", err)
	}
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, Percent: 250, Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("multiplicador inválido = %v, quero ErrInvalid", err)
	}
	longTitle := "123456789012345678901234567890123456789012345678901234567890123456789012345678901"
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, Title: longTitle, Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("título > 80 chars = %v, quero ErrInvalid", err)
	}
	if _, err := s.Schedule(ctx, "tech", ScheduleInput{Kind: KindSurpresa, Title: "Ruim\nQuebra", Duration: time.Hour}); !errors.Is(err, ErrInvalid) {
		t.Errorf("título com controle = %v, quero ErrInvalid", err)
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

func TestScheduleERescheduleComTituloMultiplicadorEDias(t *testing.T) {
	loc := saoPaulo()
	now := time.Date(2026, 12, 28, 10, 0, 0, 0, loc)
	s, st, pub := newTestService(&now)
	audit := &fakeAudit{}
	s.WithAudit(audit)
	ctx := context.Background()

	// Evita colidir com o sorteado inicial jogando o sorteado para longe.
	far := time.Date(2027, 1, 15, 19, 0, 0, 0, loc)
	drawn, _ := st.Insert(ctx, newEvent(KindHappyHour, far, far.Add(3*time.Hour)))
	s.tick(ctx)

	// Disparo imediato de 2 dias com título customizado e 3x XP.
	ev, err := s.Schedule(ctx, "tech", ScheduleInput{
		Kind:     KindMaratona,
		Title:    "  Lançamento do Salinha Oficial  ",
		Percent:  300,
		Duration: 48 * time.Hour,
	})
	if err != nil {
		t.Fatalf("schedule 48h 3x: %v", err)
	}
	if ev.Title != "Lançamento do Salinha Oficial" || ev.Percent != 300 || !ev.EndsAt.Equal(now.Add(48*time.Hour)) {
		t.Errorf("ev = %+v", ev)
	}
	if got := s.Multiplier(now); got != 300 {
		t.Errorf("multiplier = %d, quero 300", got)
	}
	if active := s.Active().Active; active == nil || active.Title != "Lançamento do Salinha Oficial" || active.Percent != 300 {
		t.Errorf("active = %+v", active)
	}

	// Agendar manual futuro de 7 dias com 5x XP e depois alterar título/multiplicador (emite WS).
	futureStart := time.Date(2027, 1, 3, 12, 0, 0, 0, loc)
	fut, err := s.Schedule(ctx, "tech", ScheduleInput{
		Kind:     KindSurpresa,
		Title:    "Semana Especial",
		Percent:  500,
		StartsAt: &futureStart,
		Duration: 7 * 24 * time.Hour,
	})
	if err != nil {
		t.Fatalf("schedule 7d 5x: %v", err)
	}
	// Avança para depois do ativo de 48h e do Ano Novo (01/01) para que fut seja o Next.
	now = time.Date(2027, 1, 2, 12, 0, 0, 0, loc)
	s.tick(ctx)
	sentBefore := len(pub.sent)

	resch, err := s.Reschedule(ctx, "tech", fut.ID, RescheduleInput{
		Kind:     KindSurpresa,
		Title:    "Semana Turbo",
		Percent:  400,
		StartsAt: futureStart,
		Duration: 7 * 24 * time.Hour,
	})
	if err != nil {
		t.Fatalf("reschedule manual title/percent: %v", err)
	}
	if resch.Title != "Semana Turbo" || resch.Percent != 400 {
		t.Errorf("resch = %+v", resch)
	}
	if len(pub.sent) != sentBefore+1 || pub.sent[len(pub.sent)-1].Next == nil || pub.sent[len(pub.sent)-1].Next.Title != "Semana Turbo" {
		t.Errorf("esperava WS ao mudar título/percent: sent=%d -> %d (%+v)", sentBefore, len(pub.sent), pub.sent)
	}

	// Sorteado continua não aceitando título nem multiplicador fora de 2x nem > 24h (exceto weekend 48h).
	if _, err := s.Reschedule(ctx, "tech", drawn.ID, RescheduleInput{
		Kind: KindHappyHour, Title: "Custom", StartsAt: far, Duration: 2 * time.Hour,
	}); !errors.Is(err, ErrInvalid) {
		t.Errorf("sorteado com título = %v, quero ErrInvalid", err)
	}
	if _, err := s.Reschedule(ctx, "tech", drawn.ID, RescheduleInput{
		Kind: KindHappyHour, Percent: 300, StartsAt: far, Duration: 2 * time.Hour,
	}); !errors.Is(err, ErrInvalid) {
		t.Errorf("sorteado com 3x = %v, quero ErrInvalid", err)
	}
	if _, err := s.Reschedule(ctx, "tech", drawn.ID, RescheduleInput{
		Kind: KindMaratona, StartsAt: far, Duration: 48 * time.Hour,
	}); !errors.Is(err, ErrInvalid) {
		t.Errorf("sorteado maratona 48h = %v, quero ErrInvalid", err)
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
