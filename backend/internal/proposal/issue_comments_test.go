package proposal

import (
	"context"
	"fmt"
	"net/http"
	"testing"
	"time"
)

// O fakeStore puro não espelha nada; o mirrorStore guarda o que foi espelhado.
func (f *fakeStore) CommentsToMirror(context.Context, int) ([]CommentToMirror, error) {
	return nil, nil
}
func (f *fakeStore) SetCommentsMirrored(context.Context, []string) error { return nil }

// mirrorStore acrescenta ao fakeStore o que já foi espelhado na issue.
type mirrorStore struct {
	*fakeStore
	mirrored map[string]bool
}

func (m *mirrorStore) CommentsToMirror(_ context.Context, limit int) ([]CommentToMirror, error) {
	var out []CommentToMirror
	for _, c := range m.comments {
		p := m.items[c.ProposalID]
		if m.mirrored[c.ID] || p == nil || p.GithubIssueNumber == nil {
			continue
		}
		out = append(out, CommentToMirror{CommentID: c.ID, IssueNumber: *p.GithubIssueNumber})
		if len(out) == limit {
			break
		}
	}
	return out, nil
}

func (m *mirrorStore) SetCommentsMirrored(_ context.Context, ids []string) error {
	for _, id := range ids {
		m.mirrored[id] = true
	}
	return nil
}

type postedComment struct {
	number int
	body   string
}

// fakeCommenter é o fakeIssues que também comenta na issue.
type fakeCommenter struct {
	*fakeIssues
	posted []postedComment
	calls  int
	err    error
}

func (f *fakeCommenter) CommentIssue(_ context.Context, number int, c Comment) error {
	f.calls++
	if f.err != nil {
		return f.err
	}
	f.posted = append(f.posted, postedComment{number, c.Body})
	return nil
}

func newMirrorService(t *testing.T) (*Service, *mirrorStore, *fakeCommenter, string) {
	t.Helper()
	ms := &mirrorStore{fakeStore: newFakeStore(), mirrored: map[string]bool{}}
	fc := &fakeCommenter{fakeIssues: &fakeIssues{}}
	s := newService(ms, &fakePublisher{}, fc, []string{"tech"})
	s.now = func() time.Time { return t0 }
	p, err := s.Create(context.Background(), "u1", "Modo escuro melhor", "", nil)
	if err != nil {
		t.Fatal(err)
	}
	ms.items[p.ID].Status = StatusProposed
	return s, ms, fc, p.ID
}

func addFakeComments(ms *mirrorStore, proposalID string, n int) {
	for i := range n {
		ms.comments = append(ms.comments, &Comment{
			ID: fmt.Sprintf("c%d", len(ms.comments)), ProposalID: proposalID,
			AuthorName: "Ana", Body: fmt.Sprintf("comentário %d", i), CreatedAt: t0,
		})
	}
}

func TestIssueCommentsMirroredAfterTheIssueOpens(t *testing.T) {
	s, ms, fc, id := newMirrorService(t)
	ctx := context.Background()

	before, err := s.AddComment(ctx, id, "u2", "antes da issue", nil, nil, nil)
	if err != nil {
		t.Fatal(err)
	}
	s.Tick(ctx)
	if len(fc.last.Comments) != 1 || !ms.mirrored[before.ID] || len(fc.posted) != 0 {
		t.Fatalf("o comentário de antes vai no corpo, não como comentário: %+v %v", fc.posted, ms.mirrored)
	}

	if _, err := s.AddComment(ctx, id, "u2", "depois da issue", nil, nil, nil); err != nil {
		t.Fatal(err)
	}
	s.Tick(ctx)
	s.Tick(ctx)
	if len(fc.posted) != 1 || fc.posted[0] != (postedComment{7, "depois da issue"}) {
		t.Fatalf("o comentário novo vira um comentário da issue, uma vez só: %+v", fc.posted)
	}
}

func TestIssueCommentsBeyondTheBodyLimitArePosted(t *testing.T) {
	s, ms, fc, id := newMirrorService(t)
	addFakeComments(ms, id, issueMaxComments+3)

	s.Tick(context.Background())
	if len(fc.posted) != 3 || fc.posted[0].body != fmt.Sprintf("comentário %d", issueMaxComments) {
		t.Fatalf("os que não couberam no corpo seguem como comentários: %+v", fc.posted)
	}
}

func TestIssueCommentsStopAtTheRateLimit(t *testing.T) {
	s, ms, fc, id := newMirrorService(t)
	s.Tick(context.Background())
	addFakeComments(ms, id, 2)
	fc.err = &RateLimitError{Until: t0.Add(time.Hour)}

	s.Tick(context.Background())
	if fc.calls != 1 || len(ms.mirrored) != 0 {
		t.Fatalf("limite da API: para na primeira tentativa e não marca nada (%d chamadas, %v)", fc.calls, ms.mirrored)
	}
}

func TestIssueCommentsGiveUpOnAGoneIssue(t *testing.T) {
	s, ms, fc, id := newMirrorService(t)
	s.Tick(context.Background())
	addFakeComments(ms, id, 2)
	fc.err = &statusError{status: http.StatusGone, body: "issue apagada"}

	s.Tick(context.Background())
	if fc.calls != 2 || !ms.mirrored["c0"] || !ms.mirrored["c1"] {
		t.Fatalf("issue que não aceita mais comentário: desiste em vez de tentar todo minuto (%d, %v)", fc.calls, ms.mirrored)
	}
	fc.err = &statusError{status: http.StatusBadGateway}
	addFakeComments(ms, id, 1)
	s.Tick(context.Background())
	if ms.mirrored["c2"] {
		t.Fatal("erro passageiro do GitHub: tenta de novo no próximo Tick")
	}
}
