package abacatepay

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const testKey = "abc_dev_chave-de-teste"

func TestCreatePixMandaCamposEDevolveQR(t *testing.T) {
	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/v2/transparents/create" {
			t.Errorf("rota = %s %s", r.Method, r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer "+testKey {
			t.Errorf("Authorization = %q", r.Header.Get("Authorization"))
		}
		_ = json.NewDecoder(r.Body).Decode(&got)
		_, _ = w.Write([]byte(`{"success":true,"data":{"id":"pix_char_1","amount":2500,"status":"PENDING","brCode":"000201abc","brCodeBase64":"data:image/png;base64,iVBOR"},"error":null}`))
	}))
	defer srv.Close()

	c, err := NewWithBase(testKey, srv.URL, srv.Client()).CreatePix(context.Background(), PixRequest{AmountCents: 2500, Description: "Apoio à Salinha", ExternalID: "doacao-1", ExpiresInSeconds: 1800})
	if err != nil {
		t.Fatal(err)
	}
	if c != (PixCharge{ID: "pix_char_1", BrCode: "000201abc", PNGBase64: "iVBOR"}) {
		t.Fatalf("charge = %+v", c)
	}
	data := got["data"].(map[string]any)
	if got["method"] != "PIX" || data["amount"] != 2500.0 || data["expiresIn"] != 1800.0 || data["externalId"] != "doacao-1" || data["description"] != "Apoio à Salinha" {
		t.Fatalf("corpo = %v", got)
	}
	if _, ok := data["customer"]; ok {
		t.Fatal("não deve mandar dados de quem paga")
	}
}

func TestStatusConsultaACobranca(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v2/transparents/check" || r.URL.Query().Get("id") != "pix_char_1" {
			t.Errorf("rota = %s?%s", r.URL.Path, r.URL.RawQuery)
		}
		_, _ = w.Write([]byte(`{"success":true,"data":{"id":"pix_char_1","status":"PAID","expiresAt":"2026-12-03T01:03:39.252Z"},"error":null}`))
	}))
	defer srv.Close()
	st, err := NewWithBase(testKey, srv.URL, srv.Client()).Status(context.Background(), "pix_char_1")
	if err != nil || st != "PAID" {
		t.Fatalf("status = %q, %v", st, err)
	}
}

func TestErroDaAPINaoVazaChave(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"success":false,"data":null,"error":"invalid key"}`))
	}))
	defer srv.Close()
	_, err := NewWithBase(testKey, srv.URL, srv.Client()).Status(context.Background(), "x")
	if err == nil || strings.Contains(err.Error(), testKey) || !strings.Contains(err.Error(), "401") {
		t.Fatalf("err = %v", err)
	}
}

func TestErroNoCorpoCom200(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"success":false,"data":null,"error":"amount too low"}`))
	}))
	defer srv.Close()
	if _, err := NewWithBase(testKey, srv.URL, srv.Client()).Status(context.Background(), "x"); err == nil || !strings.Contains(err.Error(), "amount too low") {
		t.Fatalf("err = %v", err)
	}
}
