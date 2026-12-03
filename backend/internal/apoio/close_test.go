package apoio

import (
	"context"
	"fmt"
	"reflect"
	"strings"
	"testing"
	"time"
)

// fim: o momento em que a campanha do newEnv fecha.
var fim = t0.Add(24 * time.Hour)

func TestNaoFechaAntesDaHora(t *testing.T) {
	e := newEnv()
	if err := e.svc.closeIfDue(ctx, fim.Add(-time.Second)); err != nil || e.store.closedAt != nil {
		t.Fatalf("fechou antes: %v", err)
	}
}

func TestFechaUmaVezSo(t *testing.T) {
	e := newEnv()
	e.store.add("x", "ana", 5000, StatusApproved, ptr(t0))
	for i := 0; i < 2; i++ {
		if err := e.svc.closeIfDue(ctx, fim); err != nil {
			t.Fatal(err)
		}
	}
	if len(e.badge.calls) != 1 || !reflect.DeepEqual(e.badge.calls[0], []string{"ana"}) {
		t.Fatalf("SetCoracao = %v", e.badge.calls)
	}
	if e.store.closedAt == nil || len(e.dm.dms["ana"]) != 1 {
		t.Fatalf("closedAt = %v, dms = %v", e.store.closedAt, e.dm.dms)
	}
}

func TestFechaSemDoacoesNaoDaBadge(t *testing.T) {
	e := newEnv()
	if err := e.svc.closeIfDue(ctx, fim); err != nil {
		t.Fatal(err)
	}
	if len(e.badge.held) != 0 || e.store.closedAt == nil || len(e.dm.dms) > 1 {
		t.Fatalf("held = %v, closed = %v, dms = %v", e.badge.held, e.store.closedAt, e.dm.dms)
	}
}

func TestFechaReconferePendentesAntes(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 1000, StatusApproved, ptr(t0))
	e.store.add("late", "ana", 5000, StatusPending, nil)
	e.store.donations["late"].CreatedAt = fim.Add(-10 * time.Minute)
	approve(e, "late", 5000, fim.Add(-time.Minute)) // pago antes do fim, aviso perdido
	if err := e.svc.closeIfDue(ctx, fim); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(e.badge.held, []string{"ana", "bia"}) {
		t.Fatalf("top = %v, want ana na frente", e.badge.held)
	}
}

func TestPagoDepoisDeFecharNaoMudaRanking(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 1000, StatusApproved, ptr(t0))
	_ = e.svc.closeIfDue(ctx, fim)
	e.store.add("y", "ana", 90000, StatusPending, nil)
	approve(e, "y", 90000, fim.Add(time.Hour))
	if err := e.svc.Sync(ctx, "ORD-y"); err != nil {
		t.Fatal(err)
	}
	if len(e.badge.calls) != 1 || !reflect.DeepEqual(e.badge.held, []string{"bia"}) {
		t.Fatalf("ranking mudou: %v", e.badge.calls)
	}
	if got := e.dm.dms["ana"]; len(got) != 1 || strings.Contains(got[0], "Você está em") {
		t.Fatalf("dm = %v", got)
	}
}

func TestAdiarDataNaoZera(t *testing.T) {
	e := newEnv()
	e.store.add("x", "ana", 5000, StatusApproved, ptr(t0))
	later := fim.Add(48 * time.Hour)
	e.svc.endsAt = &later
	if err := e.svc.closeIfDue(ctx, fim); err != nil || e.store.closedAt != nil {
		t.Fatal("fechou na data antiga")
	}
	v, _ := e.svc.View(ctx, "ana")
	if v.MyTotalCents != 5000 || v.MyPosition != 1 {
		t.Fatalf("somas zeradas: %+v", v)
	}
}

func TestEstornoDepoisDeFecharSobeO11(t *testing.T) {
	e := newEnv()
	for i := 1; i <= 11; i++ {
		id := fmt.Sprintf("u%02d", i)
		e.store.users[id] = fakeUser{email: id + "@x.com", name: id}
		e.store.add("d"+id, id, 10000-i*100, StatusApproved, ptr(t0))
	}
	_ = e.svc.closeIfDue(ctx, fim)
	if len(e.badge.held) != 10 || e.badge.held[9] != "u10" {
		t.Fatalf("top no fechamento = %v", e.badge.held)
	}
	e.dm.dms = nil
	e.prov.payments["ORD-du01"] = ProviderPayment{ID: "ORD-du01", Status: StatusRefunded, ExternalRef: "du01", AmountCents: 9900}
	if err := e.svc.Sync(ctx, "ORD-du01"); err != nil {
		t.Fatal(err)
	}
	if e.badge.held[0] != "u02" || e.badge.held[9] != "u11" {
		t.Fatalf("top depois do estorno = %v", e.badge.held)
	}
	if got := e.dm.dms["u01"]; len(got) != 1 || got[0] != lostSpotText {
		t.Fatalf("dm de quem perdeu = %v", got)
	}
	if got := e.dm.dms["u11"]; len(got) != 1 || got[0] != gainedSpotText(10) {
		t.Fatalf("dm de quem ganhou = %v", got)
	}
	if len(e.dm.dms) != 2 {
		t.Fatalf("avisou quem só mudou de posição: %v", e.dm.dms)
	}
}

func TestContaExcluidaDepoisDeFecharNaoRenumera(t *testing.T) {
	e := newEnv()
	e.store.closedAt = ptr(fim)
	e.store.winners = []RankEntry{{UserID: "ana", Position: 1}, {UserID: "bia", Position: 3}} // o 2º excluiu a conta
	v, err := e.svc.View(ctx, "bia")
	if err != nil || len(v.Top) != 2 || v.Top[1].Position != 3 || v.MyPosition != 3 || !v.Closed || v.Open {
		t.Fatalf("view = %+v, %v", v, err)
	}
}

func TestViewFechadaSemProviderNemData(t *testing.T) {
	e := newEnv()
	e.svc.provider, e.svc.endsAt = nil, nil
	e.store.closedAt = ptr(fim)
	e.store.winners = []RankEntry{{UserID: "ana", Position: 1}}
	v, err := e.svc.View(ctx, "ana")
	if err != nil || !v.Closed || len(v.Top) != 1 || v.MyPosition != 1 {
		t.Fatalf("view = %+v, %v", v, err)
	}
}

func TestDMsDoFechamento(t *testing.T) {
	e := newEnv()
	for i := 1; i <= 11; i++ {
		id := fmt.Sprintf("u%02d", i)
		e.store.users[id] = fakeUser{email: id + "@x.com", name: id}
		e.store.add("d"+id, id, 10000-i*100, StatusApproved, ptr(t0))
	}
	_ = e.svc.closeIfDue(ctx, fim)
	if got := e.dm.dms["u03"]; len(got) != 1 || got[0] != closedWinnerText(3) {
		t.Fatalf("u03 = %v", got)
	}
	if want := "A campanha fechou e você terminou em 3º. A badge Coração da Salinha é sua para sempre. Obrigado por ajudar a Salinha a se tornar real."; closedWinnerText(3) != want {
		t.Fatalf("texto = %q", closedWinnerText(3))
	}
	if got := e.dm.dms["u11"]; len(got) != 1 || got[0] != closedSupporterText {
		t.Fatalf("u11 = %v", got)
	}
	tech := e.dm.dms["tech"]
	if len(tech) != 1 || !strings.Contains(tech[0], "R$ 1.034,00") || !strings.Contains(tech[0], "u01") || !strings.Contains(tech[0], "R$ 99,00") {
		t.Fatalf("resumo do time = %v", tech)
	}
	if e.pub.count("apoio:update") == 0 {
		t.Fatal("não avisou o ranking final")
	}
}

func TestRunSemCampanhaVoltaNaHora(t *testing.T) {
	e := newEnv()
	e.svc.endsAt = nil
	done := make(chan struct{})
	go func() { e.svc.Run(ctx); close(done) }()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run sem campanha não voltou")
	}
}

func TestRunFechaNaHoraEParaComOContexto(t *testing.T) {
	e := newEnv()
	e.store.add("x", "ana", 5000, StatusApproved, ptr(t0))
	*e.now = fim
	c, cancel := context.WithCancel(ctx)
	done := make(chan struct{})
	go func() { e.svc.Run(c); close(done) }()
	deadline := time.Now().Add(time.Second)
	closed := func() bool { at, _ := e.store.ClosedAt(ctx, CampaignKey); return at != nil }
	for !closed() && time.Now().Before(deadline) {
		time.Sleep(5 * time.Millisecond)
	}
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("Run não parou com o contexto")
	}
	if !closed() {
		t.Fatal("Run não fechou a campanha vencida")
	}
}

func TestFechamentoEsperaSeAReconferenciaFalha(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 1000, StatusApproved, ptr(t0))
	e.store.add("late", "ana", 5000, StatusPending, nil)
	e.store.donations["late"].CreatedAt = fim.Add(-10 * time.Minute) // o MP não responde sobre ele
	if err := e.svc.closeIfDue(ctx, fim); err == nil {
		t.Fatal("fechou sem conseguir conferir um Pix pendente")
	}
	if at, _ := e.store.ClosedAt(ctx, CampaignKey); at != nil || len(e.badge.calls) != 0 {
		t.Fatalf("closed = %v, badge = %v", at, e.badge.calls)
	}
}

func TestDisputaDepoisDeFecharTiraEDevolveABadge(t *testing.T) {
	e := newEnv()
	for i := 1; i <= 11; i++ {
		id := fmt.Sprintf("u%02d", i)
		e.store.users[id] = fakeUser{email: id + "@x.com", name: id}
		e.store.add("d"+id, id, 10000-i*100, StatusApproved, ptr(t0))
	}
	_ = e.svc.closeIfDue(ctx, fim)
	e.prov.payments["ORD-du01"] = ProviderPayment{ID: "ORD-du01", Status: StatusDisputed}
	_ = e.svc.Sync(ctx, "ORD-du01")
	if e.badge.held[0] != "u02" || e.badge.held[9] != "u11" {
		t.Fatalf("em disputa: top = %v", e.badge.held)
	}
	e.prov.payments["ORD-du01"] = ProviderPayment{ID: "ORD-du01", Status: StatusApproved}
	_ = e.svc.Sync(ctx, "ORD-du01")
	if e.badge.held[0] != "u01" || e.badge.held[9] != "u10" {
		t.Fatalf("disputa derrubada: top = %v", e.badge.held)
	}
}

// AbacatePay não diz quando foi pago: Pix achado pago na reconferência do
// fechamento conta como pago no prazo.
func TestFechamentoContaPixSemDataPagoNaReconferencia(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 1000, StatusApproved, ptr(t0))
	e.store.add("late", "ana", 5000, StatusPending, nil)
	e.store.donations["late"].CreatedAt = fim.Add(-10 * time.Minute)
	e.prov.payments["ORD-late"] = ProviderPayment{ID: "ORD-late", Status: StatusApproved}
	if err := e.svc.closeIfDue(ctx, fim.Add(40*time.Second)); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(e.badge.held, []string{"ana", "bia"}) {
		t.Fatalf("top = %v, want ana na frente", e.badge.held)
	}
}
