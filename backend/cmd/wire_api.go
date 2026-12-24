package main

import (
	"context"

	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/botapp"
)

// wireAPI: as credenciais da API pública (bot, pessoal e OAuth) e a porta delas
// no middleware de auth. O que cada uma abre está em internal/apiaccess.
func (a *app) wireAPI() {
	a.apiCredentials = apicredential.NewService(apicredential.NewRepository(a.db))
	a.botAccess = botapp.NewAccess(botapp.NewRepository(a.db))
	a.authService.SetAPIGate(apiaccess.NewGate(a.apiCredentials, botReader{a}))
	a.authService.SetCredentialCheck(a.apiCredentials.Alive)
	// Suspendeu, encerrou as sessões ou trocou a senha: vale para os tokens na hora.
	a.authService.OnSessionsRevoked(a.apiCredentials.Forget)
	go a.apiCredentials.RunCleanup(a.ctx, apicredential.CleanupInterval)
}

// botReader diz à porta da API se o bot lê as mensagens do servidor da rota.
type botReader struct{ a *app }

func (r botReader) ReadsServer(ctx context.Context, botID, serverID string) (bool, error) {
	return r.a.botAccess.Reads(ctx, botID, serverID)
}

func (r botReader) ReadsChannel(ctx context.Context, botID, channelID string) (bool, error) {
	serverID, err := r.a.permissionService.ChannelServerID(ctx, channelID)
	if err != nil {
		return false, err
	}
	return r.a.botAccess.Reads(ctx, botID, serverID)
}
