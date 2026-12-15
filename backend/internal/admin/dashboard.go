package admin

import (
	"context"
	"sync"
	"time"
)

// DashboardTTL: quanto a visão geral fica em cache (o time abre e recarrega;
// a VPS não precisa contar tudo a cada clique).
const DashboardTTL = 30 * time.Second

type countsReader interface {
	Counts(ctx context.Context, now time.Time) (Overview, error)
}

// LiveCounts: o que só existe em memória (presença no hub, chamadas no call).
type LiveCounts interface {
	OnlineCount() int
	IsOnline(userID string) bool
	CallCounts() CallCounts
}

// Dashboard monta a visão geral: as contagens do banco (em cache) e os
// números ao vivo.
type Dashboard struct {
	counts  countsReader
	live    LiveCounts
	version string
	now     func() time.Time

	mu     sync.Mutex
	cached Overview
	at     time.Time
}

func NewDashboard(counts countsReader, live LiveCounts, version string) *Dashboard {
	return &Dashboard{counts: counts, live: live, version: version, now: time.Now}
}

// Get: a visão geral. Erro do banco não fica em cache.
func (d *Dashboard) Get(ctx context.Context) (Overview, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	now := d.now()
	if !d.at.IsZero() && now.Sub(d.at) < DashboardTTL {
		return d.cached, nil
	}
	o, err := d.counts.Counts(ctx, now)
	if err != nil {
		return Overview{}, err
	}
	o.OnlineNow = d.live.OnlineCount()
	o.InCall = d.live.CallCounts()
	o.BackendVersion = d.version
	o.GeneratedAt = now
	d.cached, d.at = o, now
	return o, nil
}

// CountCalls: chamadas ativas e pessoas distintas nelas (participantes de
// cada chamada).
func CountCalls(participants [][]string) CallCounts {
	people := map[string]bool{}
	for _, ids := range participants {
		for _, id := range ids {
			people[id] = true
		}
	}
	return CallCounts{Calls: len(participants), People: len(people)}
}
