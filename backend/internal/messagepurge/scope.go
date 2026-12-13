package messagepurge

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

var ErrInvalidScope = errors.New("alcance inválido")

var sinceWindows = map[Since]time.Duration{
	Since1h:  time.Hour,
	Since24h: 24 * time.Hour,
	Since7d:  7 * 24 * time.Hour,
	Since30d: 30 * 24 * time.Hour,
	SinceAll: 0,
}

// needsTarget: "Uma DM" e "Um servidor" pedem o alvo; "Tudo" e "Todas as DMs", não.
func (w Where) needsTarget() (needs bool, known bool) {
	switch w {
	case WhereDM, WhereServer:
		return true, true
	case WhereAll, WhereDMs:
		return false, true
	}
	return false, false
}

// Validate confere onde, de quando e o alvo.
func (s Scope) Validate() error {
	needs, known := s.Where.needsTarget()
	if _, ok := sinceWindows[s.Since]; !ok || !known {
		return ErrInvalidScope
	}
	if !needs {
		if s.TargetID != "" {
			return ErrInvalidScope
		}
		return nil
	}
	if _, err := uuid.Parse(s.TargetID); err != nil {
		return ErrInvalidScope
	}
	return nil
}

// Cutoff é a data mais antiga que entra; nil = desde sempre.
func (s Scope) Cutoff(now time.Time) *time.Time {
	d := sinceWindows[s.Since]
	if d == 0 {
		return nil
	}
	t := now.Add(-d)
	return &t
}
