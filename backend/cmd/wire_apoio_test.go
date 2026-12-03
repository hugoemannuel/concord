package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apoio"
	"gin-quickstart/backend/internal/platform/abacatepay"
)

func TestEscolheOProvedorPeloEnv(t *testing.T) {
	if pickApoioProvider(" ") != nil {
		t.Fatal("sem chave não pode haver provedor")
	}
	if _, ok := pickApoioProvider("abc_dev_x").(abacateProvider); !ok {
		t.Fatal("com ABACATEPAY_API_KEY devia usar a AbacatePay")
	}
}

func TestStatusDaAbacatePay(t *testing.T) {
	cases := map[string]string{
		"PAID": apoio.StatusApproved, "APPROVED": apoio.StatusApproved, "REFUNDED": apoio.StatusRefunded,
		"UNDER_DISPUTE": apoio.StatusDisputed, "EXPIRED": apoio.StatusExpired, "CANCELLED": apoio.StatusExpired,
		"FAILED": apoio.StatusExpired, "PENDING": apoio.StatusPending, "REDEEMED": apoio.StatusPending,
	}
	for in, want := range cases {
		if got := abacateStatus(in); got != want {
			t.Errorf("abacateStatus(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestAbacateProviderConverteOsTipos(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			_, _ = w.Write([]byte(`{"success":true,"data":{"id":"pix_char_1","brCode":"000201","brCodeBase64":"data:image/png;base64,iVBOR"}}`))
			return
		}
		_, _ = w.Write([]byte(`{"success":true,"data":{"id":"pix_char_1","status":"PAID"}}`))
	}))
	defer srv.Close()
	p := abacateProvider{client: abacatepay.NewWithBase("abc_dev_x", srv.URL, srv.Client())}
	res, err := p.CreateCharge(context.Background(), apoio.ChargeRequest{AmountCents: 2500, ExternalRef: "d1", ExpiresAt: time.Now().Add(apoio.ChargeTTL)})
	if err != nil || res != (apoio.ChargeResult{PaymentID: "pix_char_1", QRCode: "000201", QRBase64: "iVBOR"}) {
		t.Fatalf("res = %+v, %v", res, err)
	}
	pay, err := p.GetPayment(context.Background(), "pix_char_1")
	if err != nil || pay.ID != "pix_char_1" || pay.Status != apoio.StatusApproved || pay.ExternalRef != "" || pay.AmountCents != 0 {
		t.Fatalf("pay = %+v, %v", pay, err)
	}
}
