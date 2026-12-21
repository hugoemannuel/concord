package permission_test

import (
	"testing"
	"time"

	"gin-quickstart/backend/internal/channel"
)

// Quem confirmou, no banco de verdade: cada pessoa com a data dela (a leitura
// reaproveita as variáveis da linha), e servidor sem canal 18+ não lê ninguém.
func TestDBSnapshotLeQuemConfirmouAIdade(t *testing.T) {
	e := newEnv(t)
	owner, noDate, minor, undone := newUser(t, e.db, e.ctx), newUser(t, e.db, e.ctx), newUser(t, e.db, e.ctx), newUser(t, e.db, e.ctx)
	srv := e.newServer(t, owner)
	for _, id := range []string{noDate, minor, undone} {
		e.join(t, srv.ID, id)
	}
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := e.db.Exec(e.ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	exec(`UPDATE users SET birthday_day = 1, birthday_month = 1, birthday_year = $2 WHERE id = $1`, minor, time.Now().Year()-15)
	exec(`INSERT INTO user_age_gate (user_id, confirmed_at) VALUES ($1, NOW()), ($2, NOW()), ($3, NULL)`, noDate, minor, undone)

	ch := &channel.Channel{ServerID: srv.ID, Name: "noite", Type: channel.TypeText, CreatedBy: owner}
	if err := e.channelSvc.Create(e.ctx, ch); err != nil {
		t.Fatal(err)
	}
	if snap, err := e.permissions.Snapshot(e.ctx, srv.ID); err != nil || len(snap.Adults) != 0 || !snap.CanView(ch.ID, undone) {
		t.Fatalf("sem canal 18+: %v %v", snap, err)
	}

	yes := true
	if _, err := e.channelSvc.Update(e.ctx, ch.ID, channel.UpdateInput{Name: "noite", AgeRestricted: &yes}); err != nil {
		t.Fatal(err)
	}
	snap, err := e.permissions.Snapshot(e.ctx, srv.ID)
	if err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]bool{noDate: true, minor: false, undone: false, owner: false} {
		if got := snap.CanView(ch.ID, id); got != want {
			t.Errorf("lê o canal 18+ = %v, quero %v (adultos: %v)", got, want, snap.Adults)
		}
	}
}
