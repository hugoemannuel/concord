package main

import (
	"gin-quickstart/backend/internal/apiaccess"
	"gin-quickstart/backend/internal/apicredential"
)

// wireAPI: as credenciais da API pública (bot, pessoal e OAuth) e a porta delas
// no middleware de auth. O que cada uma abre está em internal/apiaccess.
func (a *app) wireAPI() {
	a.apiCredentials = apicredential.NewService(apicredential.NewRepository(a.db))
	a.authService.SetAPIGate(apiaccess.NewGate(a.apiCredentials))
	// Suspendeu, encerrou as sessões ou trocou a senha: vale para os tokens na hora.
	a.authService.OnSessionsRevoked(a.apiCredentials.Forget)
	go a.apiCredentials.RunCleanup(a.ctx, apicredential.CleanupInterval)
}
