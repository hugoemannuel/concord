package apoio

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"
)

var ctx = context.Background()

func ptr(t time.Time) *time.Time { return &t }

func TestDonateRecusaForaDaFaixa(t *testing.T) {
	e := newEnv()
	for _, cents := range []int{199, 100001} {
		if _, err := e.svc.Donate(ctx, "ana", cents); !errors.Is(err, ErrInvalidAmount) {
			t.Errorf("%d: err = %v", cents, err)
		}
	}
	if len(e.prov.created) != 0 {
		t.Fatal("gerou Pix com valor inválido")
	}
}

func TestDonateRecusaContaNaoReal(t *testing.T) {
	e := newEnv()
	for _, b := range []string{BlockedBot, BlockedGuest, BlockedEmail} {
		e.store.users["x"] = fakeUser{blocked: b}
		if _, err := e.svc.Donate(ctx, "x", 2500); !errors.Is(err, ErrNotEligible) {
			t.Errorf("%s: err = %v", b, err)
		}
	}
}

func TestDonateGeraPixEGrava(t *testing.T) {
	e := newEnv()
	c, err := e.svc.Donate(ctx, "ana", 2500)
	if err != nil {
		t.Fatal(err)
	}
	if c.ID != "d1" || c.QRCode != "copia-d1" || c.Status != StatusPending || !c.ExpiresAt.Equal(t0.Add(ChargeTTL)) {
		t.Fatalf("charge = %+v", c)
	}
	req := e.prov.created[0]
	if req.ExternalRef != "d1" || req.AmountCents != 2500 {
		t.Fatalf("request = %+v", req)
	}
	if d, _ := e.store.Donation(ctx, "d1"); d.PaymentID != "ORD-d1" || d.UserID != "ana" {
		t.Fatalf("doação = %+v", d)
	}
}

func TestDonateLimiteDePendentes(t *testing.T) {
	e := newEnv()
	for i := 0; i < MaxPending; i++ {
		if _, err := e.svc.Donate(ctx, "ana", 500); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := e.svc.Donate(ctx, "ana", 500); !errors.Is(err, ErrTooManyPending) {
		t.Fatalf("err = %v", err)
	}
	*e.now = t0.Add(ChargeTTL + time.Second) // as pendentes expiraram
	if _, err := e.svc.Donate(ctx, "ana", 500); err != nil {
		t.Fatalf("depois de expirar: %v", err)
	}
}

func TestDonateCampanhaFechadaOuSemProvider(t *testing.T) {
	e := newEnv()
	*e.now = t0.Add(25 * time.Hour)
	if _, err := e.svc.Donate(ctx, "ana", 500); !errors.Is(err, ErrClosed) {
		t.Fatalf("depois do fim: %v", err)
	}
	e2 := newEnv()
	e2.svc.provider = nil
	if _, err := e2.svc.Donate(ctx, "ana", 500); !errors.Is(err, ErrDisabled) {
		t.Fatalf("sem provider: %v", err)
	}
}

func approve(e *env, id string, cents int, at time.Time) {
	e.prov.payments["ORD-"+id] = ProviderPayment{ID: "ORD-" + id, Status: StatusApproved, ExternalRef: id, AmountCents: cents, ApprovedAt: &at}
}

func TestSyncAprovaUmaVezSo(t *testing.T) {
	e := newEnv()
	if _, err := e.svc.Donate(ctx, "ana", 2500); err != nil {
		t.Fatal(err)
	}
	approve(e, "d1", 2500, t0.Add(time.Minute))
	for i := 0; i < 2; i++ {
		if err := e.svc.Sync(ctx, "ORD-d1"); err != nil {
			t.Fatal(err)
		}
	}
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusApproved || !d.PaidAt.Equal(t0.Add(time.Minute)) {
		t.Fatalf("doação = %+v", d)
	}
	if len(e.dm.dms["ana"]) != 1 || e.pub.count("apoio:update") != 1 || e.pub.count("apoio:paid") != 1 {
		t.Fatalf("dms = %v, eventos = %+v", e.dm.dms, e.pub.events)
	}
	if want := "Recebemos seu apoio de R$ 25,00. Obrigado por ajudar a Salinha a se tornar real! Você está em 1º na campanha."; e.dm.dms["ana"][0] != want {
		t.Fatalf("dm = %q", e.dm.dms["ana"][0])
	}
}

func TestSyncIgnoraValorDiferente(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	approve(e, "d1", 100, t0)
	if err := e.svc.Sync(ctx, "ORD-d1"); err != nil {
		t.Fatal(err)
	}
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusPending {
		t.Fatalf("aprovou com valor diferente: %+v", d)
	}
}

func TestSyncIgnoraReferenciaDesconhecida(t *testing.T) {
	e := newEnv()
	e.prov.payments["ORD-x"] = ProviderPayment{ID: "ORD-x", Status: StatusApproved, ExternalRef: "nao-existe", AmountCents: 500}
	if err := e.svc.Sync(ctx, "ORD-x"); err != nil {
		t.Fatalf("err = %v (referência desconhecida não deve virar erro de retentativa)", err)
	}
	if len(e.pub.events) != 0 {
		t.Fatal("publicou algo")
	}
}

func TestSyncIgnoraPaymentIDDeOutraDoacao(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	// Order de outra doação apontando para d1: o id da order não bate.
	e.prov.payments["ORD-forjada"] = ProviderPayment{ID: "ORD-forjada", Status: StatusApproved, ExternalRef: "d1", AmountCents: 2500, ApprovedAt: ptr(t0)}
	_ = e.svc.Sync(ctx, "ORD-forjada")
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusPending {
		t.Fatalf("aprovou order que não é a da doação: %+v", d)
	}
}

func TestSyncAprovaMesmoDepoisDeExpirarAqui(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	*e.now = t0.Add(31 * time.Minute)
	approve(e, "d1", 2500, t0.Add(31*time.Minute))
	_ = e.svc.Sync(ctx, "ORD-d1")
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusApproved {
		t.Fatalf("pago aos 31 min não contou: %+v", d)
	}
}

func TestSyncForaDeOrdemFicaNoStatusDoProvider(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusRefunded, ExternalRef: "d1", AmountCents: 2500}
	_ = e.svc.Sync(ctx, "ORD-d1") // chega o "approved" atrasado, mas o MP já diz refunded
	_ = e.svc.Sync(ctx, "ORD-d1")
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusRefunded {
		t.Fatalf("status = %s", d.Status)
	}
	if len(e.dm.dms["ana"]) != 0 {
		t.Fatal("agradeceu um Pix devolvido")
	}
}

func TestViewNaoExpoeValoresDosOutros(t *testing.T) {
	e := newEnv()
	e.store.add("x", "bia", 5000, StatusApproved, ptr(t0))
	e.store.add("y", "ana", 1000, StatusApproved, ptr(t0))
	v, err := e.svc.View(ctx, "ana")
	if err != nil {
		t.Fatal(err)
	}
	if len(v.Top) != 2 || v.Top[0].UserID != "bia" || v.Top[0].Position != 1 || v.MyPosition != 2 || v.MyTotalCents != 1000 {
		t.Fatalf("view = %+v", v)
	}
	if !v.Open || v.Closed || !v.CanDonate || v.Blocked != "" {
		t.Fatalf("flags = %+v", v)
	}
	raw := e.svc.updateEvent(v.Top)
	if strings.Contains(string(raw), "5000") || strings.Contains(string(raw), "cents") {
		t.Fatalf("evento com valor: %s", raw)
	}
}

func TestViewMostraMotivoDeNaoPoderApoiar(t *testing.T) {
	e := newEnv()
	e.store.users["c"] = fakeUser{blocked: BlockedEmail}
	v, _ := e.svc.View(ctx, "c")
	if v.CanDonate || v.Blocked != BlockedEmail || v.MyPosition != 0 {
		t.Fatalf("view = %+v", v)
	}
}

func TestViewSemCampanha(t *testing.T) {
	e := newEnv()
	e.svc.endsAt = nil
	if _, err := e.svc.View(ctx, "ana"); !errors.Is(err, ErrDisabled) {
		t.Fatalf("err = %v", err)
	}
}

func TestChargeDeOutraPessoaDa404(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	if _, err := e.svc.Charge(ctx, "bia", "d1"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("err = %v", err)
	}
}

func TestChargePendenteReconfereNoProvider(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	approve(e, "d1", 2500, t0.Add(time.Minute))
	c, err := e.svc.Charge(ctx, "ana", "d1")
	if err != nil || c.Status != StatusApproved || c.Position != 1 {
		t.Fatalf("charge = %+v, %v", c, err)
	}
}

func TestFormatBRL(t *testing.T) {
	for cents, want := range map[int]string{200: "R$ 2,00", 2550: "R$ 25,50", 100000: "R$ 1.000,00"} {
		if got := formatBRL(cents); got != want {
			t.Errorf("formatBRL(%d) = %q", cents, got)
		}
	}
}

func TestEstornadoNaoVoltaParaAprovado(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusRefunded, ExternalRef: "d1", AmountCents: 2500}
	_ = e.svc.Sync(ctx, "ORD-d1")
	approve(e, "d1", 2500, t0) // um Sync atrasado que leu "processed" antes do estorno
	_ = e.svc.Sync(ctx, "ORD-d1")
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusRefunded {
		t.Fatalf("status voltou para %s", d.Status)
	}
	if len(e.dm.dms["ana"]) != 0 {
		t.Fatalf("agradeceu um Pix devolvido: %v", e.dm.dms["ana"])
	}
}

func TestAprovadoNaoVoltaParaPendente(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	approve(e, "d1", 2500, t0)
	_ = e.svc.Sync(ctx, "ORD-d1")
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusPending, ExternalRef: "d1", AmountCents: 2500}
	_ = e.svc.Sync(ctx, "ORD-d1")
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusApproved {
		t.Fatalf("status voltou para %s", d.Status)
	}
}

func TestChargeNaoConsultaOProvedorSempre(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusPending, ExternalRef: "d1", AmountCents: 2500}
	for i := 0; i < 5; i++ {
		_, _ = e.svc.Charge(ctx, "ana", "d1")
	}
	if e.prov.gets != 1 {
		t.Fatalf("consultou o MP %d vezes em seguida", e.prov.gets)
	}
	*e.now = t0.Add(recheckEvery + time.Second)
	_, _ = e.svc.Charge(ctx, "ana", "d1")
	if e.prov.gets != 2 {
		t.Fatalf("depois do intervalo: %d consultas", e.prov.gets)
	}
}

// AbacatePay: a consulta só traz id e status (sem referência nem valor).
func TestSyncSemReferenciaNemValorAchaPeloIDDoPix(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusApproved}
	if err := e.svc.Sync(ctx, "ORD-d1"); err != nil {
		t.Fatal(err)
	}
	if d, _ := e.store.Donation(ctx, "d1"); d.Status != StatusApproved || d.PaidAt == nil {
		t.Fatalf("doação = %+v", d)
	}
}

func TestSyncDePixQueNaoEhNossoNaoFazNada(t *testing.T) {
	e := newEnv()
	e.prov.payments["pix_x"] = ProviderPayment{ID: "pix_x", Status: StatusApproved}
	if err := e.svc.Sync(ctx, "pix_x"); err != nil || len(e.pub.events) != 0 {
		t.Fatalf("err = %v, eventos = %v", err, e.pub.events)
	}
}

func TestDisputaTiraDoRankingEVolta(t *testing.T) {
	e := newEnv()
	_, _ = e.svc.Donate(ctx, "ana", 2500)
	approve(e, "d1", 2500, t0)
	_ = e.svc.Sync(ctx, "ORD-d1")
	e.prov.payments["ORD-d1"] = ProviderPayment{ID: "ORD-d1", Status: StatusDisputed}
	_ = e.svc.Sync(ctx, "ORD-d1")
	if v, _ := e.svc.View(ctx, "ana"); v.MyPosition != 0 || v.MyTotalCents != 0 {
		t.Fatalf("em disputa ainda conta: %+v", v)
	}
	approve(e, "d1", 2500, t0) // disputa derrubada: volta a PAID
	_ = e.svc.Sync(ctx, "ORD-d1")
	if v, _ := e.svc.View(ctx, "ana"); v.MyPosition != 1 || v.MyTotalCents != 2500 {
		t.Fatalf("não voltou ao ranking: %+v", v)
	}
	if len(e.dm.dms["ana"]) != 1 {
		t.Fatalf("agradeceu de novo ao voltar da disputa: %v", e.dm.dms["ana"])
	}
}
