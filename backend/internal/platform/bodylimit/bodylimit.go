// Package bodylimit põe um teto no corpo de todo pedido da API. Sem ele, o
// ShouldBindJSON lia o corpo inteiro para a memória: um JSON de alguns GB
// numa rota sem login (POST /api/auth/refresh) derrubava o processo.
//
// O teto é o da categoria do pedido; as rotas continuam com o limite próprio
// delas (sempre menor), que vale por dentro deste.
package bodylimit

import (
	"net/http"
	"slices"
	"strings"

	"github.com/gin-gonic/gin"
)

const (
	// DefaultLimit: JSON e qualquer corpo que não seja upload. O maior JSON
	// legítimo (publicação do changelog fica de fora, ver APIConfig) tem
	// dezenas de KB.
	DefaultLimit int64 = 1 << 20
	// UploadLimit: multipart e as rotas de LargeRoutes. O maior desses uploads tem
	// 25 MB (comentário de proposta) mais a folga do multipart.
	UploadLimit int64 = 32 << 20
	// AttachmentLimit: só o multipart das rotas de anexo do chat
	// (media.MaxFileBytes, 100 MB, mais a folga).
	AttachmentLimit int64 = 104 << 20
)

// Config: os tetos, as rotas que recebem corpo grande sem multipart e as de anexo.
type Config struct {
	Default    int64
	Upload     int64
	Attachment int64
	// LargeRoutes: "MÉTODO rota", com a rota como o gin a registra
	// (c.FullPath(), ex.: "POST /api/users/me/app-sounds/:event").
	LargeRoutes []string
	// AttachmentRoutes: as que aceitam multipart até Attachment.
	AttachmentRoutes []string
}

// APIConfig: os tetos do /api. Os uploads crus (o corpo é o próprio arquivo de
// áudio, ver media.SaveAudio) e a publicação do changelog pelo CI (até 1000
// entradas) ganham o teto de upload.
func APIConfig() Config {
	return Config{
		Default:    DefaultLimit,
		Upload:     UploadLimit,
		Attachment: AttachmentLimit,
		LargeRoutes: []string{
			"POST /api/users/me/entrance-sound",
			"POST /api/users/me/exit-sound",
			"POST /api/users/me/live-sound",
			"POST /api/users/me/note-music",
			"POST /api/servers/:id/my-profile/note-music",
			"POST /api/users/me/app-sounds/:event",
			"PUT /api/changelog/:version",
			// Um push grande do GitHub passa de 1 MB; a rota corta em 5 MB.
			"POST /api/webhooks/:id/:token/github",
		},
		AttachmentRoutes: []string{
			"POST /api/channels/:channelId/attachments",
			"POST /api/conversations/:id/attachments",
			"POST /api/forums/:channelId/attachments",
		},
	}
}

// Middleware corta a leitura do corpo no teto do pedido (http.MaxBytesReader):
// passou dele, a leitura falha e a rota responde 400/413 como já faz.
func Middleware(cfg Config) gin.HandlerFunc {
	return func(c *gin.Context) {
		// As rotas de upload existem com e sem a barra no fim.
		route := c.Request.Method + " " + strings.TrimSuffix(c.FullPath(), "/")
		limit := cfg.limitOf(route, c.ContentType() == "multipart/form-data")
		body := &trackedBody{ReadCloser: c.Request.Body}
		c.Request.Body = http.MaxBytesReader(c.Writer, body, limit)
		c.Next()
		body.linger(c.Writer)
	}
}

// limitOf: só multipart (e as rotas grandes) sobem o teto: o Content-Type é do
// cliente, mas o multipart com JSON dentro só chega ao teto de upload da rota.
func (cfg Config) limitOf(route string, multipart bool) int64 {
	switch {
	case multipart && slices.Contains(cfg.AttachmentRoutes, route):
		return cfg.Attachment
	case multipart || slices.Contains(cfg.LargeRoutes, route):
		return cfg.Upload
	}
	return cfg.Default
}
