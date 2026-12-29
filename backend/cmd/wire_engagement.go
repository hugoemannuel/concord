package main

import (
	"context"
	"path/filepath"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/birthday"
	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/level"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/notifysettings"
	"gin-quickstart/backend/internal/proposal"
	"gin-quickstart/backend/internal/relationship"

	"github.com/gin-gonic/gin"
)

// wireEngagement: aniversários, níveis, badges, propostas e preferências de
// notificação, com os jobs de fundo de cada um (changelog: wire_changelog.go).
// Devolve o serviço de badges para as áreas montadas depois (votação do nome).
func (a *app) wireEngagement() *badge.Service {
	// Aniversários (mensagem do servidor às 9h + modal para o aniversariante)
	birthdayService := birthday.BirthdayService(birthday.BirthdayRepository(a.db), a.messageService)
	birthdayHandler := birthday.BirthdayHandler(birthdayService)
	go birthdayService.Run(context.Background())

	// Level (XP por tempo em call, sem mute e sem estar AFK; os eventos de
	// XP multiplicam por cima do buff da call; Run sobe depois dos badges,
	// com o bônus de Natal ligado)
	levelRepository := level.LevelRepository(a.db)
	xpEvents := a.wireXPEvents()
	realAccounts := badge.NewRealAccountCache(badge.BadgeRepository(a.db))
	levelService := level.LevelService(levelRepository, a.hub, a.callAFK).WithEvents(xpEvents).
		// XP de voz só com outra conta real ouvindo (o cache é só do tick do XP).
		WithRealListeners(a.callAFK, realAccounts)
	chatXP := level.NewChatXP(levelRepository, a.hub).
		WithRealAccounts(realAccounts).
		WithEvents(xpEvents)
	if a.chatXPTap != nil {
		a.chatXPTap.Attach(chatXP)
	}
	levelHandler := level.LevelHandler(levelService)
	rankingService := level.RankingServiceFor(levelRepository, relationship.NewRepository(a.db))
	a.rankListeners.Add(rankingService.Forget)
	rankingHandler := level.LevelRankingHandler(rankingService)

	// Propostas (kanban com votação de 7 dias; aprovadas viram issue no GitHub)
	issueCreator := newIssueCreator()
	techIDs := envList("TECH_TEAM_USER_IDS")
	// Imagens das propostas numa subpasta que a limpeza dos anexos não varre.
	proposalImages := mustStore(filepath.Join(a.uploadsDir, proposal.ImagesDir), "proposal images dir")
	// Badges do perfil (tempo transmitindo, madrugada, maior call... somados
	// olhando as chamadas; o resto vem dos contadores do banco)
	// Horas de Coruja/Madrugador em Brasília (nil), não no relógio da VPS. No
	// desligamento grava o que estava na memória antes de fechar o banco.
	// Tempo em call de quem está AFK não conta (a.callAFK filtra).
	badgeService := badge.BadgeService(badge.BadgeRepository(a.db), a.hub, a.callAFK, a.hub, nil)
	badgeHandler := badge.BadgeHandler(badgeService)
	a.wireBadgeEvents(badgeService)
	// Amizade aceita já reavalia o badge Amigos das duas pessoas.
	a.friendAccepted.OnAccepted(badgeService.Refresh)
	// Presentes de Natal: o último nível do badge soma +1x ao evento de XP no 25/12.
	natalBonus := a.wireNatal(badgeService)
	levelService.WithPersonalBonus(natalBonus)
	chatXP.WithPersonalBonus(natalBonus)
	go levelService.Run(a.ctx)

	// Card novo no quadro já reavalia o badge Contribuinte de quem criou.
	proposalService := proposal.ProposalService(proposal.ProposalRepository(a.db), a.hub, issueCreator, proposalImages, techIDs).
		WithNotifier(salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}).
		WithBadges(badgeService)
	proposalHandler := proposal.ProposalHandler(proposalService, proposalImages, a.uploadSpace)
	go proposalService.Run(a.ctx)
	notifySettingsHandler := notifysettings.NotifySettingsHandler(
		notifysettings.NotifySettingsService(notifysettings.NotifySettingsRepository(a.db), a.permissionService, a.hub),
	)
	a.badgeDone = make(chan struct{})
	go func() {
		defer close(a.badgeDone)
		badgeService.Run(a.ctx)
	}()

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		level.LevelRoutes(api, levelHandler, rankingHandler, a.authMiddleware)
		badge.BadgeRoutes(api, badgeHandler, a.authMiddleware)
		notifysettings.Routes(api, notifySettingsHandler, a.authMiddleware)
		proposal.ProposalRoutes(api, proposalHandler, a.authMiddleware)
		birthday.BirthdayRoutes(api, birthdayHandler, a.authMiddleware)
	})
	return badgeService
}

// salinhaBotNotifier: o Salinha Bot escreve na DM de quem sugeriu o card
// (abre a DM sem as regras de amizade; a conversa é só leitura para a pessoa).
type salinhaBotNotifier struct {
	conversations *conversation.Service
	messages      *message.Service
}

func (n salinhaBotNotifier) Notify(ctx context.Context, userID, text string) error {
	conv, err := n.conversations.GetOrCreateBotDM(ctx, bot.SalinhaBotID, userID)
	if err != nil {
		return err
	}
	_, err = n.messages.Post(ctx, message.NewMessage{Room: message.Room{ConversationID: conv.ID}, AuthorID: bot.SalinhaBotID, Content: text})
	return err
}
