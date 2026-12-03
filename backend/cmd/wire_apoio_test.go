package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apoio"
	"gin-quickstart/backend/internal/platform/mercadopago"
)

func TestApoioProviderSemTokenDesliga(t *testing.T) {
	if apoioProvider("") != nil || apoioProvider("  ") != nil {
		t.Fatal("sem MP_ACCESS_TOKEN não pode haver provedor")
	}
	if apoioProvider("APP_USR-x") == nil {
		t.Fatal("com token devia ligar")
	}
}

func TestMPProviderConverteOsTipos(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			_, _ = w.Write([]byte(`{"id":"ORD1","transactions":{"payments":[{"payment_method":{"qr_code":"copia","qr_code_base64":"b64"}}]}}`))
			return
		}
		_, _ = w.Write([]byte(`{"id":"ORD1","status":"processed","external_reference":"d1","total_amount":"25.00","last_updated_date":"2026-12-02T10:00:00.000-03:00"}`))
	}))
	defer srv.Close()
	p := mpProvider{client: mercadopago.NewWithBase("tok", srv.URL, srv.Client())}
	res, err := p.CreateCharge(context.Background(), apoio.ChargeRequest{AmountCents: 2500, ExternalRef: "d1", PayerEmail: "a@b.com", ExpiresAt: time.Now()})
	if err != nil || res != (apoio.ChargeResult{PaymentID: "ORD1", QRCode: "copia", QRBase64: "b64"}) {
		t.Fatalf("res = %+v, %v", res, err)
	}
	pay, err := p.GetPayment(context.Background(), "ORD1")
	if err != nil || pay.ID != "ORD1" || pay.Status != apoio.StatusApproved || pay.ExternalRef != "d1" || pay.AmountCents != 2500 || pay.ApprovedAt == nil {
		t.Fatalf("pay = %+v, %v", pay, err)
	}
}
