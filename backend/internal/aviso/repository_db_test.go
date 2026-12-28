package aviso

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// No ar só o que não venceu nem foi encerrado e pertence ao destinatário;
// o histórico guarda todos e apagar a conta do autor não apaga o aviso.
func TestRepositoryDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	repo := NewRepository(db)
	author := uuid.NewString()
	targetUser := uuid.NewString()
	otherUser := uuid.NewString()
	serverID := uuid.NewString()
	for _, u := range []struct{ id, name string }{{author, "aviso-" + author[:8]}, {targetUser, "alvo-" + targetUser[:8]}, {otherUser, "outro-" + otherUser[:8]}} {
		if _, err := db.Exec(ctx, `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2, $2, $3, 'x')`,
			u.id, u.name, u.id+"@teste.local"); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := db.Exec(ctx, `INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Clube Aviso', $2)`, serverID, targetUser); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, targetUser); err != nil {
		t.Fatal(err)
	}
	// Um futuro distante, para não esbarrar em linhas de outros testes.
	base := time.Date(2200, 1, 3, 0, 0, 0, 0, time.UTC)
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM avisos WHERE criado_em >= $1`, base)
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2, $3)`, author, targetUser, otherUser)
	})

	image := uuid.NewString()
	first := Input{Title: "um", Text: "t", ButtonLabel: "Ver", ButtonTarget: "app:ranking", Days: 1}.announcement(base)
	second := Input{Title: "dois", Text: "t", Days: 5}.announcement(base.Add(time.Hour))
	personal := Input{Title: "pessoal", Text: "t", Days: 5, TargetType: TargetUser, TargetID: targetUser}.announcement(base.Add(2 * time.Hour))
	srvAviso := Input{Title: "servidor", Text: "t", Days: 5, TargetType: TargetServer, TargetID: serverID}.announcement(base.Add(3 * time.Hour))
	for _, item := range []struct {
		a   Announcement
		img string
	}{{first, image}, {second, ""}, {personal, ""}, {srvAviso, ""}} {
		if err := repo.Insert(ctx, item.a, item.img, author); err != nil {
			t.Fatal(err)
		}
	}

	if label, err := repo.TargetLabel(ctx, TargetUser, targetUser); err != nil || label != "@alvo-"+targetUser[:8] {
		t.Fatalf("label user = %q, %v", label, err)
	}
	if label, err := repo.TargetLabel(ctx, TargetServer, serverID); err != nil || label != "Clube Aviso" {
		t.Fatalf("label server = %q, %v", label, err)
	}
	if _, err := repo.TargetLabel(ctx, TargetUser, uuid.NewString()); !errors.Is(err, ErrTargetNotFound) {
		t.Fatalf("label inexistente = %v", err)
	}

	listTarget, err := repo.ActiveForUser(ctx, targetUser, base.Add(4*time.Hour))
	if err != nil || len(listTarget) != 4 || listTarget[0].ID != first.ID || listTarget[0].ImageURL != imagePath+image || listTarget[3].TargetLabel != "Clube Aviso" {
		t.Fatalf("no ar alvo = %+v, %v", listTarget, err)
	}
	listOther, err := repo.ActiveForUser(ctx, otherUser, base.Add(4*time.Hour))
	if err != nil || len(listOther) != 2 {
		t.Fatalf("no ar outro = %+v, %v", listOther, err)
	}

	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, author); err != nil {
		t.Fatal(err)
	}
	ended, err := repo.End(ctx, second.ID, base.AddDate(0, 0, 2))
	if err != nil || ended.TargetType != TargetAll {
		t.Fatalf("end = %+v, %v", ended, err)
	}
	for _, id := range []string{second.ID, first.ID, uuid.NewString()} {
		if _, err := repo.End(ctx, id, base.AddDate(0, 0, 2)); !errors.Is(err, ErrNotFound) {
			t.Errorf("encerrar de novo, vencido ou inexistente = %v", err)
		}
	}
	recent, err := repo.Recent(ctx, 4)
	if err != nil || len(recent) != 4 || recent[0].TargetType != TargetServer || recent[1].TargetType != TargetUser {
		t.Errorf("histórico = %+v, %v", recent, err)
	}
}
