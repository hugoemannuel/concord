package main

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/readybot"
)

// wireReadyBots: os bots prontos da Salinha (vitrine e servidor oficial). Vem depois de
// startBotRules: as regras deles são salvas pelo mesmo caminho das outras.
func (a *app) wireReadyBots() {
	a.readyBots = readybot.NewService(readybot.Deps{
		Store: readybot.NewRepository(a.db), Bots: a.bots, Rules: a.botRulesService, Installer: a.botInstaller,
		Listings: botapp.NewListings(a.bots, botapp.NewRepository(a.db)),
	})
}

// readyBotsTimeout: criar um bot são poucas gravações; travou, tenta no próximo boot.
const readyBotsTimeout = 30 * time.Second

func (a *app) ensureReadyBots() {
	ctx, cancel := context.WithTimeout(a.ctx, readyBotsTimeout)
	defer cancel()
	a.readyBots.Ensure(ctx)
}
