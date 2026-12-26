package usageobs

import (
	"cmp"
	"math"
	"slices"
	"time"
)

// floor: abaixo disto o número sai como nulo ("menos de 5"), porque num grupo
// tão pequeno ele aponta alguém. Zero não aponta ninguém e aparece.
const floor = 5

// exactFrom: a partir deste tamanho o percentual de volta sai de 1 em 1; antes,
// de 10 em 10, para não dar para refazer a conta de quem voltou.
const exactFrom = 50

// newFor: por quantos dias depois de sair a função é "nova".
const newFor = 30

// Cortes da parte das pessoas ativas que usa a função.
const (
	highShare = 0.40
	midShare  = 0.15
	lowShare  = 0.05
)

// Status: como ler o número da função. Os três primeiros não são "pouco uso".
type Status string

const (
	StatusUnmeasured Status = "nao_medida"
	StatusCounting   Status = "contando"
	StatusNew        Status = "nova"
	StatusLimited    Status = "restrita"
	StatusHigh       Status = "muito"
	StatusMid        Status = "medio"
	StatusLow        Status = "pouco"
	StatusRare       Status = "quase_nada"
	StatusNone       Status = "ninguem"
)

// Trend: a parte das pessoas ativas que usa, contra o período anterior.
type Trend string

const (
	TrendUp   Trend = "sobe"
	TrendDown Trend = "desce"
	TrendSame Trend = "igual"
)

// UsageReport é a resposta do painel: só totais.
type UsageReport struct {
	Days         int          `json:"days"`
	Through      string       `json:"through"`
	SignalsSince string       `json:"signals_since"`
	Floor        int          `json:"floor"`
	Active       ActiveCounts `json:"active"`
	Series       []ActiveDay  `json:"series"`
	Signups      Change       `json:"signups"`
	Cohorts      []Cohort     `json:"cohorts"`
	Platforms    []Slice      `json:"platforms"`
	Versions     []Slice      `json:"versions"`
	Features     []FeatureRow `json:"features"`
}

// Change: agora e no período anterior (nulo = menos de 5 ou sem dado).
type Change struct {
	People *int `json:"people"`
	Before *int `json:"before"`
}

// ActiveCounts: pessoas ativas no último dia, em 7 e em 30 dias.
type ActiveCounts struct {
	Day   Change `json:"day"`
	Week  Change `json:"week"`
	Month Change `json:"month"`
}

// ActiveDay: um ponto do gráfico.
type ActiveDay struct {
	Day    string `json:"day"`
	People *int   `json:"people"`
	Week   *int   `json:"week"`
	Month  *int   `json:"month"`
}

// Cohort: quem criou a conta na semana (segunda a domingo) e que parte voltou.
type Cohort struct {
	Week    string `json:"week"`
	Signups int    `json:"signups"`
	D1      *int   `json:"d1"`
	D7      *int   `json:"d7"`
	D30     *int   `json:"d30"`
}

// Slice: uma fatia (plataforma ou versão).
type Slice struct {
	Value  string `json:"value"`
	People *int   `json:"people"`
}

// FeatureRow: uma função no período. Returned: de quem usou há 7 dias ou mais
// (em 30), a parte que usou de novo 7 dias ou mais depois.
type FeatureRow struct {
	Key      string `json:"key"`
	Source   Source `json:"source"`
	Limited  bool   `json:"limited"`
	Status   Status `json:"status"`
	People   *int   `json:"people"`
	Share    *int   `json:"share"`
	Times    *int   `json:"times"`
	Returned *int   `json:"returned"`
	Trend    Trend  `json:"trend,omitempty"`
	// Since: desde que dia é contada (vazio se não é).
	Since string `json:"since,omitempty"`
}

// activeKey: uma linha de usage_active_totals num dia.
type activeKey struct {
	days  int
	slice string
	value string
}

// FeatureTotal: uma linha de usage_feature_totals.
type FeatureTotal struct {
	People, Times        int
	Returnable, Returned *int
}

// SignupDay: uma linha de usage_signups.
type SignupDay struct {
	Day         time.Time
	Signups     int
	D1, D7, D30 *int
}

// reportData: tudo o que o painel lê do banco, já sem ninguém.
type reportData struct {
	state       State
	days        int
	now, before map[activeKey]int
	feature     map[string]FeatureTotal
	was         map[string]FeatureTotal
	month       map[string]FeatureTotal
	since       map[string]time.Time
	series      []ActiveDay
	signups     []SignupDay
}

// count esconde grupo pequeno.
func count(people int) *int {
	if people > 0 && people < floor {
		return nil
	}
	return &people
}

// shown: count de um total que pode não existir (janela ainda incompleta).
func shown(people *int) *int {
	if people == nil {
		return nil
	}
	return count(*people)
}

func returnShare(part, whole int) *int {
	if whole < floor {
		return nil
	}
	pct := 100 * float64(part) / float64(whole)
	n := int(math.Round(pct))
	if whole < exactFrom {
		n = int(math.Round(pct/10)) * 10
	}
	return &n
}

func buildReport(in reportData) UsageReport {
	through := in.state.ClosedThrough
	r := UsageReport{
		Days:         in.days,
		Through:      through.Format(time.DateOnly),
		SignalsSince: in.state.SignalsSince.Format(time.DateOnly),
		Floor:        floor,
		Active:       ActiveCounts{Day: in.change(1), Week: in.change(7), Month: in.change(30)},
		Series:       in.series,
		Signups:      signupChange(in.signups, through, in.days),
		Cohorts:      cohorts(in.signups),
		Platforms:    slicesOf(in.now, in.days, "plataforma"),
		Versions:     foldSmall(slicesOf(in.now, in.days, "versao")),
	}
	for _, f := range catalog {
		r.Features = append(r.Features, in.row(f))
	}
	return r
}

func (in reportData) change(days int) Change {
	return Change{People: lookup(in.now, days), Before: lookup(in.before, days)}
}

func lookup(totals map[activeKey]int, days int) *int {
	if people, ok := totals[activeKey{days, "todos", ""}]; ok {
		return count(people)
	}
	return nil
}

// active: com quem a função se compara. A que só o app conta, com quem tem um
// app que conta aquela função; as outras, com todas as pessoas ativas.
func active(f Feature, totals map[activeKey]int, days int) int {
	slice := "todos"
	switch {
	case f.Source == FromApp && f.Android:
		slice = "com_sinal"
	case f.Source == FromApp:
		slice = "com_sinal_pc"
	}
	return totals[activeKey{days, slice, ""}]
}

func (in reportData) row(f Feature) FeatureRow {
	since := in.since[f.Key]
	w := window{through: in.state.ClosedThrough, days: in.days, active: active(f, in.now, in.days)}
	total := in.feature[f.Key]
	row := FeatureRow{Key: f.Key, Source: f.Source, Limited: f.Limited, Status: statusOf(f, since, total.People, w)}
	if !since.IsZero() {
		row.Since = since.Format(time.DateOnly)
	}
	if !w.covers(since) {
		return row
	}
	row.People = count(total.People)
	if row.People != nil && w.active >= floor {
		share := min(int(math.Round(100*float64(total.People)/float64(w.active))), 100)
		row.Share, row.Times = &share, &total.Times
	}
	if month := in.month[f.Key]; month.Returned != nil && month.Returnable != nil {
		row.Returned = returnShare(*month.Returned, *month.Returnable)
	}
	if before := (window{through: addDays(w.through, -in.days), days: in.days}); before.covers(since) {
		row.Trend = trendOf(total.People, w.active, in.was[f.Key].People, active(f, in.before, in.days))
	}
	return row
}

// window: o período do painel.
type window struct {
	through time.Time
	days    int
	active  int
}

// covers: a contagem começou a tempo de cobrir o período inteiro.
func (w window) covers(since time.Time) bool {
	return !since.IsZero() && !since.After(addDays(w.through, 1-w.days))
}

func statusOf(f Feature, since time.Time, people int, w window) Status {
	switch {
	case f.Source == Unmeasured:
		return StatusUnmeasured
	case !w.covers(since) || w.active == 0:
		return StatusCounting
	}
	share := float64(people) / float64(w.active)
	switch {
	case share >= highShare:
		return StatusHigh
	case share >= midShare:
		return StatusMid
	case isNew(f, w.through):
		return StatusNew
	case f.Limited:
		return StatusLimited
	case people == 0:
		return StatusNone
	case share >= lowShare:
		return StatusLow
	default:
		return StatusRare
	}
}

func isNew(f Feature, through time.Time) bool {
	launched, err := time.Parse(time.DateOnly, f.Since)
	return err == nil && daysBetween(launched, through) < newFor
}

// trendOf compara partes, não pessoas: com a base crescendo, tudo "subiria".
// Mudança de menos de um quinto, ou de menos de 2 pontos, é oscilação.
func trendOf(now, active, was, activeWas int) Trend {
	if active < floor || activeWas < floor || count(now) == nil || count(was) == nil {
		return ""
	}
	a, b := float64(now)/float64(active), float64(was)/float64(activeWas)
	switch {
	case math.Abs(a-b) < 0.02 || math.Abs(a-b) < 0.2*b:
		return TrendSame
	case a > b:
		return TrendUp
	default:
		return TrendDown
	}
}

// signupChange: contas novas no período e no anterior.
func signupChange(days []SignupDay, through time.Time, period int) Change {
	now, before := 0, 0
	for _, d := range days {
		switch age := daysBetween(d.Day, through); {
		case age < period:
			now += d.Signups
		case age < 2*period:
			before += d.Signups
		}
	}
	return Change{People: &now, Before: &before}
}

// cohorts junta os dias por semana, da mais nova para a mais velha. A volta só
// aparece quando o prazo de todos os dias da semana já passou.
func cohorts(days []SignupDay) []Cohort {
	byWeek := map[time.Time][]SignupDay{}
	for _, d := range days {
		week := addDays(d.Day, -(int(d.Day.Weekday())+6)%7)
		byWeek[week] = append(byWeek[week], d)
	}
	list := make([]Cohort, 0, len(byWeek))
	for week, ds := range byWeek {
		c := Cohort{Week: week.Format(time.DateOnly)}
		for _, d := range ds {
			c.Signups += d.Signups
		}
		c.D1 = weekReturn(ds, c.Signups, func(d SignupDay) *int { return d.D1 })
		c.D7 = weekReturn(ds, c.Signups, func(d SignupDay) *int { return d.D7 })
		c.D30 = weekReturn(ds, c.Signups, func(d SignupDay) *int { return d.D30 })
		list = append(list, c)
	}
	slices.SortFunc(list, func(a, b Cohort) int { return cmp.Compare(b.Week, a.Week) })
	return list
}

func weekReturn(days []SignupDay, signups int, pick func(SignupDay) *int) *int {
	if len(days) < 7 {
		return nil
	}
	back := 0
	for _, d := range days {
		n := pick(d)
		if n == nil {
			return nil
		}
		back += *n
	}
	return returnShare(back, signups)
}

// otherVersions junta as versões com menos de 5 pessoas.
const otherVersions = "outras"

func slicesOf(totals map[activeKey]int, days int, slice string) []Slice {
	keys := []activeKey{}
	for k := range totals {
		if k.days == days && k.slice == slice {
			keys = append(keys, k)
		}
	}
	slices.SortFunc(keys, func(a, b activeKey) int {
		return cmp.Or(cmp.Compare(totals[b], totals[a]), cmp.Compare(b.value, a.value))
	})
	list := make([]Slice, len(keys))
	for i, k := range keys {
		list[i] = Slice{Value: k.value, People: count(totals[k])}
	}
	return list
}

func foldSmall(list []Slice) []Slice {
	shown := slices.DeleteFunc(slices.Clone(list), func(s Slice) bool { return s.People == nil })
	if len(shown) < len(list) {
		shown = append(shown, Slice{Value: otherVersions})
	}
	return shown
}
