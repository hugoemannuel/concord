package agegate

import "time"

const adultAge = 18

// location: os 18 anos se completam à meia-noite de Brasília.
var location = loadLocation()

func loadLocation() *time.Location {
	if loc, err := time.LoadLocation("America/Sao_Paulo"); err == nil {
		return loc
	}
	return time.FixedZone("BRT", -3*60*60)
}

// adultAt: quando a pessoa faz 18 anos pela data cadastrada (zero = sem data).
// Quem nasceu em 29/02 faz em 1º/03 num ano que não é bissexto.
func (r Record) adultAt() time.Time {
	if r.BirthDay == nil || r.BirthMonth == nil || r.BirthYear == nil {
		return time.Time{}
	}
	return time.Date(*r.BirthYear+adultAge, time.Month(*r.BirthMonth), *r.BirthDay, 0, 0, 0, 0, location)
}

func (r Record) holdUntil() time.Time {
	if r.HoldUntil == nil {
		return time.Time{}
	}
	return *r.HoldUntil
}

// State: a situação da pessoa agora. A data cadastrada vale mais que a
// declaração, e a carência vale mais que a data nova.
func (r Record) State(now time.Time) State {
	hold := r.holdUntil()
	switch {
	case r.adultAt().After(now):
		return State{Status: StatusUnderage}
	case hold.After(now):
		return State{Status: StatusWaiting, AvailableAt: &hold}
	case r.ConfirmedAt == nil:
		return State{Status: StatusNone}
	}
	return State{Status: StatusConfirmed}
}

// AllowedFrom: a partir de quando a pessoa entra nos canais 18+ (ok = false:
// não confirmou). É o que o snapshot de permissões guarda: ele não tem prazo, e
// assim fazer 18 anos ou acabar a carência vale sem ninguém invalidar nada.
func (r Record) AllowedFrom() (from time.Time, ok bool) {
	if r.ConfirmedAt == nil {
		return time.Time{}, false
	}
	from = r.adultAt()
	if hold := r.holdUntil(); hold.After(from) {
		from = hold
	}
	return from, true
}
