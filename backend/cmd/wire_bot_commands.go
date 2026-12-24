package main

import (
	"context"
	"log"
	"net/netip"
	"os"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/linkpreview"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// wireBotCommands: os comandos com barra e as interações (botões, listas e modais)
// dos bots. Depende do gateway (wireBotEvents) e do richSender. O motor do bot sem
// código entra por a.interactions.SetEngine e a.botCommands.SetRules.
func (a *app) wireBotCommands() {
	bots := botapp.NewRepository(a.db)
	rooms := message.NewForwardRooms(a.roomAccess, a.permissionService, a.permissionService)
	client := interactionsClient(os.Getenv("INTERACTIONS_TEST_ADDR"))
	a.botCommands = botcommand.NewService(botcommand.NewRepository(a.db), rooms, a.permissionService, a.conversationRepository)
	a.interactions = interaction.NewService(a.ctx, interaction.Deps{
		Commands: a.botCommands, Rooms: rooms, Perms: a.permissionService, Conversations: a.conversationRepository,
		Members: server.ServerRepository(a.db), Users: a.userService, Messages: message.MessageRepository(a.db),
		Sender: botMessages{a.richSender, a.messageService}, Bots: bots, Apps: a.hub, Gateway: a.botGateway, Bus: a.bus, HTTP: client,
	})
	a.bots.SetURLCheck(interaction.NewURLChecker(bots, client).Check)
	// Token trocado, bot apagado ou suspenso: as interações em aberto caem junto.
	a.apiCredentials.OnRevoked(a.interactions.DropBot)

	commands := botcommand.NewHandler(a.botCommands, a.bots)
	handler := interaction.NewHandler(a.interactions)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		botcommand.Routes(api, commands, a.authMiddleware)
		interaction.Routes(api, handler, a.authMiddleware)
	})
}

// interactionsClient: o cliente que só fala com endereços da internet. testAddr
// (INTERACTIONS_TEST_ADDR, ex.: 127.0.0.1:9911) libera um endereço da própria
// máquina, para o scripts/bot-fumaca.mjs. Nunca use em produção.
func interactionsClient(testAddr string) *linkpreview.SafeClient {
	if testAddr == "" {
		return linkpreview.NewSafeClient()
	}
	local, err := netip.ParseAddrPort(testAddr)
	must(err, "INTERACTIONS_TEST_ADDR")
	log.Printf("[interaction] INTERACTIONS_TEST_ADDR libera %s: só para testes", local)
	return linkpreview.NewSafeClientWithLocal(local)
}

// botMessages publica, edita e apaga em nome de um bot.
type botMessages struct {
	*message.RichSender
	messages *message.Service
}

func (m botMessages) Delete(ctx context.Context, room message.Room, messageID, authorID string) error {
	if room.ChannelID != "" {
		return m.messages.DeleteChannelMessage(ctx, room.ChannelID, messageID, authorID)
	}
	return m.messages.DeleteConversationMessage(ctx, room.ConversationID, messageID, authorID)
}

// restartNotice: quanto se espera o aviso de reinício sair pelos WebSockets.
const restartNotice = 100 * time.Millisecond

// stopInteractions avisa quem esperava um bot, antes de os WebSockets fecharem.
func (a *app) stopInteractions() {
	if a.interactions.Shutdown() > 0 {
		time.Sleep(restartNotice)
	}
}
