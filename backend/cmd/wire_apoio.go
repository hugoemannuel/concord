package main

import (
	"context"
	"os"
	"strings"

	"gin-quickstart/backend/internal/apoio"
	"gin-quickstart/backend/internal/platform/mercadopago"

	"github.com/gin-gonic/gin"
)

// wireApoio: campanha de apoio por Pix (internal/apoio, ADR 0078). Fica
// aberta até APOIO_ATE (data com fuso) com MP_ACCESS_TOKEN definido; o
// webhook do Mercado Pago só vale com MP_WEBHOOK_SECRET. No fechamento, o
// top 10 ganha a badge Coração da Salinha (badges) e o Salinha Bot avisa.
// Depois de fechada, GET /api/apoio segue mostrando o top 10 final mesmo sem
// as variáveis.
func (a *app) wireApoio(badges apoio.BadgeSetter) {
	repo := apoio.NewRepository(a.db)
	var provider apoio.PixProvider
	if p := apoioProvider(os.Getenv("MP_ACCESS_TOKEN")); p != nil {
		provider = p
	}
	service := apoio.NewService(repo, a.hub, provider, envTime("APOIO_ATE", os.Getenv("APOIO_ATE")), envList("TECH_TEAM_USER_IDS")).
		WithNotifier(salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}).
		WithBadge(badges)
	go service.Run(a.ctx)
	handler := apoio.NewHandler(service, strings.TrimSpace(os.Getenv("MP_WEBHOOK_SECRET")))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		apoio.Routes(api, handler, a.authMiddleware)
	})
}

// apoioProvider: nil sem token (dá para ver a campanha, não para doar).
func apoioProvider(token string) *mpProvider {
	token = strings.TrimSpace(token)
	if token == "" {
		return nil
	}
	return &mpProvider{client: mercadopago.New(token)}
}

// mpProvider adapta o cliente do Mercado Pago ao PixProvider do apoio.
type mpProvider struct {
	client *mercadopago.Client
}

func (p mpProvider) CreateCharge(ctx context.Context, in apoio.ChargeRequest) (apoio.ChargeResult, error) {
	c, err := p.client.CreatePix(ctx, mercadopago.PixRequest{
		AmountCents: in.AmountCents, Description: "Apoio à Salinha", ExternalRef: in.ExternalRef,
		PayerEmail: in.PayerEmail, IdempotencyKey: in.ExternalRef,
	})
	return apoio.ChargeResult{PaymentID: c.PaymentID, QRCode: c.QRCode, QRBase64: c.QRBase64}, err
}

func (p mpProvider) GetPayment(ctx context.Context, id string) (apoio.ProviderPayment, error) {
	pay, err := p.client.GetPayment(ctx, id)
	return apoio.ProviderPayment{ID: pay.ID, Status: apoio.MapStatus(pay.Status), ExternalRef: pay.ExternalRef, AmountCents: pay.AmountCents, ApprovedAt: pay.ApprovedAt}, err
}
