package comunicado

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// AdminPath: a aba Comunicados do painel do time (ADR 0098), dentro de /api,
// com a sessão de quem está logado e só para o time tech.
const AdminPath = "/admin/comunicados"

type panelService interface {
	Overview(ctx context.Context) (Overview, error)
	Progress() *Progress
	FindAccounts(ctx context.Context, q string) ([]Account, error)
	Test(ctx context.Context, authorID, text string) (Result, error)
	SendAs(ctx context.Context, authorID string, in Input) (Result, error)
}

type AdminHandler struct {
	service panelService
	tech    map[string]bool
}

// NewAdminHandler: techIDs (TECH_TEAM_USER_IDS) usam a aba; o resto recebe 403.
func NewAdminHandler(service panelService, techIDs []string) *AdminHandler {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		tech[id] = true
	}
	return &AdminHandler{service: service, tech: tech}
}

// onlyTeam vai depois do auth: confere no servidor, antes de ler o pedido.
func (h *AdminHandler) onlyTeam(c *gin.Context) {
	if !h.tech[c.GetString("userID")] {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "só o time tech", "code": "forbidden"})
		return
	}
	c.Next()
}

func (h *AdminHandler) Overview(c *gin.Context) {
	o, err := h.service.Overview(c.Request.Context())
	if err != nil {
		adminFail(c, err)
		return
	}
	c.JSON(http.StatusOK, o)
}

func (h *AdminHandler) Progress(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"sending": h.service.Progress()})
}

func (h *AdminHandler) Accounts(c *gin.Context) {
	list, err := h.service.FindAccounts(c.Request.Context(), c.Query("q"))
	if err != nil {
		adminFail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"accounts": list})
}

// Test: "mandar só para mim". Só o texto conta: o destino é quem está logado.
func (h *AdminHandler) Test(c *gin.Context) {
	var in struct {
		Text string `json:"text"`
	}
	if !bind(c, &in) {
		return
	}
	h.reply(c)(h.service.Test(c.Request.Context(), c.GetString("userID"), in.Text))
}

func (h *AdminHandler) Send(c *gin.Context) {
	var in Input
	if !bind(c, &in) {
		return
	}
	h.reply(c)(h.service.SendAs(c.Request.Context(), c.GetString("userID"), in))
}

func bind(c *gin.Context, dst any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, bodyLimit)
	if err := c.ShouldBindJSON(dst); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid"})
		return false
	}
	return true
}

func (h *AdminHandler) reply(c *gin.Context) func(Result, error) {
	return func(res Result, err error) {
		if err != nil {
			adminFail(c, err)
			return
		}
		c.JSON(http.StatusOK, res)
	}
}

// adminReplies: cada recusa com um código que a tela trata.
var adminReplies = []struct {
	errs   []error
	status int
	code   string
}{
	{[]error{ErrBusy}, http.StatusConflict, "busy"},
	{[]error{ErrRepeated}, http.StatusConflict, "repeated"},
	{[]error{ErrNotTested}, http.StatusPreconditionRequired, "not_tested"},
	{[]error{ErrEmptyText, ErrTextTooLong, ErrInvalidText, ErrAudience, ErrInvalidRecipient}, http.StatusBadRequest, "invalid"},
}

func adminFail(c *gin.Context, err error) {
	for _, r := range adminReplies {
		for _, e := range r.errs {
			if errors.Is(err, e) {
				c.JSON(r.status, gin.H{"error": err.Error(), "code": r.code})
				return
			}
		}
	}
	log.Printf("[comunicado] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}
