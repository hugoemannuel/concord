package main

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"time"

	"gin-quickstart/backend/internal/auth"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/gifs"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/push"
	"gin-quickstart/backend/internal/relationship"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/soundboard"
	"gin-quickstart/backend/internal/sticker"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// wireChat: mensagens, anexos, busca, soundboard, figurinhas, GIFs e perfil
// (tudo que grava arquivo em UPLOADS_DIR).
func (a *app) wireChat() {
	// Mídia do chat (arquivos no disco, fora do binário e do deploy)
	a.uploadsDir = envOr("UPLOADS_DIR", "uploads")
	uploads := mustStore(a.uploadsDir, "uploads dir")

	messageRepository := message.MessageRepository(a.db)
	messageEvents := a.trackTopics(push.WrapMessages(a.hub, a.pushTap))
	a.messageService = message.MessageService(messageRepository, messageEvents, a.cachedChannels(), a.conversationRepository, uploads, a.permissionService)
	a.messageService.SetAudit(a.audit)
	a.messageService.SetRoleSource(a.permissionService)
	// Aviso no canal quando o prazo das mensagens temporárias muda.
	a.channelService.SetNoticePoster(a.messageService, conversation.ActorNameFrom(a.userService))
	slowmode := a.wireSlowmode()
	a.messageService.SetSlowmode(slowmode)
	// Limpeza horária de arquivos sem dono (cascatas e uploads abandonados).
	go message.NewJanitor(messageRepository, uploads).Run(a.ctx, time.Hour)
	// Varredura por minuto das mensagens temporárias vencidas e das mídias de visualização única antigas.
	go message.NewExpirySweeper(messageRepository, a.conversationRepository, a.cachedChannels(), uploads, messageEvents).Run(a.ctx, time.Minute)
	a.messageHandler = message.MessageHandler(a.messageService, a.channelService, a.conversationService, a.friendshipService, a.permissionService)
	a.uploadSpace = media.NewSpace(a.uploadsDir, media.ReserveFromEnv(os.Getenv("UPLOADS_MIN_FREE_GB")))
	a.roomAccess = message.NewServiceRoomAccess(a.channelService, a.permissionService, a.conversationService, a.friendshipService)
	viewOnce := message.NewViewOnceService(messageRepository, a.conversationRepository)
	viewOnce.SetChannels(a.channelService, a.permissionService)
	viewOnce.SetOpen(message.ViewOnceOpenDeps{Repo: messageRepository, Access: a.roomAccess, Tokens: a.authService, Publisher: messageEvents, Channels: a.cachedChannels()})
	a.messageHandler.SetViewOnce(viewOnce)
	attachmentHandler := message.NewAttachmentHandler(messageRepository, uploads, a.uploadSpace, a.roomAccess, a.authService)
	searchHandler := message.NewSearchHandler(messageRepository, a.permissionService, a.roomAccess)
	suppressor := message.NewEmbedSuppressor(messageRepository, messageEvents, a.cachedChannels(), a.conversationRepository)
	suppressHandler := message.NewSuppressEmbedsHandler(suppressor, a.permissionService, a.roomAccess)
	favoriteHandler := message.NewFavoriteHandler(message.NewFavoriteService(messageRepository, a.roomAccess))
	a.wireTTS(messageRepository, slowmode)
	a.wireTopics(slowmode, messageRepository, uploads)
	a.wireForward(messageRepository, uploads, messageEvents, slowmode)
	a.wirePollImages(messageRepository)
	a.wireEmojis()

	a.serverService.OnMemberJoined(func(ctx context.Context, serverID string, member server.ServerMember) {
		welcomeMember(ctx, a.channelService, a.messageService, serverID, member)
	})

	// Mesa de áudio (Soundboard) compartilhada por servidor
	soundboardUploads := mustStore(filepath.Join(a.uploadsDir, "soundboard"), "soundboard uploads dir")
	a.soundboardRepository = soundboard.NewRepository(a.db)
	soundboardHandler := soundboard.NewHandler(a.soundboardRepository, soundboardUploads, a.uploadSpace, a.permissionService, a.permissionService, a.authService, a.hub)
	soundboardHandler.SetAudit(a.audit)
	soundboardHandler.SetVisitors(appVisitors{a})

	// Figurinhas (Stickers) compartilhadas por servidor
	stickersUploads := mustStore(filepath.Join(a.uploadsDir, "stickers"), "stickers uploads dir")
	stickerRepository := sticker.NewRepository(a.db)
	stickerHandler := sticker.NewHandler(stickerRepository, stickersUploads, a.uploadSpace, a.permissionService, a.permissionService, a.hub)
	stickerHandler.SetAudit(a.audit)
	stickerFiles := sticker.NewFileHandler(stickerRepository, stickersUploads, a.permissionService, a.authService)
	a.wireExpressions()

	gifsHandler := gifs.NewHandler(gifs.Config{
		AppKey: os.Getenv("KLIPY_API_KEY"),
		Proxy:  os.Getenv("KLIPY_PROXY_SERVIDOR") == "1",
	})

	// Perfil (avatar/banner numa subpasta que a limpeza dos anexos não varre)
	profileMediaDir := filepath.Join(a.uploadsDir, user.ProfileMediaDir)
	profileMedia := mustStore(profileMediaDir, "profile media dir")
	profileStatic := mustStore(filepath.Join(profileMediaDir, "static"), "profile media dir")
	profileService := user.NewProfileService(a.userRepository, a.hub, relationship.NewRepository(a.db))
	a.profileHandler = user.NewProfileHandler(profileService, profileMedia, profileStatic, a.uploadSpace)
	a.wireSavedProfiles(profileService)
	a.wireAppSounds()
	a.wireAppThemes()
	entranceSounds := mustStore(filepath.Join(profileMediaDir, user.EntranceSound.Dir), "entrance sounds dir")
	entranceSoundHandler := user.NewEntranceSoundHandler(profileService, entranceSounds, a.uploadSpace)
	exitSounds := mustStore(filepath.Join(profileMediaDir, user.ExitSound.Dir), "exit sounds dir")
	exitSoundHandler := user.NewExitSoundHandler(profileService, exitSounds, a.uploadSpace)
	liveSounds := mustStore(filepath.Join(profileMediaDir, user.LiveSound.Dir), "live sounds dir")
	liveSoundHandler := user.NewLiveSoundHandler(profileService, liveSounds, a.uploadSpace)
	conversationHandler := conversation.ConversationHandler(a.conversationService, a.userService, a.profileHandler)
	conversationHandler.SetDisappearingService(conversation.NewDisappearingService(a.conversationRepository, a.conversationService, conversation.ActorNameFrom(a.userService), a.messageService))
	// O ícone do servidor usa o mesmo upload do avatar.
	serverHandler := server.ServerHandler(a.serverService, a.friendshipService, a.channelService, a.permissionService, a.roleService, a.moderationService, a.nicknameService, a.profileHandler)
	serverHandler.SetAudit(a.audit)
	railLayoutHandler := server.NewRailLayoutHandler(server.NewRailLayoutService(server.ServerRepository(a.db), a.hub))

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		user.ProfileRoutes(api, a.profileHandler, a.authMiddleware)
		user.SoundRoutes(api, entranceSoundHandler, a.authMiddleware)
		user.SoundRoutes(api, exitSoundHandler, a.authMiddleware)
		user.SoundRoutes(api, liveSoundHandler, a.authMiddleware)
		server.ServerRoutes(api, serverHandler, a.authMiddleware, a.requireVerified, auth.OptionalAuthMiddleware(a.authService))
		server.RailLayoutRoutes(api, railLayoutHandler, a.authMiddleware)
		conversation.ConversationRoutes(api, conversationHandler, a.authMiddleware)
		message.MessageRoutes(api, a.messageHandler, a.authMiddleware)
		message.AttachmentRoutes(api, attachmentHandler, a.authMiddleware)
		message.ViewOnceRoutes(api, message.NewViewOnceHandler(viewOnce), a.authMiddleware)
		message.SearchRoutes(api, searchHandler, a.authMiddleware)
		message.SuppressEmbedsRoutes(api, suppressHandler, a.authMiddleware)
		message.FavoriteRoutes(api, favoriteHandler, a.authMiddleware)
		soundboard.Routes(api, soundboardHandler, a.authMiddleware)
		soundboard.FavoriteRoutes(api, soundboard.NewFavoritesHandler(a.soundboardRepository, a.soundboardRepository, a.permissionService), a.authMiddleware)
		sticker.Routes(api, stickerHandler, a.authMiddleware)
		sticker.FileRoutes(api, stickerFiles)
		gifs.Routes(api, gifsHandler, a.authMiddleware)
		gifs.FavoriteRoutes(api, gifs.NewFavoritesHandler(gifs.NewFavoriteRepository(a.db)), a.authMiddleware)
	})
}

// noticesFinder e systemPoster: o que welcomeMember usa dos serviços de canal e mensagem.
type noticesFinder interface {
	NoticesChannel(ctx context.Context, serverID string) (*channel.Channel, error)
}

type systemPoster interface {
	CreateSystemChannelMessage(ctx context.Context, channelID, authorID, content, kind string) (*message.Message, error)
}

// welcomeMember: boas-vindas no canal "avisos" para todo usuário novo no servidor.
func welcomeMember(ctx context.Context, notices noticesFinder, poster systemPoster, serverID string, member server.ServerMember) {
	if member.Username == "" {
		return
	}
	ch, err := notices.NoticesChannel(ctx, serverID)
	if err != nil {
		log.Printf("[server] canal de avisos do servidor %s: %v", serverID, err)
		return
	}
	content := server.RandomWelcomeMessage(member.Username)
	if _, err := poster.CreateSystemChannelMessage(ctx, ch.ID, member.UserID, content, server.WelcomeSystemKind); err != nil {
		log.Printf("[server] mensagem de boas-vindas no servidor %s: %v", serverID, err)
	}
}
