package alert

import (
	"context"
	"strings"
	"testing"
	"time"
)

// liveCase: a live de alguém que não começou, ou o motor dela que caiu, em at.
type liveCase struct {
	person int
	at     time.Time
}

// fakeLives: os casos na memória, contados no período pedido.
type fakeLives struct {
	cases  []liveCase
	reason string
	// tried: quem usou o motor no período; week e weekAsked: a semana e o período que a regra pediu.
	tried     int
	week      EngineFalls
	weekAsked []time.Time
	slow      SlowLives
	broken    error
}

func (f *fakeLives) count(from, to time.Time) (people, most int) {
	times := map[int]int{}
	for _, c := range f.cases {
		if !c.at.Before(from) && c.at.Before(to) {
			times[c.person]++
			most = max(most, times[c.person])
		}
	}
	return len(times), most
}

func (f *fakeLives) LiveStartFailures(_ context.Context, since time.Time) (StartFailures, error) {
	people, most := f.count(since, since.Add(1000*time.Hour))
	return StartFailures{People: people, Most: most, Reason: f.reason}, f.broken
}

func (f *fakeLives) EngineFalls(_ context.Context, from, to time.Time) (EngineFalls, error) {
	if to.Sub(from) > 24*time.Hour {
		f.weekAsked = []time.Time{from, to}
		return f.week, nil
	}
	people, _ := f.count(from, to)
	return EngineFalls{Tried: f.tried, Fell: people, Reason: f.reason, Version: "0.8.1"}, f.broken
}

func (f *fakeLives) SlowLives(context.Context, time.Time, int, float64) (SlowLives, error) {
	return f.slow, f.broken
}

// cases: um caso de cada pessoa, ago antes de now.
func cases(now time.Time, ago time.Duration, people ...int) []liveCase {
	var out []liveCase
	for _, p := range people {
		out = append(out, liveCase{person: p, at: now.Add(-ago)})
	}
	return out
}

func TestLiveStartFailuresRule(t *testing.T) {
	now := at(14, 0)
	tests := []struct {
		name  string
		cases []liveCase
		want  string // "" = nada a avisar
	}{
		{"ninguém", nil, ""},
		{"1 pessoa, 4 vezes na hora", cases(now, 10*time.Minute, 1, 1, 1, 1), ""},
		{"1 pessoa, 5 vezes espalhadas no dia", append(cases(now, 3*time.Hour, 1, 1, 1), cases(now, 10*time.Minute, 1, 1)...), ""},
		{"1 pessoa travada", cases(now, 10*time.Minute, 1, 1, 1, 1, 1, 1),
			"a mesma pessoa não conseguiu começar uma live 6 vezes em 1 h (limite 5); motivo mais comum: seletor · NotReadableError; veja a aba Eventos"},
		{"2 pessoas no dia", append(cases(now, 5*time.Hour, 1), cases(now, time.Minute, 2)...),
			"2 pessoas não conseguiram começar uma live em 24 h (limite 2); motivo mais comum: seletor · NotReadableError; veja a aba Eventos"},
		{"2 pessoas, uma delas anteontem", append(cases(now, 30*time.Hour, 1), cases(now, time.Minute, 2)...), ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := check(t, liveStartFailuresRule(&fakeLives{cases: tt.cases, reason: "seletor · NotReadableError"}), now)
			if got.Text != tt.want || (got.Level == LevelWarning) != (tt.want != "") {
				t.Errorf("leitura = %+v, quer %q", got, tt.want)
			}
		})
	}
}

// O detalhe do evento é o que o app mandou: sem o formato técnico, não vai para o canal.
func TestLiveStartFailuresRuleNaoRepeteTextoLivre(t *testing.T) {
	now := at(14, 0)
	for reason, want := range map[string]string{
		"publicação · TimeoutError":      "motivo mais comum: publicação · TimeoutError;",
		"seletor · @all https://golpe.x": "motivo mais comum: outro;",
		"":                               "motivo mais comum: outro;",
	} {
		got := check(t, liveStartFailuresRule(&fakeLives{cases: cases(now, time.Minute, 1, 2), reason: reason}), now)
		if !strings.Contains(got.Text, want) {
			t.Errorf("%q: texto = %q", reason, got.Text)
		}
	}
}

func TestLiveEngineRule(t *testing.T) {
	now := at(14, 0)
	tests := []struct {
		name  string
		cases []liveCase
		tried int
		week  EngineFalls
		want  Level
	}{
		{"ninguém usou", nil, 0, EngineFalls{}, LevelOK},
		{"2 de 16 é pouco", cases(now, time.Hour, 1, 2), 16, EngineFalls{}, LevelOK},
		{"3 de 40 é menos de 10%", cases(now, time.Hour, 1, 2, 3), 40, EngineFalls{}, LevelOK},
		{"3 de 16 ao longo do dia, semana com 5%", append(cases(now, 20*time.Hour, 1, 2), cases(now, time.Hour, 3)...), 16, EngineFalls{Tried: 100, Fell: 5}, LevelWarning},
		{"3 de 16, semana já com 15%", cases(now, time.Hour, 1, 2, 3), 16, EngineFalls{Tried: 100, Fell: 15}, LevelOK},
		{"semana com pouca gente não diz o normal", cases(now, time.Hour, 1, 2, 3), 16, EngineFalls{Tried: 5, Fell: 4}, LevelWarning},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			src := &fakeLives{cases: tt.cases, tried: tt.tried, week: tt.week, reason: "encoder_failed"}
			if got := check(t, liveEngineRule(src), now); got.Level != tt.want {
				t.Errorf("leitura = %+v, quer nível %d", got, tt.want)
			}
		})
	}
	src := &fakeLives{cases: cases(now, time.Hour, 1, 2, 3), tried: 16, reason: "encoder_failed"}
	got := check(t, liveEngineRule(src), now)
	if got.Text != "motor nativo da live caiu para o Chromium com 3 de 16 pessoas em 24 h (limite 3 pessoas, 10% e o dobro da semana anterior); motivo mais comum: encoder_failed, versão 0.8.1; veja a aba Motor da live" {
		t.Errorf("texto = %q", got.Text)
	}
	// A semana de comparação acaba onde a janela de agora começa.
	if len(src.weekAsked) != 2 || !src.weekAsked[0].Equal(now.Add(-8*24*time.Hour)) || !src.weekAsked[1].Equal(now.Add(-24*time.Hour)) {
		t.Errorf("semana pedida = %v", src.weekAsked)
	}
}

// Numa janela de 24 h a conta segue acima do limite horas depois de o problema acabar. Sem caso
// novo o incidente normaliza, sem "Continua"; com caso novo, o lembrete sai.
func TestRegrasDe24hNaoFicamPresas(t *testing.T) {
	rules := map[string]func(liveHealthSource) Rule{"começar": liveStartFailuresRule, "motor": liveEngineRule}
	tests := []struct {
		name  string
		again time.Duration // o último caso novo, depois do disparo (0 = nenhum)
		want  []string
	}{
		{"problema resolvido", 0, []string{"Aviso", "Normalizou"}},
		{"alguém caiu de novo", 4 * time.Hour, []string{"Aviso", "Continua", "Normalizou"}},
	}
	for id, rule := range rules {
		for _, tt := range tests {
			t.Run(id+", "+tt.name, func(t *testing.T) {
				start := at(14, 0)
				src := &fakeLives{cases: cases(start, time.Minute, 1, 2, 3), tried: 16, reason: "encoder_failed"}
				post := &fakeSender{}
				e := NewEngine([]Rule{rule(src)}, &fakeStore{}, post, "", nil)
				for now := start; now.Before(start.Add(30 * time.Hour)); now = now.Add(time.Minute) {
					if tt.again > 0 && now.Equal(start.Add(tt.again)) {
						src.cases = append(src.cases, liveCase{person: 1, at: now})
					}
					e.now = func() time.Time { return now }
					if err := e.Evaluate(context.Background()); err != nil {
						t.Fatal(err)
					}
				}
				var got []string
				for _, m := range post.msgs {
					got = append(got, strings.SplitN(m.text, ":", 2)[0])
				}
				if strings.Join(got, ", ") != strings.Join(tt.want, ", ") {
					t.Errorf("mensagens = %+v, quer %v", post.msgs, tt.want)
				}
			})
		}
	}
}

func TestSlowLivesRule(t *testing.T) {
	tests := []struct {
		name string
		slow SlowLives
		want Level
	}{
		{"nenhuma live", SlowLives{}, LevelOK},
		{"1 pessoa é o PC dela", SlowLives{Measured: 3, Slow: 1}, LevelOK},
		{"2 de 11 é menos de um quarto", SlowLives{Measured: 11, Slow: 2}, LevelOK},
		{"2 de 3", SlowLives{Measured: 3, Slow: 2}, LevelWarning},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := check(t, slowLivesRule(&fakeLives{slow: tt.slow}), at(14, 0)); got.Level != tt.want {
				t.Errorf("leitura = %+v, quer nível %d", got, tt.want)
			}
		})
	}
	got := check(t, slowLivesRule(&fakeLives{slow: SlowLives{Measured: 3, Slow: 2}}), at(14, 0))
	if got.Text != "2 de 3 pessoas transmitindo com menos da metade do fps escolhido em 2 h, sem contar tela parada (limite 2 pessoas e 25%); veja a aba Motor da live" {
		t.Errorf("texto = %q", got.Text)
	}
}
