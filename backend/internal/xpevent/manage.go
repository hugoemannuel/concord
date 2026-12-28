package xpevent

import (
	"context"
	"errors"
	"fmt"
	"time"
)

const historyLimit = 30

var (
	ErrConflict    = errors.New("conflito com feriado ou outro evento")
	ErrNotFound    = errors.New("evento não encontrado")
	ErrNotEditable = errors.New("evento não pode ser alterado")
)

// validateNoConflict barra janela que toque feriado nacional ou sobreponha
// outro evento não cancelado (ignorando ignoreID na edição).
func validateNoConflict(ev Event, pending []Event, ignoreID int64, loc *time.Location) error {
	if touchesHoliday(ev, loc) || overlapsAny(ev, pending, ignoreID) {
		return ErrConflict
	}
	return nil
}

// Schedule dispara um evento manual agora (StartsAt nil) ou agenda no futuro.
func (s *Service) Schedule(ctx context.Context, actorID string, in ScheduleInput) (AdminEvent, error) {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()

	now := s.now()
	ev, immediate, err := buildScheduledEvent(in, now)
	if err != nil {
		return AdminEvent{}, err
	}
	pending, err := s.store.Pending(ctx, now)
	if err != nil {
		return AdminEvent{}, fmt.Errorf("agendados: %w", err)
	}
	if err := validateNoConflict(ev, pending, 0, s.loc); err != nil {
		return AdminEvent{}, err
	}
	saved, err := s.store.Insert(ctx, ev)
	if err != nil {
		return AdminEvent{}, fmt.Errorf("gravar disparo: %w", err)
	}
	s.auditScheduled(ctx, actorID, saved, immediate)
	s.refreshAndAnnounceLocked(ctx)
	return toAdminEvent(saved, now), nil
}

func buildScheduledEvent(in ScheduleInput, now time.Time) (Event, bool, error) {
	start, immediate, err := resolveScheduleStart(in, now)
	if err != nil {
		return Event{}, false, err
	}
	title, okTitle := cleanTitle(in.Title)
	percent, okPercent := resolvePercent(in.Percent, in.Kind, true)
	if !okTitle || !okPercent {
		return Event{}, false, ErrInvalid
	}
	return Event{
		Kind:     in.Kind,
		Title:    title,
		Percent:  percent,
		StartsAt: start,
		EndsAt:   start.Add(in.Duration),
		Manual:   true,
	}, immediate, nil
}

func resolveScheduleStart(in ScheduleInput, now time.Time) (time.Time, bool, error) {
	if !in.Kind.valid() || in.Duration <= 0 || in.Duration > maxManual {
		return time.Time{}, false, ErrInvalid
	}
	if in.StartsAt == nil {
		return now, true, nil
	}
	if in.StartsAt.Before(now) {
		return time.Time{}, false, ErrInvalid
	}
	return *in.StartsAt, false, nil
}

// Reschedule altera tipo, título, multiplicador, início e duração de um evento
// futuro (manual ou sorteado), sem exigir o minGap de 10 dias em relação ao anterior.
func (s *Service) Reschedule(ctx context.Context, actorID string, id int64, in RescheduleInput) (AdminEvent, error) {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()

	now := s.now()
	cur, err := s.loadEditableFuture(ctx, id, now)
	if err != nil {
		return AdminEvent{}, err
	}
	next, err := applyReschedule(*cur, in, now)
	if err != nil {
		return AdminEvent{}, err
	}
	pending, err := s.store.Pending(ctx, now)
	if err != nil {
		return AdminEvent{}, fmt.Errorf("agendados: %w", err)
	}
	if err := validateNoConflict(next, pending, id, s.loc); err != nil {
		return AdminEvent{}, err
	}
	updated, err := s.store.Update(ctx, next)
	if err != nil {
		return AdminEvent{}, fmt.Errorf("atualizar evento: %w", err)
	}
	s.auditUpdated(ctx, actorID, *cur, updated)
	s.refreshAndAnnounceLocked(ctx)
	return toAdminEvent(updated, now), nil
}

func applyReschedule(cur Event, in RescheduleInput, now time.Time) (Event, error) {
	if !validReschedule(in, cur.Manual, now) {
		return Event{}, ErrInvalid
	}
	title, okTitle := cleanTitle(in.Title)
	percent, okPercent := resolvePercent(in.Percent, in.Kind, cur.Manual)
	if !okTitle || !okPercent || (!cur.Manual && title != "") {
		return Event{}, ErrInvalid
	}
	cur.Kind = in.Kind
	cur.Title = title
	cur.Percent = percent
	cur.StartsAt = in.StartsAt
	cur.EndsAt = in.StartsAt.Add(in.Duration)
	return cur, nil
}

func validReschedule(in RescheduleInput, manual bool, now time.Time) bool {
	return in.Kind.valid() && in.StartsAt.After(now) && in.Duration > 0 && in.Duration <= maxDuration(in.Kind, manual)
}

func (s *Service) loadEditableFuture(ctx context.Context, id int64, now time.Time) (*Event, error) {
	cur, err := s.loadActiveOrFuture(ctx, id, now)
	if err != nil {
		return nil, err
	}
	if !cur.StartsAt.After(now) {
		return nil, ErrNotEditable
	}
	return cur, nil
}

func (s *Service) loadActiveOrFuture(ctx context.Context, id int64, now time.Time) (*Event, error) {
	if id == 0 {
		return nil, ErrHoliday
	}
	if id < 0 {
		return nil, ErrInvalid
	}
	cur, err := s.store.FindByID(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("buscar evento: %w", err)
	}
	if cur == nil || cur.CancelledAt != nil {
		return nil, ErrNotFound
	}
	if !cur.EndsAt.After(now) {
		return nil, ErrNotEditable
	}
	return cur, nil
}

// CancelByID cancela um evento ativo ou futuro. Se era um sorteado futuro,
// o refresh seguinte já sorteia outro no lugar.
func (s *Service) CancelByID(ctx context.Context, actorID string, id int64) error {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()
	return s.cancelByIDLocked(ctx, actorID, id)
}

func (s *Service) cancelByIDLocked(ctx context.Context, actorID string, id int64) error {
	now := s.now()
	cur, err := s.loadActiveOrFuture(ctx, id, now)
	if err != nil {
		return err
	}
	if err := s.store.Cancel(ctx, id); err != nil {
		return fmt.Errorf("cancelar: %w", err)
	}
	s.auditCancelled(ctx, actorID, *cur, cur.activeAt(now))
	s.refreshAndAnnounceLocked(ctx)
	return nil
}

// AdminOverview devolve o estado completo para a aba Eventos de XP do /admin.
func (s *Service) AdminOverview(ctx context.Context) (AdminOverview, error) {
	now := s.now()
	history, err := s.store.History(ctx, now, historyLimit)
	if err != nil {
		return AdminOverview{}, fmt.Errorf("histórico: %w", err)
	}
	out := AdminOverview{
		Upcoming: s.upcomingAdmin(now),
		History:  toAdminEvents(history, now),
	}
	if cur, ok := s.current(now); ok {
		ev := toAdminEvent(cur, now)
		out.Active = &ev
	}
	if h, ok := nextHoliday(now, s.loc); ok {
		ev := toAdminEvent(h, now)
		out.NextHoliday = &ev
	}
	return out, nil
}

func (s *Service) upcomingAdmin(now time.Time) []AdminEvent {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]AdminEvent, 0, len(s.pending))
	for _, e := range s.pending {
		if e.StartsAt.After(now) {
			out = append(out, toAdminEvent(e, now))
		}
	}
	return out
}

func toAdminEvents(list []Event, now time.Time) []AdminEvent {
	out := make([]AdminEvent, 0, len(list))
	for _, e := range list {
		out = append(out, toAdminEvent(e, now))
	}
	return out
}
