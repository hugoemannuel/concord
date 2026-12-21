package serverstats

import (
	"reflect"
	"testing"
)

// O processo fechou até 20/12; a contagem de voz e saídas começou em 01/12.
var closed = state{Since: date("2026-12-01"), ClosedThrough: date("2026-12-20"), FilledFrom: date("2026-06-04")}

func TestJanelaTerminaNoUltimoDiaFechado(t *testing.T) {
	w := newWindow(7, closed, date("2026-01-10"))
	if w.Current != (span{date("2026-12-14"), date("2026-12-20")}) || w.Previous != (span{date("2026-12-07"), date("2026-12-13")}) {
		t.Errorf("períodos = %+v", w)
	}
	// Quem entrou de 01 (parcial, fica fora) a 07/12 já completou os 13 dias.
	if w.Joined != (span{date("2026-12-02"), date("2026-12-07")}) {
		t.Errorf("entradas avaliadas = %+v", w.Joined)
	}
}

func value(v float64) *float64 { return &v }

func TestComparacaoSoQuandoOPeriodoAnteriorFoiContadoInteiro(t *testing.T) {
	tests := []struct {
		name            string
		days            int
		created         string
		messages, voice bool
	}{
		{"7 dias, tudo contado", 7, "2026-01-10", true, true},
		{"30 dias: a voz começou no meio, as mensagens são antigas", 30, "2026-01-10", true, false},
		{"servidor criado no meio do período anterior", 7, "2026-12-08", false, false},
		{"servidor criado no primeiro dia do período anterior", 7, "2026-12-07", true, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			r := buildReport(newWindow(tt.days, closed, date(tt.created)), reportData{})
			if got := r.Messages.Previous != nil; got != tt.messages {
				t.Errorf("compara mensagens = %v, quer %v", got, tt.messages)
			}
			for name, total := range map[string]Total{"voz": r.VoiceSeconds, "entradas": r.Joins, "saídas": r.Leaves, "ativas": r.Active} {
				if got := total.Previous != nil; got != tt.voice {
					t.Errorf("compara %s = %v, quer %v", name, got, tt.voice)
				}
			}
		})
	}
}

func TestPrimeiroDiaDaContagemNaoEntraNaComparacao(t *testing.T) {
	st := state{Since: date("2026-12-07"), ClosedThrough: date("2026-12-20")}
	if r := buildReport(newWindow(7, st, date("2026-01-10")), reportData{}); r.VoiceSeconds.Previous != nil {
		t.Error("o dia 07/12 foi contado pela metade: não dá para comparar")
	}
}

func TestPassadoPelaMetadeNaoEntraNaComparacao(t *testing.T) {
	st := closed
	st.FilledFrom = date("2026-12-10")
	if r := buildReport(newWindow(7, st, date("2026-01-10")), reportData{}); r.Messages.Previous != nil {
		t.Error("o período anterior ainda está sendo preenchido: não dá para comparar")
	}
}

func TestPorcentagemDeDezEmDez(t *testing.T) {
	for _, tt := range []struct{ part, whole, want int }{{0, 5, 0}, {5, 5, 100}, {2, 3, 70}, {1, 30, 0}, {6, 5, 100}} {
		if got := tens(tt.part, tt.whole); got != tt.want {
			t.Errorf("tens(%d, %d) = %d, quer %d", tt.part, tt.whole, got, tt.want)
		}
	}
}

func TestRelatorioSomaMediaEMembros(t *testing.T) {
	rows := []dayRow{
		{Day: date("2026-12-13"), Members: ptr(40), Joins: 1, Messages: 70, Active: 14, VoiceSeconds: 600},
		{Day: date("2026-12-14"), Joins: 3, Leaves: 1, Messages: 10, Active: 4, VoiceSeconds: 3600},
		{Day: date("2026-12-20"), Members: ptr(42), Messages: 5, Active: 3, VoiceSeconds: 60},
	}
	r := buildReport(newWindow(7, closed, date("2026-01-10")), reportData{Members: 43, Days: rows, Hours: []hourUse{{21, 10}}})

	for name, got := range map[string]struct{ got, want Total }{
		"membros":   {r.Members, Total{43, value(40)}},
		"entradas":  {r.Joins, Total{3, value(1)}},
		"saídas":    {r.Leaves, Total{1, value(0)}},
		"mensagens": {r.Messages, Total{15, value(70)}},
		"ativas":    {r.Active, Total{1, value(2)}},
		"voz":       {r.VoiceSeconds, Total{3660, value(600)}},
	} {
		if !reflect.DeepEqual(got.got, got.want) {
			t.Errorf("%s = %v, quer %v", name, got.got, got.want)
		}
	}
	if len(r.Series) != 7 || r.Series[0].Messages != 10 || r.Series[1].Messages != 0 || r.Series[6].Day != "2026-12-20" {
		t.Errorf("série = %+v", r.Series)
	}
	if len(r.Hours) != 24 || r.Hours[20] != nil || *r.Hours[21] != 10.0/7 {
		t.Errorf("horários = %v", r.Hours)
	}
}

func TestSerieComecaNaCriacaoDoServidorEVozNoInicioDaContagem(t *testing.T) {
	st := state{Since: date("2026-12-19"), ClosedThrough: date("2026-12-20")}
	r := buildReport(newWindow(7, st, date("2026-12-18")), reportData{Days: []dayRow{{Day: date("2026-12-18"), Active: 6}}})
	if len(r.Series) != 3 || r.Series[0].Day != "2026-12-18" {
		t.Fatalf("série = %+v", r.Series)
	}
	if r.Series[0].VoiceSeconds != nil || r.Series[0].Leaves != nil || r.Series[1].VoiceSeconds == nil {
		t.Errorf("voz e saídas antes de contar são lacuna, não zero: %+v", r.Series)
	}
	if r.Active.Value != 2 || r.Since != "2026-12-19" {
		t.Errorf("média = %v (dos 3 dias que o servidor teve), desde %s", r.Active.Value, r.Since)
	}
}

func TestServidorCriadoHojeNaoTemDiaNenhum(t *testing.T) {
	r := buildReport(newWindow(7, closed, date("2026-12-21")), reportData{Members: 1})
	if len(r.Series) != 0 || r.Series == nil || r.Active.Value != 0 {
		t.Errorf("série = %#v, média = %v", r.Series, r.Active.Value)
	}
}
