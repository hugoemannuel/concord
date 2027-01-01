package apmobs

import (
	"slices"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/platform/apptrace"
)

// Cada app manda as telas na ordem em que as desenhou. Dois lotes com as mesmas
// telas em ordem trocada não podem travar um ao outro (em produção, 51 lotes se
// perderam em três dias com "deadlock detected").
func TestLotesDeRenderEmOrdemTrocadaNaoTravam(t *testing.T) {
	repo := NewRepository(newTestDB(t, firstMigration, fullMigration))
	var rows []RenderWindow
	for _, screen := range []string{"AppShell", "CallOverlay", "Chat", "Friends", "Profile", "ServerSidebar", "Settings"} {
		for _, phase := range []string{"mount", "update"} {
			rows = append(rows, RenderWindow{WindowAt: testNow, Screen: screen, Phase: phase, Target: "web", AppVersion: "0.8.0",
				Renders: 1, Buckets: make([]int64, len(apptrace.RenderBounds)+1)})
		}
	}
	reversed := slices.Clone(rows)
	slices.Reverse(reversed)
	const perOrder, rounds = 4, 15
	var wg sync.WaitGroup
	for range perOrder {
		for _, order := range [][]RenderWindow{rows, reversed} {
			wg.Go(func() {
				for range rounds {
					if err := repo.UpsertRenderWindows(bg, order); err != nil {
						t.Error(err)
						return
					}
				}
			})
		}
	}
	wg.Wait()
	if n := count(t, repo.db, "SELECT sum(renders) FROM apm_render_windows"); n != 2*perOrder*rounds*len(rows) {
		t.Errorf("desenhos gravados = %d, quer %d", n, 2*perOrder*rounds*len(rows))
	}
}
