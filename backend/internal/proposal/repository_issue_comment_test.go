package proposal

import (
	"context"
	"slices"
	"testing"
)

// Só os comentários novos de cards com issue estão pendentes, e marcar tira da fila.
func TestCommentsToMirror(t *testing.T) {
	repo, _, newUser, card := archiveEnv(t)
	ctx := context.Background()
	author := newUser()
	withIssue, withoutIssue := card(author, "Com issue", StatusProposed), card(author, "Sem issue", StatusProposed)
	if err := repo.SetIssue(ctx, withIssue, 91, "https://github.com/o/r/issues/91"); err != nil {
		t.Fatal(err)
	}
	first, err := repo.CreateComment(ctx, withIssue, author, "primeiro", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	second, err := repo.CreateComment(ctx, withIssue, author, "segundo", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	other, err := repo.CreateComment(ctx, withoutIssue, author, "sem issue", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}

	pending := mirrorIDs(t, repo)
	if !slices.Contains(pending, first) || !slices.Contains(pending, second) || slices.Contains(pending, other) {
		t.Fatalf("pendentes: %v", pending)
	}
	if err := repo.SetCommentsMirrored(ctx, []string{first}); err != nil {
		t.Fatal(err)
	}
	if pending = mirrorIDs(t, repo); slices.Contains(pending, first) || !slices.Contains(pending, second) {
		t.Fatalf("depois de marcar: %v", pending)
	}
}

func mirrorIDs(t *testing.T, repo *Repository) []string {
	t.Helper()
	list, err := repo.CommentsToMirror(context.Background(), 500)
	if err != nil {
		t.Fatal(err)
	}
	ids := make([]string, len(list))
	for i, m := range list {
		if m.CommentID == "" || m.IssueNumber == 0 {
			t.Fatalf("pendente incompleto: %+v", m)
		}
		ids[i] = m.CommentID
	}
	return ids
}
