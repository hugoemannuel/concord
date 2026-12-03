package main

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/apoio"
	"gin-quickstart/backend/internal/platform/abacatepay"
)

// pickApoioProvider: AbacatePay com ABACATEPAY_API_KEY; nil sem a chave (dá
// para ver a campanha, não para doar). ADR 0078.
func pickApoioProvider(abacateKey string) apoio.PixProvider {
	if key := strings.TrimSpace(abacateKey); key != "" {
		return abacateProvider{client: abacatepay.New(key)}
	}
	return nil
}

// abacateProvider adapta o cliente da AbacatePay. A consulta só traz o
// status: a doação é achada pelo id do Pix gravado (apoio.Sync).
type abacateProvider struct {
	client *abacatepay.Client
}

func (p abacateProvider) CreateCharge(ctx context.Context, in apoio.ChargeRequest) (apoio.ChargeResult, error) {
	c, err := p.client.CreatePix(ctx, abacatepay.PixRequest{
		AmountCents: in.AmountCents, Description: "Apoio a Salinha", ExternalID: in.ExternalRef,
		ExpiresInSeconds: int(apoio.ChargeTTL.Seconds()),
	})
	return apoio.ChargeResult{PaymentID: c.ID, QRCode: c.BrCode, QRBase64: c.PNGBase64}, err
}

func (p abacateProvider) GetPayment(ctx context.Context, id string) (apoio.ProviderPayment, error) {
	status, err := p.client.Status(ctx, id)
	return apoio.ProviderPayment{ID: id, Status: abacateStatus(status)}, err
}

// abacateStatus traduz o status da AbacatePay; o desconhecido fica pendente
// (e o status da doação só avança, então não desfaz nada).
func abacateStatus(s string) string {
	switch s {
	case "PAID", "APPROVED":
		return apoio.StatusApproved
	case "REFUNDED":
		return apoio.StatusRefunded
	case "UNDER_DISPUTE":
		return apoio.StatusDisputed
	case "EXPIRED", "CANCELLED", "FAILED":
		return apoio.StatusExpired
	}
	return apoio.StatusPending
}
