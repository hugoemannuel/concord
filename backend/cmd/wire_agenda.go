package main

import (
	"gin-quickstart/backend/internal/agenda"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/push"

	"github.com/gin-gonic/gin"
)

// wireAgenda: mensagens agendadas e lembretes de mensagem (ADR 0116). Vem
// por último: o varredor já começa enviando, e precisa do chat inteiro montado
// (push, comandos do Maestro).
func (a *app) wireAgenda() {
	store := agenda.NewRepository(a.db)
	messages := message.MessageRepository(a.db)
	pusher := agendaPusher{a.pushNotifier}
	scheduled := agenda.NewScheduledService(agenda.ScheduledDeps{
		Store:  store,
		Sender: message.NewRoomSender(a.messageService, message.NewForwardRooms(a.roomAccess, a.permissionService, a.permissionService), a.messageHandler.RunCommand),
		Sent:   messages,
		Rooms:  a.roomAccess,
		Pub:    a.hub,
		Push:   pusher,
	})
	reminders := agenda.NewReminderService(agenda.ReminderDeps{
		Store: store, Messages: message.NewFavoriteService(messages, a.roomAccess), Pub: a.hub, Push: pusher,
		Ages: push.ViewAccess{Perms: a.permissionService},
	})
	go agenda.NewSweeper(scheduled, reminders, store).Run(a.ctx, agenda.SweepEvery)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		agenda.Routes(api, agenda.NewHandler(scheduled, reminders), a.authMiddleware)
	})
}

// agendaPusher: os avisos da agenda pelo notificador de push.
type agendaPusher struct{ notifier *push.Notifier }

func (p agendaPusher) Push(n agenda.Notice) { p.notifier.Direct(n.UserID, n.Title, n.Body, n.Data) }
