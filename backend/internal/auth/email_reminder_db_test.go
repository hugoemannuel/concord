package auth

import (
	"context"
	"testing"
	"time"
)

func TestDBReminderFiltersAndClaimsOnce(t *testing.T) {
	db, repo := emailTokensDB(t)
	ctx := context.Background()
	now := time.Now().UTC().Truncate(time.Second)

	eligible := insertTokenOwner(t, db)
	tooNew := insertTokenOwner(t, db)
	tooOld := insertTokenOwner(t, db)
	verified := insertTokenOwner(t, db)
	guest := insertTokenOwner(t, db)
	bot := insertTokenOwner(t, db)
	inactive := insertTokenOwner(t, db)
	suspended := insertTokenOwner(t, db)

	exec := func(q string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, q, args...); err != nil {
			t.Fatal(err)
		}
	}
	threeDaysAgo := now.Add(-3 * 24 * time.Hour)
	exec(`UPDATE users SET created_at = $1 WHERE id = $2`, threeDaysAgo, eligible)
	exec(`UPDATE users SET created_at = $1 WHERE id = $2`, now.Add(-2*time.Hour), tooNew)
	exec(`UPDATE users SET created_at = $1 WHERE id = $2`, now.Add(-8*24*time.Hour), tooOld)
	exec(`UPDATE users SET created_at = $1, email_verified_at = $1 WHERE id = $2`, threeDaysAgo, verified)
	exec(`UPDATE users SET created_at = $1, is_guest = true WHERE id = $2`, threeDaysAgo, guest)
	exec(`UPDATE users SET created_at = $1, is_bot = true WHERE id = $2`, threeDaysAgo, bot)
	exec(`UPDATE users SET created_at = $1, active = false WHERE id = $2`, threeDaysAgo, inactive)
	exec(`UPDATE users SET created_at = $1, suspended_at = $1 WHERE id = $2`, threeDaysAgo, suspended)

	from := now.Add(-7 * 24 * time.Hour)
	to := now.Add(-24 * time.Hour)

	list, err := repo.ListUnverifiedForReminder(ctx, from, to, 50)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 1 || list[0].UserID != eligible {
		t.Fatalf("elegíveis = %+v, quer apenas %s", list, eligible)
	}

	claimed, err := repo.ClaimVerificationReminder(ctx, eligible, now)
	if err != nil || !claimed {
		t.Fatalf("primeiro claim: claimed=%v err=%v", claimed, err)
	}
	claimedAgain, err := repo.ClaimVerificationReminder(ctx, eligible, now)
	if err != nil || claimedAgain {
		t.Fatalf("segundo claim deveria ser ignorado: claimed=%v err=%v", claimedAgain, err)
	}

	listAfter, err := repo.ListUnverifiedForReminder(ctx, from, to, 50)
	if err != nil {
		t.Fatal(err)
	}
	if len(listAfter) != 0 {
		t.Fatalf("conta já marcada não deve aparecer de novo: %+v", listAfter)
	}

	if err := repo.ReleaseVerificationReminder(ctx, eligible); err != nil {
		t.Fatal(err)
	}
	listReleased, err := repo.ListUnverifiedForReminder(ctx, from, to, 50)
	if err != nil {
		t.Fatal(err)
	}
	if len(listReleased) != 1 || listReleased[0].UserID != eligible {
		t.Fatalf("após release deveria voltar a ser elegível: %+v", listReleased)
	}
}
