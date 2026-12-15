package apoio

import (
	"context"
	"testing"
	"time"

	"github.com/google/uuid"
)

// Supporters: soma, quantidade e datas das doações aprovadas de cada conta
// real, com a marca de quem desligou "aparecer nos ranks".
func TestSupportersDB(t *testing.T) {
	db := openTestDB(t)
	repo := NewRepository(db)
	c := context.Background()
	camp := "teste-" + uuid.NewString()
	t.Cleanup(func() { _, _ = db.Exec(c, `DELETE FROM apoio_doacoes WHERE campanha = $1`, camp) })
	ana, bia, guest := newUser(t, db, "real"), newUser(t, db, "real"), newUser(t, db, "guest")
	if _, err := db.Exec(c, `UPDATE users SET show_in_rankings = false WHERE id = $1`, bia); err != nil {
		t.Fatal(err)
	}
	base := time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)
	pay := func(user string, cents int, at time.Time, status string) {
		id := uuid.NewString()
		d := Donation{ID: id, Campaign: camp, UserID: user, AmountCents: cents, Status: StatusPending, PaymentID: "ORD-" + id, ExpiresAt: base.Add(ChargeTTL), CreatedAt: base}
		if err := repo.InsertDonation(c, d); err != nil {
			t.Fatal(err)
		}
		if _, err := repo.UpdateStatus(c, id, status, &at); err != nil {
			t.Fatal(err)
		}
	}
	pay(ana, 1000, base.Add(time.Minute), StatusApproved)
	pay(ana, 1500, base.Add(3*time.Minute), StatusApproved)
	pay(ana, 9900, base.Add(4*time.Minute), StatusExpired)
	pay(bia, 700, base.Add(2*time.Minute), StatusApproved)
	pay(guest, 500, base, StatusApproved)

	got, err := repo.Supporters(c, camp, nil)
	if err != nil {
		t.Fatal(err)
	}
	by := map[string]Supporter{}
	for _, s := range got {
		by[s.UserID] = s
	}
	if len(got) != 2 {
		t.Fatalf("apoiadores = %+v, quer ana e bia (o visitante não conta)", got)
	}
	a := by[ana]
	if a.TotalCents != 2500 || a.Donations != 2 || !a.FirstAt.Equal(base.Add(time.Minute)) || !a.LastAt.Equal(base.Add(3*time.Minute)) || a.Hidden || a.Username == "" {
		t.Fatalf("ana = %+v", a)
	}
	if b := by[bia]; !b.Hidden || b.TotalCents != 700 {
		t.Fatalf("bia = %+v, quer marcada como oculta", b)
	}
	until := base.Add(2 * time.Minute)
	if got, _ := repo.Supporters(c, camp, &until); len(got) != 2 {
		t.Fatalf("até %v: %+v", until, got)
	}
}
