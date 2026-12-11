package xpevent

import "time"

// maxHolidayLookahead: dias que a busca do próximo feriado anda (passa de um
// ano, então sempre acha).
const maxHolidayLookahead = 400

// next: o evento que começa primeiro depois de now, entre os sorteados
// agendados e o próximo feriado (manual começa na hora, nunca é futuro).
func (s *Service) next(now time.Time) (Event, bool) {
	best, found := nextHoliday(now, s.loc)
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, e := range s.pending {
		if e.Manual || !e.StartsAt.After(now) {
			continue
		}
		if !found || e.StartsAt.Before(best.StartsAt) {
			best, found = e, true
		}
	}
	return best, found
}

// nextHoliday: o Feriado Especial do primeiro feriado depois do dia de now.
func nextHoliday(now time.Time, loc *time.Location) (Event, bool) {
	day := startOfDay(now, loc)
	for i := 0; i < maxHolidayLookahead; i++ {
		day = day.AddDate(0, 0, 1)
		if e, ok := holidayEvent(day, loc); ok {
			return e, true
		}
	}
	return Event{}, false
}
