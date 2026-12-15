package comunicado

import (
	"context"
	"os"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func historyDB(t *testing.T) (*pgxpool.Pool, context.Context) {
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
	ctx := context.Background()
	// O histórico é global: cada teste começa vazio.
	if _, err := db.Exec(ctx, `DELETE FROM comunicado_envios`); err != nil {
		t.Fatal(err)
	}
	return db, ctx
}

func historyUser(t *testing.T, db *pgxpool.Pool, name string, active, bot bool) string {
	t.Helper()
	id := uuid.NewString()
	username := name + id[:6]
	_, err := db.Exec(context.Background(), `INSERT INTO users (id, username, display_name, email, password_hash, active, is_bot)
		VALUES ($1, $2, $3, $4, 'x', $5, $6)`, id, username, "Nome "+name, id+"@teste.local", active, bot)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// Abrir, fechar e listar: o autor vem com o nome; a VPS, sem autor; o teste
// não aparece na lista.
func TestHistoricoDB(t *testing.T) {
	db, ctx := historyDB(t)
	r := NewRepository(db)
	ana := historyUser(t, db, "ana", true, false)
	falhou := uuid.NewString()

	vps, err := r.Open(ctx, Entry{ViaVPS: true, Text: "Pela VPS", All: true, Recipients: 3}, t0)
	if err != nil {
		t.Fatal(err)
	}
	if err := r.Close(ctx, vps, Result{Sent: 2, Failed: []string{falhou}}, t0.Add(time.Second)); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Open(ctx, Entry{AuthorID: ana, Test: true, Text: "Teste", Recipients: 1}, t0.Add(time.Minute)); err != nil {
		t.Fatal(err)
	}
	painel, err := r.Open(ctx, Entry{AuthorID: ana, Text: "Pelo painel", Recipients: 2}, t0.Add(2*time.Minute))
	if err != nil {
		t.Fatal(err)
	}

	got, err := r.Recent(ctx, HistoryLimit)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].ID != painel || got[1].ID != vps {
		t.Fatalf("histórico = %+v, quer o do painel e o da VPS, do mais novo ao mais velho", got)
	}
	if a := got[0].Author; a == nil || a.ID != ana || a.DisplayName != "Nome ana" || got[0].FinishedAt != nil {
		t.Fatalf("envio do painel = %+v (autor %+v)", got[0], a)
	}
	v := got[1]
	if v.Author != nil || !v.ViaVPS || !v.All || v.Recipients != 3 || v.Sent != 2 || !reflect.DeepEqual(v.Failed, []string{falhou}) || v.FinishedAt == nil {
		t.Fatalf("envio da VPS = %+v", v)
	}
}

// O teste só libera o mesmo texto, da mesma pessoa, dentro do prazo e se chegou.
func TestTestedSinceDB(t *testing.T) {
	db, ctx := historyDB(t)
	r := NewRepository(db)
	ana := historyUser(t, db, "ana", true, false)
	bia := historyUser(t, db, "bia", true, false)

	chegou, _ := r.Open(ctx, Entry{AuthorID: ana, Test: true, Text: "Oi", Recipients: 1}, t0)
	r.Close(ctx, chegou, Result{Sent: 1, Failed: []string{}}, t0)
	naoChegou, _ := r.Open(ctx, Entry{AuthorID: bia, Test: true, Text: "Oi", Recipients: 1}, t0)
	r.Close(ctx, naoChegou, Result{Failed: []string{bia}}, t0)

	tests := []struct {
		name, author, text string
		since              time.Time
		want               bool
	}{
		{"mesmo texto e pessoa", ana, "Oi", t0.Add(-time.Hour), true},
		{"outro texto", ana, "Oi!", t0.Add(-time.Hour), false},
		{"vencido", ana, "Oi", t0.Add(time.Second), false},
		{"o teste não chegou", bia, "Oi", t0.Add(-time.Hour), false},
	}
	for _, tt := range tests {
		got, err := r.TestedSince(ctx, tt.author, tt.text, tt.since)
		if err != nil || got != tt.want {
			t.Errorf("%s: %v, %v; quer %v", tt.name, got, err, tt.want)
		}
	}
}

// O repetido: só envio de verdade para todas as contas, com o mesmo texto.
func TestSentToAllSinceDB(t *testing.T) {
	db, ctx := historyDB(t)
	r := NewRepository(db)
	ana := historyUser(t, db, "ana", true, false)
	r.Open(ctx, Entry{ViaVPS: true, Text: "Todos", All: true, Recipients: 3}, t0)
	r.Open(ctx, Entry{AuthorID: ana, Text: "Lista", Recipients: 1}, t0)
	r.Open(ctx, Entry{AuthorID: ana, Test: true, Text: "Teste", Recipients: 1}, t0)

	tests := []struct {
		name, text string
		since      time.Time
		want       bool
	}{
		{"mesmo texto para todos", "Todos", t0.Add(-time.Minute), true},
		{"fora da janela", "Todos", t0.Add(time.Second), false},
		{"para uma lista não conta", "Lista", t0.Add(-time.Minute), false},
		{"teste não conta", "Teste", t0.Add(-time.Minute), false},
	}
	for _, tt := range tests {
		got, err := r.SentToAllSince(ctx, tt.text, tt.since)
		if err != nil || got != tt.want {
			t.Errorf("%s: %v, %v; quer %v", tt.name, got, err, tt.want)
		}
	}
}

// A busca acha pelo usuário ou pelo nome de exibição, só entre as contas que
// "todas" alcança, e trata % e _ como letra.
func TestSearchAccountsDB(t *testing.T) {
	db, ctx := historyDB(t)
	r := NewRepository(db)
	ana := historyUser(t, db, "zebrinha", true, false)
	historyUser(t, db, "zebrabot", true, true)
	historyUser(t, db, "zebrainativa", false, false)

	got, err := r.SearchAccounts(ctx, "ZEBR", SearchLimit)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].ID != ana {
		t.Fatalf("busca = %+v, quer só a conta ativa de gente", got)
	}
	if got, _ := r.SearchAccounts(ctx, "Nome zebrinha", SearchLimit); len(got) != 1 {
		t.Fatalf("pelo nome de exibição = %+v", got)
	}
	if got, _ := r.SearchAccounts(ctx, "%", SearchLimit); len(got) != 0 {
		t.Fatalf("%% virou curinga: %+v", got)
	}
}
