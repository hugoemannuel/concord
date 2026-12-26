package usageobs

import (
	"reflect"
	"testing"
	"time"
)

func num(n int) *int { return &n }

func val(p *int) any {
	if p == nil {
		return nil
	}
	return *p
}

func TestCountEscondeMenosDeCincoMasMostraOZero(t *testing.T) {
	for people, want := range map[int]*int{0: num(0), 1: nil, 4: nil, 5: num(5), 80: num(80)} {
		if got := count(people); !reflect.DeepEqual(got, want) {
			t.Errorf("count(%d) = %v, quer %v", people, val(got), val(want))
		}
	}
}

func TestPercentualDeVoltaNaoApontaNinguem(t *testing.T) {
	cases := []struct {
		name        string
		part, whole int
		want        *int
	}{
		{"grupo com menos de 5", 3, 4, nil},
		{"grupo pequeno: de 10 em 10", 1, 6, num(20)},
		{"grupo pequeno: metade arredonda para cima", 3, 12, num(30)},
		{"grupo de 50 em diante: de 1 em 1", 7, 60, num(12)},
		{"ninguém voltou", 0, 60, num(0)},
	}
	for _, tc := range cases {
		if got := returnShare(tc.part, tc.whole); !reflect.DeepEqual(got, tc.want) {
			t.Errorf("%s: %v, quer %v", tc.name, val(got), val(tc.want))
		}
	}
}

func TestSituacaoDaFuncao(t *testing.T) {
	through := date("2026-12-25")
	cases := []struct {
		name    string
		feature Feature
		since   string
		people  int
		active  int
		want    Status
	}{
		{"quase todo mundo", Feature{Source: FromDB}, "2026-08-01", 60, 100, StatusHigh},
		{"parte", Feature{Source: FromDB}, "2026-08-01", 20, 100, StatusMid},
		{"pouca gente", Feature{Source: FromDB}, "2026-08-01", 6, 100, StatusLow},
		{"quase ninguém", Feature{Source: FromDB}, "2026-08-01", 4, 100, StatusRare},
		{"ninguém", Feature{Source: FromDB}, "2026-08-01", 0, 100, StatusNone},
		{"ninguém mede", Feature{Source: Unmeasured}, "", 0, 100, StatusUnmeasured},
		{"contagem ainda não cobre o período", Feature{Source: FromApp}, "2026-12-20", 0, 100, StatusCounting},
		{"cobre o período no último dia que falta", Feature{Source: FromApp}, "2026-12-19", 0, 100, StatusNone},
		{"nova: ainda sem julgamento", Feature{Source: FromDB, Since: "2026-12-01"}, "2026-08-01", 2, 100, StatusNew},
		{"nova mas já muito usada", Feature{Source: FromDB, Since: "2026-12-01"}, "2026-08-01", 60, 100, StatusHigh},
		{"nova há mais de 30 dias", Feature{Source: FromDB, Since: "2026-11-24"}, "2026-08-01", 0, 100, StatusNone},
		{"só para alguns, com pouco uso", Feature{Source: FromDB, Limited: true}, "2026-08-01", 0, 100, StatusLimited},
		{"só para alguns, bem usada", Feature{Source: FromDB, Limited: true}, "2026-08-01", 30, 100, StatusMid},
		{"sem ninguém ativo", Feature{Source: FromDB}, "2026-08-01", 0, 0, StatusCounting},
	}
	for _, tc := range cases {
		var since time.Time
		if tc.since != "" {
			since = date(tc.since)
		}
		w := window{through: through, days: 7, active: tc.active}
		if got := statusOf(tc.feature, since, tc.people, w); got != tc.want {
			t.Errorf("%s: %s, quer %s", tc.name, got, tc.want)
		}
	}
}

func TestTendenciaComparaAParteDasPessoasAtivas(t *testing.T) {
	cases := []struct {
		name                   string
		now, active, was, base int
		want                   Trend
	}{
		{"dobrou", 40, 100, 20, 100, TrendUp},
		{"caiu", 20, 100, 40, 100, TrendDown},
		{"a base dobrou e a parte ficou igual", 40, 200, 20, 100, TrendSame},
		{"muda pouco", 22, 100, 20, 100, TrendSame},
		{"escondida antes", 40, 100, 4, 100, ""},
		{"escondida agora", 4, 100, 40, 100, ""},
		{"sem o período anterior", 40, 100, 0, 0, ""},
		{"parou de usar", 0, 100, 40, 100, TrendDown},
	}
	for _, tc := range cases {
		if got := trendOf(tc.now, tc.active, tc.was, tc.base); got != tc.want {
			t.Errorf("%s: %q, quer %q", tc.name, got, tc.want)
		}
	}
}

func signupDays(from string, days, perDay int, d1, d7, d30 *int) []SignupDay {
	list := make([]SignupDay, days)
	for i := range list {
		list[i] = SignupDay{Day: addDays(date(from), i), Signups: perDay, D1: d1, D7: d7, D30: d30}
	}
	return list
}

func TestVoltaPorSemanaDeCadastroSoQuandoASemanaInteiraVenceu(t *testing.T) {
	// 7 a 13/12 (seg a dom), 2 contas por dia, 1 volta em cada; a de 14 só tem 3 dias.
	days := append(signupDays("2026-12-07", 7, 2, num(1), num(1), nil), signupDays("2026-12-14", 3, 1, num(1), nil, nil)...)
	days[6].D7 = nil // o último dia da semana ainda não venceu
	got := cohorts(days)
	want := []Cohort{
		{Week: "2026-12-14", Signups: 3},
		{Week: "2026-12-07", Signups: 14, D1: num(50)},
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("semanas = %+v, quer %+v", got, want)
	}
}

func TestMontaORelatorioComODenominadorDeCadaOrigem(t *testing.T) {
	in := reportData{
		state:   State{FirstDay: date("2026-08-01"), SignalsSince: date("2026-10-01"), ClosedThrough: date("2026-12-25")},
		days:    7,
		now:     map[activeKey]int{{7, "todos", ""}: 100, {7, "com_sinal", ""}: 40, {7, "com_sinal_pc", ""}: 20, {1, "todos", ""}: 30, {30, "todos", ""}: 150, {7, "plataforma", "web"}: 3, {7, "plataforma", "windows"}: 37, {7, "versao", "0.8.0"}: 39, {7, "versao", "0.7.9"}: 1, {7, "versao", "0.7.8"}: 2},
		before:  map[activeKey]int{{7, "todos", ""}: 100, {7, "com_sinal", ""}: 40, {1, "todos", ""}: 3},
		feature: map[string]FeatureTotal{"busca": {People: 50, Times: 200}, "camera": {People: 10, Times: 12}, "gif": {People: 2, Times: 900}, "ver_perfil": {People: 10, Times: 12}},
		was:     map[string]FeatureTotal{"busca": {People: 20}, "camera": {People: 10}},
		month:   map[string]FeatureTotal{"busca": {People: 60, Returnable: num(40), Returned: num(22)}},
		since:   map[string]time.Time{"busca": date("2026-10-01"), "camera": date("2026-10-01"), "gif": date("2026-08-01"), "ver_perfil": date("2026-10-01")},
	}
	r := buildReport(in)
	rows := map[string]FeatureRow{}
	for _, f := range r.Features {
		rows[f.Key] = f
	}
	if f := rows["busca"]; val(f.People) != 50 || val(f.Share) != 50 || val(f.Returned) != 60 || f.Trend != TrendUp || f.Status != StatusHigh {
		t.Errorf("busca = %+v", f)
	}
	// Função que só o app conta: a parte é das pessoas com um app que já conta.
	if f := rows["camera"]; val(f.Share) != 25 || val(f.Returned) != nil {
		t.Errorf("camera = %+v", f)
	}
	// E sem o Android na conta, quando o app de lá não conta a função.
	if f := rows["ver_perfil"]; val(f.Share) != 50 {
		t.Errorf("ver_perfil = %+v", f)
	}
	// Menos de 5 pessoas: nem as vezes nem a parte saem, só a situação.
	if f := rows["gif"]; f.People != nil || f.Share != nil || f.Times != nil || f.Trend != "" || f.Status != StatusRare {
		t.Errorf("gif = %+v", f)
	}
	if len(r.Features) != len(catalog) {
		t.Errorf("%d funções, quer %d (a que ninguém usou também aparece)", len(r.Features), len(catalog))
	}
	if r.Active.Day.People == nil || r.Active.Day.Before != nil || val(r.Active.Month.People) != 150 {
		t.Errorf("ativas = %+v", r.Active)
	}
	if want := []Slice{{"windows", num(37)}, {"web", nil}}; !reflect.DeepEqual(r.Platforms, want) {
		t.Errorf("plataformas = %+v", r.Platforms)
	}
	// Versões com menos de 5 pessoas viram uma linha só.
	if want := []Slice{{"0.8.0", num(39)}, {otherVersions, nil}}; !reflect.DeepEqual(r.Versions, want) {
		t.Errorf("versões = %+v", r.Versions)
	}
}
