package namevote

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

// fakeStore guarda tudo em memória, com as mesmas regras do Repository.
type fakeStore struct {
	options   []Option
	votes     map[string]string // user -> sugestão
	notified  map[time.Time]bool
	raceTaken bool // Insert devolve ErrNameTaken uma vez (outra pessoa sugeriu junto)
}

func newFakeStore() *fakeStore {
	return &fakeStore{votes: map[string]string{}, notified: map[time.Time]bool{}}
}

func (f *fakeStore) Tally(context.Context) (Tally, error) {
	t := Tally{}
	for _, o := range f.options {
		o.Votes = 0
		for _, s := range f.votes {
			if s == o.ID {
				o.Votes++
			}
		}
		t.Options = append(t.Options, o)
		t.Total += o.Votes
	}
	return t, nil
}

func (f *fakeStore) Mine(_ context.Context, userID string) (*string, int, error) {
	n := 0
	for _, o := range f.options {
		if o.AuthorID == userID {
			n++
		}
	}
	if v, ok := f.votes[userID]; ok {
		return &v, n, nil
	}
	return nil, n, nil
}

func (f *fakeStore) FindByKey(_ context.Context, key string) (string, bool, error) {
	for _, o := range f.options {
		if NameKey(o.Name) == key {
			return o.ID, true, nil
		}
	}
	return "", false, nil
}

func (f *fakeStore) Insert(_ context.Context, name, key, authorID string) (string, error) {
	if f.raceTaken {
		f.raceTaken = false
		f.options = append(f.options, Option{ID: "outra", Name: name, AuthorID: "alguem"})
		return "", ErrNameTaken
	}
	id := "s" + string(rune('0'+len(f.options)))
	f.options = append(f.options, Option{ID: id, Name: name, AuthorID: authorID})
	return id, nil
}

func (f *fakeStore) CountByAuthor(ctx context.Context, userID string) (int, error) {
	_, n, err := f.Mine(ctx, userID)
	return n, err
}

func (f *fakeStore) SetVote(_ context.Context, userID, suggestionID string) error {
	for _, o := range f.options {
		if o.ID == suggestionID {
			f.votes[userID] = suggestionID
			return nil
		}
	}
	return ErrNotFound
}

func (f *fakeStore) DeleteVote(_ context.Context, userID string) error {
	delete(f.votes, userID)
	return nil
}

func (f *fakeStore) Delete(_ context.Context, id string) error {
	for i, o := range f.options {
		if o.ID == id {
			f.options = append(f.options[:i], f.options[i+1:]...)
			for u, s := range f.votes {
				if s == id {
					delete(f.votes, u)
				}
			}
			return nil
		}
	}
	return ErrNotFound
}

func (f *fakeStore) MarkNotified(_ context.Context, endsAt time.Time) (bool, error) {
	if f.notified[endsAt] {
		return false, nil
	}
	f.notified[endsAt] = true
	return true, nil
}

type fakePublisher struct{ events []string }

func (p *fakePublisher) BroadcastAll(event []byte) { p.events = append(p.events, string(event)) }

type fakeNotifier struct{ sent map[string]string }

func (n *fakeNotifier) Notify(_ context.Context, userID, text string) error {
	n.sent[userID] = text
	if userID == "falha" {
		return errors.New("dm caiu")
	}
	return nil
}

var (
	ctx   = context.Background()
	endAt = time.Date(2026, 12, 15, 23, 59, 0, 0, time.UTC)
)

func newTestService(now time.Time) (*Service, *fakeStore, *fakePublisher, *fakeNotifier) {
	st, pub, n := newFakeStore(), &fakePublisher{}, &fakeNotifier{sent: map[string]string{}}
	end := endAt
	s := NewService(st, pub, &end, []string{"tech", "falha", "tech2"}).WithNotifier(n)
	s.now = func() time.Time { return now }
	return s, st, pub, n
}

var before = endAt.Add(-time.Hour)

func TestViewDesligadaDaErrDisabled(t *testing.T) {
	s := NewService(newFakeStore(), &fakePublisher{}, nil, nil)
	if _, err := s.View(ctx, "u"); !errors.Is(err, ErrDisabled) {
		t.Fatalf("err = %v", err)
	}
}

func TestSuggestAdicionaEPublica(t *testing.T) {
	s, _, pub, _ := newTestService(before)
	res, err := s.Suggest(ctx, "u", "  Resenha ")
	if err != nil || res.Outcome != "added" || res.View.MySuggestions != 1 || len(res.View.Options) != 1 {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
	if res.View.Options[0].Name != "Resenha" {
		t.Fatalf("nome = %q", res.View.Options[0].Name)
	}
	if len(pub.events) != 1 || !strings.Contains(pub.events[0], `"name_vote:update"`) || strings.Contains(pub.events[0], "my_vote") {
		t.Fatalf("eventos = %v", pub.events)
	}
}

func TestSuggestRepetidoViraVoto(t *testing.T) {
	s, _, _, _ := newTestService(before)
	first, _ := s.Suggest(ctx, "a", "Pé de Moleque")
	res, err := s.Suggest(ctx, "b", "pe-de-moleque")
	if err != nil || res.Outcome != "voted_existing" || res.OptionID != first.OptionID {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
	if res.View.MyVote == nil || *res.View.MyVote != first.OptionID || res.View.MySuggestions != 0 {
		t.Fatalf("view = %+v", res.View)
	}
}

func TestSuggestCorridaViraVoto(t *testing.T) {
	s, st, _, _ := newTestService(before)
	st.raceTaken = true
	res, err := s.Suggest(ctx, "b", "Toca")
	if err != nil || res.Outcome != "voted_existing" || res.OptionID != "outra" {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
}

func TestSuggestLimiteDeDois(t *testing.T) {
	s, _, _, _ := newTestService(before)
	_, _ = s.Suggest(ctx, "u", "Toca")
	_, _ = s.Suggest(ctx, "u", "Roda")
	if _, err := s.Suggest(ctx, "u", "Quintal"); !errors.Is(err, ErrLimit) {
		t.Fatalf("err = %v", err)
	}
	// Repetir um nome que já existe não conta no limite: vira voto.
	if res, err := s.Suggest(ctx, "u", "toca"); err != nil || res.Outcome != "voted_existing" {
		t.Fatalf("res = %+v, err = %v", res, err)
	}
}

func TestSuggestNomeInvalido(t *testing.T) {
	s, _, _, _ := newTestService(before)
	if _, err := s.Suggest(ctx, "u", "🔥"); !errors.Is(err, ErrInvalidName) {
		t.Fatalf("err = %v", err)
	}
}

func TestVotarTrocarETirar(t *testing.T) {
	s, _, _, _ := newTestService(before)
	a, _ := s.Suggest(ctx, "x", "Toca")
	b, _ := s.Suggest(ctx, "y", "Roda")
	v, err := s.Vote(ctx, "u", a.OptionID)
	if err != nil || *v.MyVote != a.OptionID || v.Total != 1 {
		t.Fatalf("v = %+v, err = %v", v, err)
	}
	v, _ = s.Vote(ctx, "u", b.OptionID)
	if *v.MyVote != b.OptionID || v.Total != 1 {
		t.Fatalf("troca = %+v", v)
	}
	v, _ = s.Unvote(ctx, "u")
	if v.MyVote != nil || v.Total != 0 {
		t.Fatalf("tirar = %+v", v)
	}
	if _, err := s.Vote(ctx, "u", "nao-existe"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente = %v", err)
	}
}

func TestFechadaRecusaMudancas(t *testing.T) {
	s, _, _, _ := newTestService(endAt)
	if _, err := s.Suggest(ctx, "u", "Toca"); !errors.Is(err, ErrClosed) {
		t.Fatalf("suggest = %v", err)
	}
	if _, err := s.Vote(ctx, "u", "s0"); !errors.Is(err, ErrClosed) {
		t.Fatalf("vote = %v", err)
	}
	if _, err := s.Unvote(ctx, "u"); !errors.Is(err, ErrClosed) {
		t.Fatalf("unvote = %v", err)
	}
	v, err := s.View(ctx, "u")
	if err != nil || !v.Closed {
		t.Fatalf("view = %+v, err = %v", v, err)
	}
}

func TestRemoveSoTechEZeraVoto(t *testing.T) {
	s, _, _, _ := newTestService(before)
	a, _ := s.Suggest(ctx, "x", "Palavrao")
	_, _ = s.Vote(ctx, "u", a.OptionID)
	if _, err := s.Remove(ctx, "u", a.OptionID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("não-tech = %v", err)
	}
	v, err := s.Remove(ctx, "tech", a.OptionID)
	if err != nil || len(v.Options) != 0 || !v.CanModerate {
		t.Fatalf("v = %+v, err = %v", v, err)
	}
	mine, _ := s.View(ctx, "u")
	if mine.MyVote != nil {
		t.Fatal("voto na sugestão removida ficou")
	}
}

func TestCloseDueAvisaCadaTechUmaVez(t *testing.T) {
	s, _, pub, n := newTestService(before)
	a, _ := s.Suggest(ctx, "x", "Resenha")
	_, _ = s.Vote(ctx, "u", a.OptionID)
	if err := s.CloseDue(ctx); err != nil || len(n.sent) != 0 {
		t.Fatalf("antes da hora: %v %v", err, n.sent)
	}
	s.now = func() time.Time { return endAt.Add(time.Minute) }
	published := len(pub.events)
	if err := s.CloseDue(ctx); err != nil {
		t.Fatal(err)
	}
	// Um dev com a DM falhando não impede os outros.
	if len(n.sent) != 3 || !strings.Contains(n.sent["tech2"], "**Resenha**") {
		t.Fatalf("avisos = %v", n.sent)
	}
	if len(pub.events) != published+1 || !strings.Contains(pub.events[len(pub.events)-1], `"closed":true`) {
		t.Fatalf("eventos = %v", pub.events)
	}
	n.sent = map[string]string{}
	_ = s.CloseDue(ctx)
	if len(n.sent) != 0 {
		t.Fatalf("avisou de novo: %v", n.sent)
	}
}

func TestCloseDueDesligadaNaoFazNada(t *testing.T) {
	s := NewService(newFakeStore(), &fakePublisher{}, nil, []string{"tech"})
	if err := s.CloseDue(ctx); err != nil {
		t.Fatal(err)
	}
}

func TestRunFechaNaPrimeiraVoltaEParaComOContexto(t *testing.T) {
	s, _, _, n := newTestService(endAt.Add(time.Minute))
	c, cancel := context.WithCancel(ctx)
	cancel()
	s.Run(c)
	if len(n.sent) != 3 {
		t.Fatalf("avisos = %v", n.sent)
	}
	// Desligada: volta na hora, sem tocar no banco.
	NewService(newFakeStore(), &fakePublisher{}, nil, nil).Run(c)
}
