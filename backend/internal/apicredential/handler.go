package apicredential

import (
	"errors"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Handler: os tokens pessoais em Configurações → Bots e API. O do bot é do
// domínio dele, e o de OAuth nasce no pacote oauth.
type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// maxLifetimeDays: a maior validade que dá para escolher (além de "não vence").
const maxLifetimeDays = 365

// Routes: só a sessão do app. Nenhuma está na tabela da API: um token não cria
// nem lista outro.
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	g := api.Group("/tokens", authMiddleware)
	g.GET("", h.List)
	g.POST("", ratelimit.ByUser(ratelimit.New(20, time.Hour, 20000), "muitos tokens criados, espere um pouco"), h.Create)
	g.DELETE("/:id", h.Revoke)
}

// List: GET /api/tokens. Os meus e os escopos que existem.
func (h *Handler) List(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	list, err := h.service.List(c.Request.Context(), userID, authctx.Personal)
	if err != nil {
		refuse(c, err)
		return
	}
	if list == nil {
		list = []Credential{}
	}
	c.JSON(http.StatusOK, gin.H{"tokens": list, "scopes": Scopes, "max": MaxPersonal})
}

// Create: POST /api/tokens {name, scopes, expires_in_days?} -> {token, credential}.
// O token só aparece aqui. Sem expires_in_days (ou 0), não vence.
func (h *Handler) Create(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in struct {
		Name          string   `json:"name"`
		Scopes        []string `json:"scopes"`
		ExpiresInDays int      `json:"expires_in_days"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || in.ExpiresInDays < 0 || in.ExpiresInDays > maxLifetimeDays {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	var expires *time.Time
	if in.ExpiresInDays > 0 {
		at := h.service.now().AddDate(0, 0, in.ExpiresInDays)
		expires = &at
	}
	token, cred, err := h.service.Issue(c.Request.Context(), New{Kind: authctx.Personal, UserID: userID, Name: in.Name, Scopes: in.Scopes, ExpiresAt: expires})
	if err != nil {
		refuse(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusCreated, gin.H{"token": token, "credential": cred})
}

// Revoke: DELETE /api/tokens/:id. Vale para os pessoais: a ligação de uma IA sai
// por /api/oauth/connections e o token do bot, pela ficha dele.
func (h *Handler) Revoke(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	if err := h.service.Revoke(c.Request.Context(), userID, c.Param("id")); err != nil {
		refuse(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func refuse(c *gin.Context, err error) {
	for known, status := range map[error]int{
		ErrNotFound: http.StatusNotFound, ErrTooMany: http.StatusConflict,
		ErrInvalidScope: http.StatusBadRequest, ErrNoScopes: http.StatusBadRequest, ErrInvalidName: http.StatusBadRequest,
	} {
		if errors.Is(err, known) {
			c.JSON(status, gin.H{"error": known.Error()})
			return
		}
	}
	log.Printf("[apicredential] %s: %v", c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "tente de novo"})
}
