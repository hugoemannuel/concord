package festa

import (
	"context"
	"errors"
	"testing"
	"time"
)

// fakeStore: quem viu o quê, em memória.
type fakeStore struct {
	seen  map[string]bool
	asked int
	err   error
}

func (f *fakeStore) Seen(_ context.Context, userID string, ids []string) (map[string]bool, error) {
	f.asked++
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = f.seen[userID+":"+id]
	}
	return out, f.err
}

func (f *fakeStore) MarkSeen(_ context.Context, userID, id string, _ time.Time) (bool, error) {
	key := userID + ":" + id
	first := !f.seen[key]
	f.seen[key] = true
	return first && f.err == nil, f.err
}

func serviceAt(at string) (*Service, *fakeStore) {
	st := &fakeStore{seen: map[string]bool{}}
	s := NewService(st)
	s.now = func() time.Time { return utc(at) }
	return s, st
}

func utc(v string) time.Time {
	t, err := time.Parse(time.RFC3339, v)
	if err != nil {
		panic(err)
	}
	return t
}

// O dia é o de Brasília: das 03:00 UTC às 03:00 UTC do dia seguinte. A festa
// aparece dias antes, para o app aberto desde a véspera agendar a hora.
func TestListMostraAFestaDeHojeEAsQueVemLogo(t *testing.T) {
	cases := []struct {
		at   string
		want []string
	}{
		{"2026-12-10T12:00:00Z", nil},
		{"2026-12-24T23:00:00Z", []string{"natal-2026"}},
		{"2026-12-25T03:00:00Z", []string{"natal-2026", "ano-novo-2027"}},
		{"2026-12-26T02:59:59Z", []string{"natal-2026", "ano-novo-2027"}},
		{"2026-12-26T03:00:00Z", []string{"ano-novo-2027"}},
		{"2027-01-02T03:00:00Z", nil},
	}
	for _, c := range cases {
		s, st := serviceAt(c.at)
		view, err := s.List(context.Background(), "eu")
		if err != nil {
			t.Fatal(err)
		}
		if len(view.Festas) != len(c.want) || !view.Now.Equal(utc(c.at)) {
			t.Fatalf("%s: %+v, quer %v", c.at, view, c.want)
		}
		for i, f := range view.Festas {
			if f.ID != c.want[i] {
				t.Fatalf("%s: %+v, quer %v", c.at, view.Festas, c.want)
			}
		}
		if len(c.want) == 0 && st.asked != 0 {
			t.Fatalf("%s: consultou o banco sem festa por perto", c.at)
		}
	}
	s, _ := serviceAt("2026-12-25T12:00:00Z")
	view, _ := s.List(context.Background(), "eu")
	if n := view.Festas[0]; !n.StartsAt.Equal(utc("2026-12-25T03:00:00Z")) || !n.EndsAt.Equal(utc("2026-12-26T03:00:00Z")) || n.Kind != KindNatal {
		t.Fatalf("natal = %+v", n)
	}
	if a := view.Festas[1]; !a.StartsAt.Equal(utc("2027-01-01T03:00:00Z")) || a.Kind != KindAnoNovo {
		t.Fatalf("ano novo = %+v", a)
	}
}

// Uma vez por conta: o segundo aparelho não mostra de novo, e a lista já
// chega com o visto.
func TestMarkSeenSoAPrimeiraVezMostra(t *testing.T) {
	ctx := context.Background()
	s, _ := serviceAt("2026-12-25T15:00:00Z")
	for i, first := range []bool{true, false} {
		if v, err := s.MarkSeen(ctx, "eu", "natal-2026"); err != nil || v.First != first {
			t.Fatalf("vez %d = %+v, %v", i+1, v, err)
		}
	}
	if v, err := s.MarkSeen(ctx, "outra", "natal-2026"); err != nil || !v.First {
		t.Fatalf("outra pessoa = %+v, %v", v, err)
	}
	view, _ := s.List(ctx, "eu")
	if !view.Festas[0].Seen || view.Festas[1].Seen {
		t.Fatalf("vistas = %+v", view.Festas)
	}
}

// Só dá para marcar na hora: de 30 s antes (a contagem da virada) até o fim.
func TestMarkSeenForaDaHora(t *testing.T) {
	cases := []struct {
		at, id string
		want   error
	}{
		{"2027-01-01T02:59:29Z", "ano-novo-2027", ErrClosed},
		{"2027-01-01T02:59:50Z", "ano-novo-2027", nil},
		{"2027-01-02T02:59:59Z", "ano-novo-2027", nil},
		{"2027-01-02T03:00:00Z", "ano-novo-2027", ErrClosed},
		{"2026-12-25T15:00:00Z", "pascoa-2027", ErrNotFound},
	}
	for _, c := range cases {
		s, st := serviceAt(c.at)
		if _, err := s.MarkSeen(context.Background(), "eu", c.id); !errors.Is(err, c.want) {
			t.Fatalf("%s às %s: %v, quer %v", c.id, c.at, err, c.want)
		}
		if c.want != nil && len(st.seen) != 0 {
			t.Fatalf("%s às %s: gravou o visto", c.id, c.at)
		}
	}
}

func TestErroDoBancoSobe(t *testing.T) {
	s, st := serviceAt("2026-12-25T15:00:00Z")
	st.err = errors.New("banco fora")
	if _, err := s.List(context.Background(), "eu"); !errors.Is(err, st.err) {
		t.Fatalf("list = %v", err)
	}
	if v, err := s.MarkSeen(context.Background(), "eu", "natal-2026"); !errors.Is(err, st.err) || v.First {
		t.Fatalf("mark = %+v, %v", v, err)
	}
}
