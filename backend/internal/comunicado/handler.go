package comunicado

import (
	"context"
	"crypto/subtle"
	"errors"
	"log"
	"net/http"
	"strings"

	"gin-quickstart/backend/internal/platform/localonly"

	"github.com/gin-gonic/gin"
)

// Path: a rota que quem está na VPS chama (docs/HOSPEDAGEM.md, "Comunicado do
// Salinha Bot"). Fora de /api, e o deploy/Caddyfile responde 404 em
// /internal/* antes de chegar aqui.
const Path = "/internal/comunicados"

// bodyLimit: folga para o texto (4000 letras) e uma lista longa de ids.
const bodyLimit = 64 << 10

type sender interface {
	Send(ctx context.Context, in Input) (Result, error)
}

type Handler struct {
	service sender
	token   []byte
}

// NewHandler: token é o COMUNICADO_TOKEN já conferido (ParseToken).
func NewHandler(service sender, token string) *Handler {
	return &Handler{service: service, token: []byte(token)}
}

// Send: duas travas antes de ler o pedido. Só a própria máquina, e com o
// token do .env: o túnel do playit entrega pelo loopback sem cabeçalho de
// proxy, então o loopback sozinho não prova que o pedido é de dentro.
func (h *Handler) Send(c *gin.Context) {
	if !localonly.FromThisMachine(c.Request) {
		c.JSON(http.StatusForbidden, gin.H{"error": "local only"})
		return
	}
	if !h.authorized(c.GetHeader("Authorization")) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, bodyLimit)
	var in Input
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body"})
		return
	}
	res, err := h.service.Send(c.Request.Context(), in)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, res)
}

func (h *Handler) authorized(header string) bool {
	got, ok := strings.CutPrefix(header, "Bearer ")
	return ok && subtle.ConstantTimeCompare([]byte(got), h.token) == 1
}

// fail: pedido inválido (400) e envio em andamento (409) voltam com o motivo;
// o resto só vai para o log.
func fail(c *gin.Context, err error) {
	if errors.Is(err, ErrBusy) {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
		return
	}
	for _, invalid := range []error{ErrEmptyText, ErrTextTooLong, ErrInvalidText, ErrAudience, ErrInvalidRecipient} {
		if errors.Is(err, invalid) {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
	}
	log.Printf("[comunicado] envio falhou: %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to send"})
}
