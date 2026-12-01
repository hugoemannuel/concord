package namevote

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Banco de verdade (TEST_DATABASE_URL, descartável). As tabelas são globais:
// o teste começa limpando-as com DELETE (TRUNCATE trava a tabela inteira e dá
// deadlock com o DELETE FROM users em cascata dos testes de outros pacotes).
func testRepo(t *testing.T) (*Repository, *pgxpool.Pool) {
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
	if _, err := db.Exec(context.Background(), `DELETE FROM name_vote_votes; DELETE FROM name_vote_suggestions; DELETE FROM name_vote_results; DELETE FROM name_vote_invites`); err != nil {
		t.Fatal(err)
	}
	return NewRepository(db), db
}

func testUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	var id string
	tag := fmt.Sprint(time.Now().UnixNano())
	err := db.QueryRow(context.Background(),
		`INSERT INTO users (id, username, email, password_hash, display_name) VALUES (gen_random_uuid(), $1, $2, 'x', $1) RETURNING id`,
		"nv"+tag, "nv"+tag+"@teste.local").Scan(&id)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func TestDBRepositoryContaVotosETrocaVoto(t *testing.T) {
	repo, db := testRepo(t)
	ctx := context.Background()
	a, b, c := testUser(t, db), testUser(t, db), testUser(t, db)
	resenha, err := repo.Insert(ctx, "Resenha", NameKey("Resenha"), a)
	if err != nil {
		t.Fatal(err)
	}
	quintal, err := repo.Insert(ctx, "Quintal", NameKey("Quintal"), b)
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range []string{a, b, c} {
		if err := repo.SetVote(ctx, u, resenha); err != nil {
			t.Fatal(err)
		}
	}
	if err := repo.SetVote(ctx, c, quintal); err != nil {
		t.Fatal(err)
	}
	tally, err := repo.Tally(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if tally.Total != 3 || len(tally.Options) != 2 {
		t.Fatalf("tally = %+v", tally)
	}
	// Da mais nova para a mais antiga.
	if tally.Options[0].ID != quintal || tally.Options[0].Votes != 1 || tally.Options[1].Votes != 2 {
		t.Fatalf("opções = %+v", tally.Options)
	}
	if tally.Options[1].AuthorUsername == "" {
		t.Fatal("sem o usuário de quem sugeriu")
	}
	vote, n, err := repo.Mine(ctx, a)
	if err != nil || vote == nil || *vote != resenha || n != 1 {
		t.Fatalf("Mine = %v %d %v", vote, n, err)
	}
	if err := repo.DeleteVote(ctx, a); err != nil {
		t.Fatal(err)
	}
	if vote, _, _ := repo.Mine(ctx, a); vote != nil {
		t.Fatal("voto não saiu")
	}
}

func TestDBRepositoryNomeRepetidoEExclusao(t *testing.T) {
	repo, db := testRepo(t)
	ctx := context.Background()
	a := testUser(t, db)
	id, err := repo.Insert(ctx, "Toca", NameKey("Toca"), a)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := repo.Insert(ctx, "TOCA", NameKey("TOCA"), a); !errors.Is(err, ErrNameTaken) {
		t.Fatalf("repetido = %v, quer ErrNameTaken", err)
	}
	found, ok, err := repo.FindByKey(ctx, NameKey("toca"))
	if err != nil || !ok || found != id {
		t.Fatalf("FindByKey = %q %v %v", found, ok, err)
	}
	if n, _ := repo.CountByAuthor(ctx, a); n != 1 {
		t.Fatalf("CountByAuthor = %d", n)
	}
	if err := repo.SetVote(ctx, a, "00000000-0000-0000-0000-000000000000"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("voto em inexistente = %v", err)
	}
	if err := repo.SetVote(ctx, a, id); err != nil {
		t.Fatal(err)
	}
	if err := repo.Delete(ctx, id); err != nil {
		t.Fatal(err)
	}
	if err := repo.Delete(ctx, id); !errors.Is(err, ErrNotFound) {
		t.Fatalf("apagar de novo = %v", err)
	}
	if vote, _, _ := repo.Mine(ctx, a); vote != nil {
		t.Fatal("voto na sugestão apagada ficou")
	}
}

func TestDBRepositoryMarcaAvisoUmaVez(t *testing.T) {
	repo, _ := testRepo(t)
	ctx := context.Background()
	end := time.Date(2026, 12, 15, 23, 59, 0, 0, time.UTC)
	first, err := repo.MarkNotified(ctx, end)
	if err != nil || !first {
		t.Fatalf("primeira = %v %v", first, err)
	}
	if again, _ := repo.MarkNotified(ctx, end); again {
		t.Fatal("marcou duas vezes")
	}
}

// Com o banco de verdade: o fechamento conta os votos sem precisar de um
// usuário (CloseDue não tem "quem pediu") e avisa o time tech.
func TestDBCloseDueAvisaComOBancoReal(t *testing.T) {
	repo, db := testRepo(t)
	a := testUser(t, db)
	end := time.Now().Add(-time.Minute)
	s := NewService(repo, &fakePublisher{}, &end, []string{"tech"})
	n := &fakeNotifier{sent: map[string]string{}}
	s.WithNotifier(n)
	id, err := repo.Insert(context.Background(), "Resenha", NameKey("Resenha"), a)
	if err != nil {
		t.Fatal(err)
	}
	if err := repo.SetVote(context.Background(), a, id); err != nil {
		t.Fatal(err)
	}
	if err := s.CloseDue(context.Background()); err != nil {
		t.Fatalf("CloseDue: %v", err)
	}
	if !strings.Contains(n.sent["tech"], "**Resenha**, com 1 de 1 votos (100%)") {
		t.Fatalf("aviso = %q", n.sent["tech"])
	}
}

func TestDBRepositoryConviteUmaVezPorPessoa(t *testing.T) {
	repo, db := testRepo(t)
	ctx := context.Background()
	a, b := testUser(t, db), testUser(t, db)
	for _, c := range []struct {
		user string
		want bool
	}{{a, true}, {a, false}, {b, true}} {
		got, err := repo.MarkInvited(ctx, c.user)
		if err != nil || got != c.want {
			t.Fatalf("%s: %v %v, queria %v", c.user, got, err, c.want)
		}
	}
}
