package badge

import (
	"context"
	"errors"
	"testing"
)

// fakeReal: quais contas são reais (e se a consulta falha).
type fakeReal struct {
	real  map[string]bool
	err   error
	asked [][]string
}

func (f *fakeReal) RealAccounts(_ context.Context, ids []string) (map[string]bool, error) {
	f.asked = append(f.asked, ids)
	return f.real, f.err
}

func TestCountHeardSoComOutraContaRealOuvindo(t *testing.T) {
	cases := []struct {
		name    string
		hearers []string
		real    map[string]bool
		err     error
		want    int64
	}{
		{"visitante ouvindo", []string{"visitante"}, map[string]bool{}, nil, 0},
		{"só a própria conta", []string{"ana"}, map[string]bool{"ana": true}, nil, 0},
		{"ninguém", nil, nil, nil, 0},
		{"outra conta real", []string{"visitante", "bia"}, map[string]bool{"bia": true}, nil, 1},
		{"banco fora: não conta", []string{"bia"}, nil, errors.New("db down"), 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s, st, _, _, _ := newTestService()
			s.WithRealAccounts(&fakeReal{real: tc.real, err: tc.err})
			s.CountHeard(context.Background(), "ana", "barulhento", tc.hearers)
			if got := st.counts["ana"]["barulhento"]; got != tc.want {
				t.Fatalf("barulhento = %d, want %d", got, tc.want)
			}
		})
	}
}

// A consulta de contas reais leva só os outros (nunca quem tocou) e não vai
// ao banco sem ninguém para conferir.
func TestCountHeardPerguntaSoPelosOutros(t *testing.T) {
	s, _, _, _, _ := newTestService()
	real := &fakeReal{real: map[string]bool{"bia": true}}
	s.WithRealAccounts(real)
	s.CountHeard(context.Background(), "ana", "dj", []string{"ana", "bia"})
	s.CountHeard(context.Background(), "ana", "dj", []string{"ana"})
	if len(real.asked) != 1 || len(real.asked[0]) != 1 || real.asked[0][0] != "bia" {
		t.Fatalf("consultas = %v, want só [[bia]]", real.asked)
	}
}

// Sem o filtro ligado (testes antigos, ferramentas), conta como antes.
func TestCountHeardSemFiltroContaComQualquerOuvinte(t *testing.T) {
	s, st, _, _, _ := newTestService()
	s.CountHeard(context.Background(), "ana", "dj", []string{"visitante"})
	if got := st.counts["ana"]["dj"]; got != 1 {
		t.Fatalf("dj = %d, want 1", got)
	}
}
