package main

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/music"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
)

// wireMusic: Maestro (bot de música), um player LiveKit por canal de voz.
func (a *app) wireMusic() {
	a.musicManager = music.NewManager(music.ConfigFromEnv(a.liveKitPort), music.ManagerDeps{
		Locate: func(userID string) (music.Location, bool) {
			l, ok := a.callService.VoiceLocationOf(userID)
			return music.Location{CallID: l.CallID, ChannelID: l.ChannelID, ServerID: l.ServerID}, ok
		},
		Humans:          a.callService.ParticipantIDs,
		Listeners:       a.callListeners,
		IsMember:        a.isServerMember,
		CanViewChannel:  a.canListServerChannel,
		BotEnabled:      func(ctx context.Context, serverID string) bool { return a.isServerMember(ctx, serverID, bot.UserID) },
		ChannelName:     a.channelName,
		User:            a.musicUser,
		PostPublic:      a.postMusicMessage,
		SendToUser:      a.hub.SendToUser,
		BroadcastToCall: a.hub.BroadcastToCall,
		BroadcastToRoom: a.hub.BroadcastToRoom,
		Tokens:          a.liveKitTokens,
		Sessions:        music.NewSessionRepository(a.db),
	})
	a.callService.OnParticipantLeft(a.musicManager.OnParticipantLeft)
	a.callService.OnCallEnded(a.musicManager.OnCallEnded)
	a.serverService.OnMusicBotDisabled(a.musicManager.CloseServer)
	a.messageHandler.SetCommandHandler(a.musicManager)
	a.wireMusicCommands()
	a.wireMusicLinks()

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		bot.AvatarRoutes(api)
		music.Routes(api, music.NewHandler(a.musicManager, a.authService), a.authMiddleware)
	})
}

// wireMusicSessions: o Maestro volta sozinho aos canais depois de o servidor
// reiniciar (docs/adr/0019-maestro-retoma-apos-reinicio.md). Roda depois de
// wireCalls (as calls já estão recarregadas); no desligamento grava onde cada
// player estava e o processo espera junto com os badges, antes de o banco fechar.
func (a *app) wireMusicSessions() {
	before := a.badgeDone
	done := make(chan struct{})
	go func() {
		defer close(done)
		a.musicManager.RunSessions(a.ctx)
		if before != nil {
			<-before
		}
	}()
	a.badgeDone = done
}

// callListeners: quem está ouvindo (não surdo) na call, pela mesma foto que
// os badges de call usam (call.CallSnapshot.Listeners).
func (a *app) callListeners(callID string) []string {
	for _, snap := range a.callService.CallSnapshots() {
		if snap.CallID == callID {
			return snap.Listeners
		}
	}
	return nil
}

func (a *app) isServerMember(ctx context.Context, serverID, userID string) bool {
	ok, err := a.permissionService.IsMember(ctx, serverID, userID)
	return err == nil && ok
}

func (a *app) canListServerChannel(ctx context.Context, serverID, channelID, userID string) bool {
	snap, err := a.permissionService.Snapshot(ctx, serverID)
	if err != nil {
		return false
	}
	return snap.CanList(channelID, userID)
}

func (a *app) channelName(ctx context.Context, channelID string) string {
	ch, err := a.channelService.FindByID(ctx, channelID)
	if err != nil {
		return ""
	}
	return ch.Name
}

func (a *app) musicUser(ctx context.Context, userID string) (music.UserRef, error) {
	u, err := a.userService.FindByID(ctx, userID)
	if err != nil {
		return music.UserRef{}, err
	}
	return music.UserRef{ID: u.ID, Username: u.Username, DisplayName: u.DisplayName, AvatarURL: u.AvatarURL}, nil
}

// postMusicMessage posta uma mensagem pública do Maestro (ver musicMessageChannel).
func (a *app) postMusicMessage(ctx context.Context, textChannelID, content string) error {
	target, err := musicMessageChannel(ctx, a.channelService, textChannelID)
	if err != nil || target == "" {
		return err
	}
	_, err = a.messageService.CreateSystemChannelMessage(ctx, target, bot.UserID, content, music.SystemKind)
	return err
}

// musicChannels: o que musicMessageChannel usa do serviço de canais.
type musicChannels interface {
	FindByID(ctx context.Context, id string) (*channel.Channel, error)
	SystemChannel(ctx context.Context, serverID string) (*channel.Channel, error)
}

// musicMessageChannel: as mensagens públicas do Maestro saem no canal "musica" do
// servidor; sem ele (dá para apagar, ADR 0141), no canal onde o comando foi dado.
// "" = esse também já foi apagado: a música segue e a mensagem não sai.
func musicMessageChannel(ctx context.Context, channels musicChannels, originID string) (string, error) {
	origin, err := channels.FindByID(ctx, originID)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if sys, err := channels.SystemChannel(ctx, origin.ServerID); err == nil {
		return sys.ID, nil
	}
	return origin.ID, nil
}
