package main

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/accountdeletion"
	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/auth"
	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/botgateway"
	"gin-quickstart/backend/internal/botrules"
	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/castigo"
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/externalimage"
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/guest"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/invitelink"
	"gin-quickstart/backend/internal/level"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/moderacao"
	"gin-quickstart/backend/internal/music"
	"gin-quickstart/backend/internal/oficial"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/bodylimit"
	"gin-quickstart/backend/internal/platform/livekit"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/previa"
	"gin-quickstart/backend/internal/platform/websocket"
	"gin-quickstart/backend/internal/push"
	"gin-quickstart/backend/internal/rankprivacy"
	"gin-quickstart/backend/internal/readybot"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/serverprofile"
	"gin-quickstart/backend/internal/serverranking"
	"gin-quickstart/backend/internal/soundboard"
	"gin-quickstart/backend/internal/typingstyle"
	"gin-quickstart/backend/internal/usageobs"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

// app é a raiz de composição: o que uma área monta e outra usa. Cada
// wire*.go monta uma área (na ordem de main) e registra as rotas dela.
type app struct {
	ctx context.Context
	db  *pgxpool.Pool
	// hub: os eventos do app; o que passa por ele vai também para os bots (bus).
	hub *botevent.Publisher
	bus *botevent.Bus
	// audit: ponto único de gravação do registro de auditoria dos servidores.
	audit           *audit.Recorder
	auditRepository *audit.Repository
	// Conexões do app do celular (push): o desktop aberto na mesma conta não impede o push.
	mobileApps *websocket.MobileApps

	authRepository *auth.Repository
	authService    *auth.Service
	emailService   *auth.EmailService
	authMiddleware gin.HandlerFunc
	// memberOrGuest: rotas da call, que o visitante sem conta também usa.
	memberOrGuest gin.HandlerFunc
	// apiCredentials: tokens da API pública (wireAPI).
	apiCredentials *apicredential.Service
	// bots e botAccess: os bots da comunidade e o que cada um lê (wireBots).
	bots      *botapp.Service
	botAccess *botapp.Access
	// botGateway: o WebSocket dos bots.
	botGateway *botgateway.Gateway
	// botCommands e interactions: comandos com barra e botões dos bots (wireBotCommands).
	botCommands  *botcommand.Service
	interactions *interaction.Service
	// botRules: o motor do bot sem código (wireBotRules).
	botRules *botrules.Engine
	// readyBots: os bots prontos da vitrine (wireReadyBots).
	readyBots       *readybot.Service
	botRulesService *botrules.Service
	botInstaller    *botapp.Installer
	// accountDeletion apaga uma conta (ou o usuário de um bot) com tudo o que é dela.
	accountDeletion *accountdeletion.Service
	// moderacao: avisos e punições a partir de uma denúncia (wireModeracao).
	moderacao *moderacao.Service

	userRepository *user.Repository
	userService    *user.Service
	accountService *user.AccountService
	profileService *user.ProfileService
	profileHandler *user.ProfileHandler

	permissionService *permission.Service
	castigoService    *castigo.Service
	roleRepository    *role.Repository
	roleService       *role.Service

	serverRepository     *server.Repository
	serverService        *server.Service
	moderationService    *server.Moderation
	nicknameService      *server.Nicknames
	inviteLinkService    *invitelink.Service
	serverProfileService *serverprofile.Service
	// oficial: o servidor em que toda conta nasce (wireOficial).
	oficial *oficial.Service
	// serverRanking: o rank de servidores, com o cache dele (wireServerRanking).
	serverRanking *serverranking.Service

	friendshipService *friendship.Service
	// rankListeners: ranks que querem saber quando alguém troca "aparecer nos
	// ranks" (wireRankPrivacy); o rank de nível e o de apoio se registram.
	rankListeners *rankprivacy.Listeners
	// friendAccepted: amizade aceita reavalia o badge Amigos (wireEngagement).
	friendAccepted *friendship.AcceptHook
	// pushTap liga os publicadores ao notificador de push (wirePush) depois que ele existe.
	pushTap *push.Tap
	// chatXPTap observa mensagens criadas para o XP de chat (ligado em wireEngagement).
	chatXPTap *level.ChatTap
	// typingLive: o "digitando" personalizado em memória (wireTypingStyle).
	typingLive    *typingstyle.Live
	typingService *typingstyle.Service
	// pushNotifier/pushRepo/pushEnabled: o que wirePushCalls usa para ligar a chamada de DM ao push.
	pushNotifier           *push.Notifier
	pushRepo               *push.Repository
	pushEnabled            bool
	channelRepository      *channel.Repository
	channelService         *channel.Service
	conversationRepository *conversation.Repository
	conversationService    *conversation.Service

	uploadsDir     string
	uploadSpace    *media.Space
	largeUploads   *message.LargeUploads
	messageService *message.Service
	messageHandler *message.Handler
	roomAccess     *message.ServiceRoomAccess
	// richSender: mensagem em nome de bot e webhook (wireRichMessages).
	richSender           *message.RichSender
	externalImages       *externalimage.Store
	soundboardRepository *soundboard.Repository

	liveKitTokens *livekit.TokenIssuer
	liveKitAdmin  *livekit.Admin
	liveKitPort   string
	callService   *call.Service
	groupCalls    *call.Groups
	// callAFK: o tempo de call (XP e badges) visto sem quem está 10 min sem falar.
	callAFK *call.AFK
	// callPresence: tira da call quem não está na sala de mídia (#374).
	callPresence *call.MediaPresence
	musicManager *music.Manager
	// guestService: convite de visitante para uma call.
	guestService *guest.Service

	// badgeDone fecha quando os badges, o nível do servidor e o Maestro
	// terminam de gravar no desligamento.
	badgeDone chan struct{}
	// finalWrites: gravações do fim do desligamento (onExit).
	finalWrites []finalWrite

	// usage conta o uso das funções que passam pelo servidor (wireUsage).
	usage *usageobs.Recorder

	// previaGate: a prévia do time (PREVIA_DO_TIME), lida uma vez por preview().
	previaGate *previa.Gate

	routes []func(router *gin.Engine, api *gin.RouterGroup)
	// middlewares: globais, depois dos do newRouter (ex.: métricas da API).
	middlewares []gin.HandlerFunc
}

// route guarda o registro de rotas de uma área para depois do wiring.
func (a *app) route(register func(router *gin.Engine, api *gin.RouterGroup)) {
	a.routes = append(a.routes, register)
}

func (a *app) registerRoutes(router *gin.Engine) {
	router.Use(a.middlewares...)
	// Teto do corpo antes de qualquer rota (internal/platform/bodylimit).
	api := router.Group("/api", bodylimit.Middleware(bodylimit.APIConfig()))
	for _, register := range a.routes {
		register(router, api)
	}
}

// mustStore abre uma pasta de mídia ou derruba o boot.
func mustStore(dir, what string) *media.Store {
	store, err := media.NewStore(dir)
	if err != nil {
		log.Fatalf("failed to open %s: %v", what, err)
	}
	return store
}

// wire monta todas as áreas na ordem em que uma depende da outra.
func wire(ctx context.Context, db *pgxpool.Pool) *app {
	a := &app{ctx: ctx, db: db, pushTap: push.NewTap()}
	a.auditRepository = audit.NewRepository(db)
	a.audit = audit.NewRecorder(a.auditRepository)
	a.wireTypingStyle()
	a.wireCore()
	a.wireCosmetics()
	a.wireAudit()
	a.wirePlugins()
	a.wireChat()
	a.wireWebhooks()
	a.wireLinkPreviews()
	a.wireInviteLinks()
	a.wireBoasVindas()
	a.wireOficial()
	a.wireServerProfile()
	a.wireRoleIcons()
	a.wirePush()
	a.wireCalls()
	a.wirePushCalls()
	a.wireGuests()
	a.wireCastigos()
	a.wireAgeGate()
	a.wireMusic()
	a.rankListeners = &rankprivacy.Listeners{}
	badges := a.wireEngagement()
	a.wireChangelog()
	a.wireAvisos()
	a.wireComunicados()
	a.wireFestas()
	a.wireGameSuggestions()
	a.wireNameVote(badges)
	a.wireApoio(badges)
	a.wireEvents()
	a.wireSalinhasEmJogo()
	a.wireServerLevel()
	a.wireServerRanking()
	a.wireServerStats()
	a.wireUsage()
	a.wireRetrospectiva(badges)
	a.wireRankPrivacy()
	a.wirePersonalNotes()
	a.wireMusicSessions()
	a.wireRealtime()
	a.wireAccount()
	a.wireBots()
	a.wireBotRules()
	a.wireBotEvents()
	a.wireBotCommands()
	a.startBotRules()
	a.wireReadyBots()
	a.wireUpdates()
	a.wireLiveObs()
	a.wireServerObs()
	a.wireApmObs()
	a.wireAppErrors()
	a.wireDeviceObs()
	a.wireAlerts()
	a.wireAdmin()
	a.wireReports()
	a.wireCreditos()
	// Palpites por pontos; os modos automáticos com as contas de jogo ligadas.
	a.wirePalpites(a.wireJogos())
	a.wireAgenda()
	a.wireMCP()
	return a
}
