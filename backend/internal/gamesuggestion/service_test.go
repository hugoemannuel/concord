package gamesuggestion

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

type fakeStore struct {
	saved  []Suggestion
	err    error
	limit  int
	listed bool
}

func (f *fakeStore) Insert(_ context.Context, s Suggestion) error {
	if f.err != nil {
		return f.err
	}
	f.saved = append(f.saved, s)
	return nil
}

func (f *fakeStore) Recent(_ context.Context, limit int) ([]Suggestion, error) {
	f.listed, f.limit = true, limit
	return f.saved, f.err
}

var now = time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)

func newTestService(st *fakeStore) *Service {
	s := NewService(st, []string{"tech"})
	s.now = func() time.Time { return now }
	return s
}

func TestSuggestGravaOJogoAparado(t *testing.T) {
	st := &fakeStore{}
	got, err := newTestService(st).Suggest(context.Background(), "u1", "  Project   Zomboid \n")
	if err != nil {
		t.Fatalf("Suggest: %v", err)
	}
	if got.Game != "Project Zomboid" || got.UserID != "u1" || !got.CreatedAt.Equal(now) || got.ID == "" {
		t.Errorf("sugestão = %+v", got)
	}
	if len(st.saved) != 1 || st.saved[0] != got {
		t.Errorf("gravado = %+v", st.saved)
	}
}

func TestSuggestRecusaVazioOuLongo(t *testing.T) {
	casos := map[string]string{
		"vazio":       "",
		"só espaço":   "   \n\t ",
		"passa de 80": strings.Repeat("a", MaxGame+1),
	}
	for nome, jogo := range casos {
		st := &fakeStore{}
		if _, err := newTestService(st).Suggest(context.Background(), "u1", jogo); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: err = %v, quero ErrInvalid", nome, err)
		}
		if len(st.saved) != 0 {
			t.Errorf("%s: gravou %+v", nome, st.saved)
		}
	}
}

func TestSuggestAceitaOLimiteEmLetras(t *testing.T) {
	// 80 letras com acento: o limite é de caracteres, não de bytes.
	jogo := strings.Repeat("ã", MaxGame)
	if _, err := newTestService(&fakeStore{}).Suggest(context.Background(), "u1", jogo); err != nil {
		t.Errorf("80 caracteres = %v", err)
	}
}

func TestSuggestRepassaFalhaDoBanco(t *testing.T) {
	fora := errors.New("fora")
	if _, err := newTestService(&fakeStore{err: fora}).Suggest(context.Background(), "u1", "Valheim"); !errors.Is(err, fora) {
		t.Errorf("err = %v", err)
	}
}

func TestViewSoOTimeTechVeALista(t *testing.T) {
	st := &fakeStore{saved: []Suggestion{{ID: "s1", Game: "Valheim"}}}
	s := newTestService(st)

	v, err := s.View(context.Background(), "u1")
	if err != nil || v.CanView || len(v.Suggestions) != 0 || v.Suggestions == nil {
		t.Errorf("quem não é do time = %+v, %v", v, err)
	}
	if st.listed {
		t.Error("não devia nem consultar o banco para quem não é do time")
	}

	v, err = s.View(context.Background(), "tech")
	if err != nil || !v.CanView || len(v.Suggestions) != 1 || st.limit != groupLimit {
		t.Errorf("time tech = %+v, %v (limite %d)", v, err, st.limit)
	}
}

func TestViewListaVaziaSaiComoArray(t *testing.T) {
	v, err := newTestService(&fakeStore{}).View(context.Background(), "tech")
	if err != nil || v.Suggestions == nil {
		t.Errorf("lista vazia = %#v, %v", v.Suggestions, err)
	}
}

func TestViewRepassaFalhaDoBanco(t *testing.T) {
	fora := errors.New("fora")
	if _, err := newTestService(&fakeStore{err: fora}).View(context.Background(), "tech"); !errors.Is(err, fora) {
		t.Errorf("err = %v", err)
	}
}

// A lista do time vem agrupada por jogo sobre todas as sugestões (até
// groupLimit); a lista antiga (apps antigos) continua com as listLimit últimas.
func TestViewAgrupaTodasAsSugestoes(t *testing.T) {
	st := &fakeStore{}
	for i := 0; i < listLimit+5; i++ {
		st.saved = append(st.saved, Suggestion{ID: string(rune(i)), Game: "Roblox", UserID: "u" + string(rune('a'+i%26)), CreatedAt: now})
	}
	v, err := newTestService(st).View(context.Background(), "tech")
	if err != nil {
		t.Fatal(err)
	}
	if st.limit != groupLimit {
		t.Errorf("pediu %d ao banco, want %d", st.limit, groupLimit)
	}
	if len(v.Suggestions) != listLimit {
		t.Errorf("lista antiga = %d, want %d", len(v.Suggestions), listLimit)
	}
	if len(v.Groups) != 1 || v.Groups[0].Requests != listLimit+5 || v.Groups[0].People != 26 {
		t.Errorf("grupos = %+v", v.Groups)
	}
	if v.Total != listLimit+5 {
		t.Errorf("total = %d, want %d", v.Total, listLimit+5)
	}
}

func TestViewDeQuemNaoEDoTimeVemVazio(t *testing.T) {
	st := &fakeStore{saved: []Suggestion{{Game: "Roblox"}}}
	v, _ := newTestService(st).View(context.Background(), "outra")
	if v.CanView || len(v.Suggestions) != 0 || v.Groups == nil || len(v.Groups) != 0 || st.listed {
		t.Fatalf("view = %+v, consultou o banco = %v", v, st.listed)
	}
}
