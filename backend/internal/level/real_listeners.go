package level

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/call"
)

// XP de voz só com outra conta real ouvindo (anti-farm, 20/12/2026): um
// visitante pelo link de visita ou uma conta sem e-mail confirmado bastava
// para deixar uma call parada rendendo XP (e com ele o badge Voz e o nível).

// ListenerSource são as fotos das calls (call.AFK): quem está ouvindo em cada uma.
type ListenerSource interface {
	CallSnapshots() []call.CallSnapshot
}

// RealAccounts diz quais destes usuários são contas reais
// (badge.RealAccountCache, usado pelo tick do XP e pelo chat).
type RealAccounts interface {
	Lookup(ctx context.Context, ids []string, now time.Time) map[string]bool
}

type realListeners struct {
	calls ListenerSource
	real  RealAccounts
}

// WithRealListeners liga o filtro. Sem ele, vale qualquer outro ouvinte.
func (s *Service) WithRealListeners(calls ListenerSource, real RealAccounts) *Service {
	s.listeners = &realListeners{calls: calls, real: real}
	return s
}

// resolveVoiceTick filtra quem tem outra conta real ouvindo na call e, com a
// mesma foto das calls, calcula o estado de ganho/pausa de XP de cada pessoa.
func (s *Service) resolveVoiceTick(ctx context.Context, raw []call.VoiceActivity, now time.Time) ([]call.VoiceActivity, map[string]XPStatusEvent) {
	if s.listeners == nil {
		return raw, nil
	}
	snaps := s.listeners.calls.CallSnapshots()
	byCall := make(map[string][]string, len(snaps))
	var ids []string
	for _, snap := range snaps {
		byCall[snap.CallID] = snap.Listeners
		ids = append(ids, snap.Listeners...)
	}
	var real map[string]bool
	if len(ids) > 0 {
		real = s.listeners.real.Lookup(ctx, ids, now)
	}
	active := heardByReal(raw, byCall, real)
	return active, xpStatuses(snaps, active, real)
}

// heardByReal: quem de active tem, na própria call, outra conta real ouvindo.
func heardByReal(active []call.VoiceActivity, listeners map[string][]string, real map[string]bool) []call.VoiceActivity {
	var out []call.VoiceActivity
	for _, a := range active {
		if hasRealListener(listeners[a.CallID], a.UserID, real) {
			out = append(out, a)
		}
	}
	return out
}

func hasRealListener(listeners []string, userID string, real map[string]bool) bool {
	for _, id := range listeners {
		if id != userID && real[id] {
			return true
		}
	}
	return false
}
