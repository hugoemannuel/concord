package usageobs

import (
	"encoding/json"
	"maps"
	"net/http"
	"slices"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// routeFeatures: a rota da API que é o uso da função. Só entra rota que a
// pessoa aciona de propósito: o que o app chama sozinho ao abrir não conta.
var routeFeatures = map[string]string{
	"PATCH /api/channels/:channelId/messages/:messageId": "editar_mensagem",
	"PATCH /api/conversations/:id/messages/:messageId":   "editar_mensagem",
	"PUT /api/channels/:channelId/pins/:messageId":       "fixar_mensagem",
	"GET /api/servers/:id/messages/search":               "busca",
	"GET /api/conversations/:id/messages/search":         "busca",
	"POST /api/users/me/scheduled-messages":              "agendar_mensagem",
	"PUT /api/users/me/message-reminders/:id":            "lembrete",
	"PUT /api/users/me/typing-style":                     "estilo_digitando",

	"POST /api/servers/:id/music/enqueue":               "musica",
	"POST /api/servers/:id/music/pick":                  "musica",
	"POST /api/calls/:id/castigo-votes":                 "castigo",
	"POST /api/calls/:id/castigo-votes/:voteId/ballots": "castigo",
	"POST /api/servers/:id/castigos":                    "castigo",
	"POST /api/guest-invites":                           "convite_visitante",

	"POST /api/invites/join":                                         "entrar_servidor",
	"POST /api/invites/:id/accept":                                   "entrar_servidor",
	"POST /api/servers/:id/join-request":                             "entrar_servidor",
	"POST /api/servers/:id/invite-links":                             "link_de_convite",
	"POST /api/servers/:id/roles":                                    "cargos",
	"PATCH /api/servers/:id/roles/:roleId":                           "cargos",
	"PUT /api/servers/:id/members/:userId/roles/:roleId":             "cargos",
	"POST /api/servers/:id/emojis":                                   "emoji_e_figurinha_nova",
	"POST /api/servers/:id/stickers":                                 "emoji_e_figurinha_nova",
	"PUT /api/servers/:id/boas-vindas/config":                        "boas_vindas",
	"GET /api/servers/:id/stats":                                     "estatisticas_servidor",
	"GET /api/server-ranking":                                        "ranking_servidores",
	"PUT /api/servers/:id/notification-settings":                     "silenciar_avisos",
	"PUT /api/servers/:id/channels/:channelId/notification-settings": "silenciar_avisos",
	"PUT /api/users/:id/personal-note":                               "anotacao_pessoal",
	"PUT /api/users/:id/friend-nickname":                             "apelido_de_amigo",

	"PUT /api/users/me/profile":                   "editar_perfil",
	"POST /api/users/me/avatar":                   "editar_perfil",
	"POST /api/users/me/banner":                   "editar_perfil",
	"PATCH /api/servers/:id/my-profile":           "perfil_do_servidor",
	"POST /api/servers/:id/my-profile/avatar":     "perfil_do_servidor",
	"POST /api/servers/:id/my-profile/banner":     "perfil_do_servidor",
	"PUT /api/users/me/decoration":                "enfeite_de_avatar",
	"POST /api/users/me/nameplate":                "plaquinha",
	"PUT /api/users/me/nameplate-mode":            "plaquinha",
	"POST /api/users/me/saved-profiles":           "perfis_salvos",
	"POST /api/users/me/saved-profiles/:id/apply": "perfis_salvos",
	"POST /api/users/me/profile/copy":             "copiar_perfil",
	"PUT /api/users/me/server-tag":                "etiqueta_do_servidor",
	"PUT /api/users/me/app-sounds":                "sons_do_app",
	"POST /api/users/me/app-sounds/:event":        "sons_do_app",
	"POST /api/users/me/entrance-sound":           "som_de_entrada",
	"POST /api/users/me/exit-sound":               "som_de_entrada",
	"POST /api/users/me/note-music":               "musica_na_nota",
	"POST /api/servers/:id/my-profile/note-music": "musica_na_nota",

	"POST /api/channels/:channelId/interactions": "comando_de_bot",
	"POST /api/conversations/:id/interactions":   "comando_de_bot",
	"PUT /api/servers/:id/bots/:botId":           "instalar_bot",
	"POST /api/bots":                             "criar_bot",
	"POST /api/channels/:channelId/webhooks":     "webhook",
	"POST /api/tokens":                           "chave_de_api",
	"PUT /api/servers/:id/plugins/:pluginId":     "instalar_plugin",
	"POST /api/plugins":                          "criar_plugin",
}

// CountedRoutes devolve as rotas que contam, para o teste do cmd conferir que
// todas ainda existem: rota renomeada viraria "ninguém usa" sem avisar.
func CountedRoutes() []string { return slices.Collect(maps.Keys(routeFeatures)) }

// callFeatures: o evento do WebSocket que é o uso da função dentro da call.
var callFeatures = map[string]string{
	"call:soundboard":    "mesa_de_sons",
	"call:activity":      "atividade",
	"call:activity:join": "atividade",
	"call:screen_draw":   "desenho_na_live",
}

// Middleware conta as rotas de routeFeatures que deram certo. Só a sessão do
// app: chave de API e bot não são gente usando a Salinha.
func (r *Recorder) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		feature, ok := routeFeatures[c.Request.Method+" "+c.FullPath()]
		if !ok || c.Writer.Status() >= http.StatusBadRequest || !authctx.IsSession(c) {
			return
		}
		r.Count(c.GetString(authctx.UserIDKey), feature)
	}
}

// callRouter é o websocket.CallRouter.
type callRouter interface {
	HandleCallMessage(userID string, evType string, payload json.RawMessage)
	IsParticipant(callID, userID string) bool
}

// CallRouter conta os eventos de callFeatures e passa todos adiante.
type CallRouter struct {
	callRouter
	recorder *Recorder
}

func (r *Recorder) CallRouter(next callRouter) CallRouter {
	return CallRouter{callRouter: next, recorder: r}
}

// HandleCallMessage: um traço de desenho são vários eventos; por isso o painel
// compara pessoas, e as vezes servem só de tamanho.
func (r CallRouter) HandleCallMessage(userID string, evType string, payload json.RawMessage) {
	if feature, ok := callFeatures[evType]; ok {
		r.recorder.Count(userID, feature)
	}
	r.callRouter.HandleCallMessage(userID, evType, payload)
}
