package apoio

import (
	"context"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func openTestDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	return db
}

// newUser cria uma conta; kind: "real", "bot", "guest" ou "sememail".
func newUser(t *testing.T, db *pgxpool.Pool, kind string) string {
	t.Helper()
	id := uuid.NewString()
	name := "a" + strings.ReplaceAll(id, "-", "")[:12]
	_, err := db.Exec(context.Background(), `
		INSERT INTO users (id, username, display_name, email, password_hash, is_bot, is_guest, email_verified_at)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3, $4, CASE WHEN $5 THEN NOW() END)`,
		id, name, kind == "bot", kind == "guest", kind != "sememail")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func TestRepositoryDB(t *testing.T) {
	db := openTestDB(t)
	repo := NewRepository(db)
	c := context.Background()
	camp := "teste-" + uuid.NewString()
	t.Cleanup(func() {
		_, _ = db.Exec(c, `DELETE FROM apoio_doacoes WHERE campanha = $1`, camp)
		_, _ = db.Exec(c, `DELETE FROM apoio_campanhas WHERE campanha = $1`, camp)
	})
	ana, bia, bot, guest, sem := newUser(t, db, "real"), newUser(t, db, "real"), newUser(t, db, "bot"), newUser(t, db, "guest"), newUser(t, db, "sememail")

	for id, want := range map[string]string{ana: "", bot: BlockedBot, guest: BlockedGuest, sem: ""} {
		if blocked, err := repo.Eligibility(c, id); err != nil || blocked != want {
			t.Errorf("Eligibility(%s) = %q, %v; want %q", id, blocked, err, want)
		}
	}

	base := time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)
	ins := func(user string, cents int) string {
		id := uuid.NewString()
		d := Donation{ID: id, Campaign: camp, UserID: user, AmountCents: cents, Status: StatusPending, PaymentID: "ORD-" + id, ExpiresAt: base.Add(ChargeTTL), CreatedAt: base}
		if err := repo.InsertDonation(c, d); err != nil {
			t.Fatal(err)
		}
		return id
	}
	pay := func(id string, at time.Time) {
		if ok, err := repo.UpdateStatus(c, id, StatusApproved, &at); err != nil || !ok {
			t.Fatalf("UpdateStatus(%s) = %v, %v", id, ok, err)
		}
	}

	a1, a2, b1, g1 := ins(ana, 1000), ins(ana, 1500), ins(bia, 2500), ins(guest, 99900)
	if n, _ := repo.CountPending(c, camp, ana, base); n != 2 {
		t.Fatalf("pendentes = %d", n)
	}
	if n, _ := repo.CountPending(c, camp, ana, base.Add(ChargeTTL)); n != 0 {
		t.Fatalf("pendentes depois de expirar = %d", n)
	}
	pay(a1, base.Add(time.Minute))
	pay(b1, base.Add(2*time.Minute))
	pay(a2, base.Add(3*time.Minute))
	pay(g1, base.Add(time.Minute))
	if ok, _ := repo.UpdateStatus(c, a1, StatusApproved, &base); ok {
		t.Fatal("UpdateStatus repetido mudou de novo")
	}
	if ok, _ := repo.UpdateStatus(c, a1, StatusExpired, nil); ok {
		t.Fatal("aprovado voltou para vencido")
	}

	totals, err := repo.Totals(c, camp, nil)
	if err != nil {
		t.Fatal(err)
	}
	ranked := Rank(totals)
	if len(ranked) != 2 || ranked[0].UserID != bia || ranked[1].UserID != ana || ranked[1].TotalCents != 2500 {
		t.Fatalf("ranking = %+v (convidado não pode contar; empate de 25,00 vai para quem chegou antes)", ranked)
	}
	if !ranked[1].ReachedAt.Equal(base.Add(3 * time.Minute)) {
		t.Fatalf("ReachedAt = %v", ranked[1].ReachedAt)
	}
	until := base.Add(2 * time.Minute)
	if totals, _ := repo.Totals(c, camp, &until); len(totals) != 2 || Rank(totals)[0].UserID != bia || Rank(totals)[1].TotalCents != 1000 {
		t.Fatalf("até %v: %+v", until, totals)
	}

	d, err := repo.Donation(c, a1)
	if err != nil || d.Status != StatusApproved || d.PaidAt == nil || !d.PaidAt.Equal(base.Add(time.Minute)) || d.UserID != ana {
		t.Fatalf("Donation = %+v, %v", d, err)
	}
	if _, err := repo.Donation(c, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	if _, err := repo.Donation(c, "nao-e-uuid"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("id inválido: %v", err)
	}

	// Quem não confirmou o e-mail apoia e entra no ranking como qualquer um.
	pay(ins(sem, 5000), base.Add(4*time.Minute))
	if totals, _ := repo.Totals(c, camp, nil); len(totals) != 3 || Rank(totals)[0].UserID != sem {
		t.Fatalf("sem e-mail confirmado: %+v", totals)
	}
	if list, err := repo.Supporters(c, camp, nil); err != nil || len(list) != 3 {
		t.Fatalf("Supporters = %+v, %v; quer 3", list, err)
	}

	profiles, err := repo.Profiles(c, []string{ana})
	if err != nil || profiles[ana].Username == "" {
		t.Fatalf("Profiles = %+v, %v", profiles, err)
	}

	if at, _ := repo.ClosedAt(c, camp); at != nil {
		t.Fatal("já fechada")
	}
	if ok, _ := repo.MarkClosed(c, camp, base); !ok {
		t.Fatal("MarkClosed não marcou")
	}
	if ok, _ := repo.MarkClosed(c, camp, base); ok {
		t.Fatal("MarkClosed marcou duas vezes")
	}
	if at, _ := repo.ClosedAt(c, camp); at == nil {
		t.Fatal("ClosedAt nil depois de fechar")
	}

	if _, err := db.Exec(c, `INSERT INTO badge_coracao (campanha, posicao, user_id) VALUES ($1, 2, $2)`, camp, bia); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = db.Exec(c, `DELETE FROM badge_coracao WHERE campanha = $1`, camp) })
	winners, err := repo.Winners(c, camp)
	if err != nil || len(winners) != 1 || winners[0].UserID != bia || winners[0].Position != 2 {
		t.Fatalf("Winners = %+v, %v", winners, err)
	}

	// Conta excluída: a doação fica sem dono e sai dos totais.
	if _, err := db.Exec(c, `DELETE FROM users WHERE id = $1`, bia); err != nil {
		t.Fatal(err)
	}
	if totals, _ := repo.Totals(c, camp, nil); len(totals) != 2 || Rank(totals)[0].UserID != sem || Rank(totals)[1].UserID != ana {
		t.Fatalf("depois de excluir bia: %+v", totals)
	}
	if d, _ := repo.Donation(c, b1); d.UserID != "" {
		t.Fatalf("doação de conta excluída com dono %q", d.UserID)
	}
	pend, err := repo.PendingSince(c, camp, base)
	if err != nil || len(pend) != 0 {
		t.Fatalf("PendingSince = %+v, %v", pend, err)
	}
}

func TestRepositoryDisputaEBuscaPeloPix(t *testing.T) {
	db := openTestDB(t)
	repo := NewRepository(db)
	c := context.Background()
	camp := "teste-" + uuid.NewString()
	t.Cleanup(func() { _, _ = db.Exec(c, `DELETE FROM apoio_doacoes WHERE campanha = $1`, camp) })
	ana := newUser(t, db, "real")
	id := uuid.NewString()
	base := time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)
	if err := repo.InsertDonation(c, Donation{ID: id, Campaign: camp, UserID: ana, AmountCents: 500, Status: StatusPending, PaymentID: "pix_char_" + id, ExpiresAt: base.Add(ChargeTTL), CreatedAt: base}); err != nil {
		t.Fatal(err)
	}
	d, err := repo.DonationByPayment(c, "pix_char_"+id)
	if err != nil || d.ID != id {
		t.Fatalf("DonationByPayment = %+v, %v", d, err)
	}
	if _, err := repo.DonationByPayment(c, "pix_char_nao_existe"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	for _, step := range []struct {
		to string
		ok bool
	}{{StatusApproved, true}, {StatusDisputed, true}, {StatusApproved, true}, {StatusDisputed, true}, {StatusRefunded, true}, {StatusApproved, false}} {
		if ok, err := repo.UpdateStatus(c, id, step.to, &base); err != nil || ok != step.ok {
			t.Fatalf("UpdateStatus(%s) = %v, %v; want %v", step.to, ok, err, step.ok)
		}
	}
}
