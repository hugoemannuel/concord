package invitelink

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Desk é o que as rotas usam do Service.
type Desk interface {
	Name(ctx context.Context, serverID string) (Name, error)
	CheckName(ctx context.Context, serverID, raw string) (Check, error)
	SetName(ctx context.Context, serverID, actorID, raw string) (Name, error)
	ClearName(ctx context.Context, serverID, actorID string) (Name, error)
	CreateLink(ctx context.Context, serverID, actorID string, opts Options) (*Link, error)
	ActiveLinks(ctx context.Context, serverID, creatorID string) ([]Link, error)
	DeleteLink(ctx context.Context, serverID, linkID, actorID, creatorID string) error
}

// Permissions confere os bits no servidor (permission.Service).
type Permissions interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
}

type Handler struct {
	desk  Desk
	perms Permissions
}

func NewHandler(desk Desk, perms Permissions) *Handler { return &Handler{desk: desk, perms: perms} }

// GetName: GET /servers/:id/invite-name (quem convida ou gerencia).
func (h *Handler) GetName(c *gin.Context) {
	if _, ok := h.inviter(c); !ok {
		return
	}
	name, err := h.desk.Name(c.Request.Context(), c.Param("id"))
	respond(c, http.StatusOK, name, err)
}

// CheckName: GET /servers/:id/invite-name/check?name= (Gerenciar servidor).
func (h *Handler) CheckName(c *gin.Context) {
	if !h.require(c, permission.ManageServer) {
		return
	}
	check, err := h.desk.CheckName(c.Request.Context(), c.Param("id"), c.Query("name"))
	respond(c, http.StatusOK, check, err)
}

// SetName: PUT /servers/:id/invite-name (Gerenciar servidor).
func (h *Handler) SetName(c *gin.Context) {
	if !h.require(c, permission.ManageServer) {
		return
	}
	var input struct {
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	name, err := h.desk.SetName(c.Request.Context(), c.Param("id"), c.GetString("userID"), input.Name)
	if errors.Is(err, ErrTooManyChanges) {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error(), "code": "invite_name_limit", "retry_at": name.RetryAt})
		return
	}
	respond(c, http.StatusOK, name, err)
}

// ClearName: DELETE /servers/:id/invite-name (Gerenciar servidor).
func (h *Handler) ClearName(c *gin.Context) {
	if !h.require(c, permission.ManageServer) {
		return
	}
	name, err := h.desk.ClearName(c.Request.Context(), c.Param("id"), c.GetString("userID"))
	respond(c, http.StatusOK, name, err)
}

// CreateLink: POST /servers/:id/invite-links (Criar convite).
func (h *Handler) CreateLink(c *gin.Context) {
	if !h.require(c, permission.CreateInvite) {
		return
	}
	var opts Options
	if err := c.ShouldBindJSON(&opts); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	link, err := h.desk.CreateLink(c.Request.Context(), c.Param("id"), c.GetString("userID"), opts)
	respond(c, http.StatusCreated, link, err)
}

// ListLinks: GET /servers/:id/invite-links. Quem gerencia vê todos; quem só
// convida, os seus. ?mine=1: só os meus, mesmo gerenciando.
func (h *Handler) ListLinks(c *gin.Context) {
	manager, ok := h.inviter(c)
	if !ok {
		return
	}
	creatorID := c.GetString("userID")
	if manager && c.Query("mine") == "" {
		creatorID = ""
	}
	links, err := h.desk.ActiveLinks(c.Request.Context(), c.Param("id"), creatorID)
	respond(c, http.StatusOK, links, err)
}

// DeleteLink: DELETE /servers/:id/invite-links/:linkId. Quem criou revoga os seus,
// mesmo que não possa mais convidar; quem gerencia, qualquer um.
func (h *Handler) DeleteLink(c *gin.Context) {
	linkID := c.Param("linkId")
	if uuid.Validate(linkID) != nil {
		respond(c, 0, nil, ErrLinkNotFound)
		return
	}
	manager, err := h.can(c, permission.ManageServer)
	if err != nil {
		respondPermission(c, err)
		return
	}
	userID := c.GetString("userID")
	creatorID := userID
	if manager {
		creatorID = ""
	}
	if err := h.desk.DeleteLink(c.Request.Context(), c.Param("id"), linkID, userID, creatorID); err != nil {
		respond(c, 0, nil, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// can: tem os bits. Só a falta deles é false; não membro e falha voltam como erro.
func (h *Handler) can(c *gin.Context, want int64) (bool, error) {
	if uuid.Validate(c.Param("id")) != nil {
		return false, permission.ErrNotMember
	}
	err := h.perms.Require(c.Request.Context(), c.Param("id"), c.GetString("userID"), want)
	if errors.Is(err, permission.ErrMissingPermission) {
		return false, nil
	}
	return err == nil, err
}

// require responde o erro de permissão (false se já respondeu).
func (h *Handler) require(c *gin.Context, want int64) bool {
	allowed, err := h.can(c, want)
	if err == nil && !allowed {
		err = permission.ErrMissingPermission
	}
	if err != nil {
		respondPermission(c, err)
		return false
	}
	return true
}

// inviter: gerencia o servidor (manager) ou pode convidar; senão já respondeu.
func (h *Handler) inviter(c *gin.Context) (manager, ok bool) {
	manager, err := h.can(c, permission.ManageServer)
	if err != nil {
		respondPermission(c, err)
		return false, false
	}
	return manager, manager || h.require(c, permission.CreateInvite)
}

func respondPermission(c *gin.Context, err error) {
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	internalError(c, err)
}

func internalError(c *gin.Context, err error) {
	log.Printf("[convites] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
}

// refusals: a resposta de cada recusa; o app traduz pelo code.
var refusals = []struct {
	err    error
	status int
	code   string
}{
	{ErrInvalidName, http.StatusBadRequest, "invite_name_invalid"},
	{ErrReservedName, http.StatusBadRequest, "invite_name_reserved"},
	{ErrNameTaken, http.StatusConflict, "invite_name_taken"},
	{ErrInvalidOptions, http.StatusBadRequest, "invite_options"},
	{ErrTooManyLinks, http.StatusConflict, "invite_links_limit"},
	{ErrLinkNotFound, http.StatusNotFound, "invite_link_not_found"},
}

func respond(c *gin.Context, status int, body any, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	for _, r := range refusals {
		if errors.Is(err, r.err) {
			c.JSON(r.status, gin.H{"error": r.err.Error(), "code": r.code})
			return
		}
	}
	internalError(c, err)
}
