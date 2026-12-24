package botapp

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// Images recebe a foto e o banner do bot (o mesmo upload do perfil).
type Images interface {
	UploadImage(c *gin.Context, apply user.ImageApply)
	RemoveMediaURL(url *string)
}

type Handler struct {
	bots     *Service
	listings *Listings
	install  *Installer
	images   Images
}

func NewHandler(bots *Service, listings *Listings, install *Installer, images Images) *Handler {
	return &Handler{bots: bots, listings: listings, install: install, images: images}
}

var errStatus = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "bot_not_found"},
	{ErrForbidden, http.StatusForbidden, "forbidden"},
	{ErrTooMany, http.StatusConflict, "too_many_bots"},
	{ErrServerFull, http.StatusConflict, "server_bots_full"},
	{ErrInvalidName, http.StatusBadRequest, "invalid_name"},
	{ErrReservedName, http.StatusBadRequest, "reserved_name"},
	{ErrInvalidUsername, http.StatusBadRequest, "invalid_username"},
	{ErrUsernameTaken, http.StatusConflict, "username_taken"},
	{ErrInvalidDescription, http.StatusBadRequest, "invalid_description"},
	{ErrInvalidProfile, http.StatusBadRequest, "invalid_profile"},
	{ErrInvalidVisibility, http.StatusBadRequest, "invalid_visibility"},
	{ErrInvalidURL, http.StatusBadRequest, "invalid_url"},
	{ErrListingPrivate, http.StatusBadRequest, "listing_private"},
	{ErrListingIncomplete, http.StatusBadRequest, "listing_incomplete"},
	{ErrInvalidTransition, http.StatusConflict, "invalid_transition"},
	{ErrInvalidNote, http.StatusBadRequest, "invalid_note"},
	{ErrCannotGrant, http.StatusForbidden, "cannot_grant"},
	{ErrRoleHierarchy, http.StatusForbidden, "role_hierarchy"},
	{server.ErrBanned, http.StatusForbidden, "banned"},
	{server.ErrAlreadyMember, http.StatusConflict, "already_member"},
	{server.ErrMemberNotFound, http.StatusNotFound, "bot_not_found"},
}

func respond(c *gin.Context, status int, body any, err error) {
	if err != nil {
		respondError(c, err)
		return
	}
	if body == nil {
		c.Status(status)
		return
	}
	c.JSON(status, body)
}

func respondError(c *gin.Context, err error) {
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	var refused *URLCheckError
	if errors.As(err, &refused) {
		c.JSON(http.StatusBadRequest, gin.H{"error": refused.Reason, "code": "interactions_url_failed"})
		return
	}
	for _, e := range errStatus {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[botapp] %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error", "code": "internal"})
}

func bind(c *gin.Context, into any) bool {
	if err := c.ShouldBindJSON(into); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "code": "invalid_body"})
		return false
	}
	return true
}

// owned: o bot do caminho, se é de quem chama (senão já respondeu 404).
func (h *Handler) owned(c *gin.Context) (Bot, bool) {
	bot, err := h.bots.Owned(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"))
	if err != nil {
		respondError(c, err)
		return Bot{}, false
	}
	return bot, true
}

// List: GET /bots, os meus.
func (h *Handler) List(c *gin.Context) {
	list, err := h.bots.Mine(c.Request.Context(), c.GetString(authctx.UserIDKey))
	respond(c, http.StatusOK, list, err)
}

// Create: POST /bots. O token só vai para o app: por um token de API o bot nasce,
// mas o token dele fica para a pessoa gerar.
func (h *Handler) Create(c *gin.Context) {
	var in Create
	if !bind(c, &in) {
		return
	}
	bot, token, err := h.bots.Create(c.Request.Context(), c.GetString(authctx.UserIDKey), in)
	body := gin.H{"bot": bot}
	if authctx.IsSession(c) {
		body["token"] = token
	}
	respond(c, http.StatusCreated, body, err)
}

// Get: GET /bots/:botId.
func (h *Handler) Get(c *gin.Context) {
	view, err := h.bots.View(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"))
	respond(c, http.StatusOK, view, err)
}

// Update: PATCH /bots/:botId.
func (h *Handler) Update(c *gin.Context) {
	bot, ok := h.owned(c)
	var patch Patch
	if !ok || !bind(c, &patch) {
		return
	}
	updated, err := h.bots.Update(c.Request.Context(), bot, patch)
	respond(c, http.StatusOK, updated, err)
}

// Delete: DELETE /bots/:botId.
func (h *Handler) Delete(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	respond(c, http.StatusNoContent, nil, h.bots.Delete(c.Request.Context(), bot))
}

// NewToken: POST /bots/:botId/token (só com a sessão do app).
func (h *Handler) NewToken(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	token, err := h.bots.NewToken(c.Request.Context(), bot)
	respond(c, http.StatusOK, gin.H{"token": token}, err)
}

// target diz de que bot é o pedido: o do caminho (owned) ou o próprio (self).
type target func(c *gin.Context) (Bot, bool)

// uploadImage: POST /bots/:botId/avatar|banner e /bots/@me/avatar|banner.
func (h *Handler) uploadImage(of target, kind ImageKind) gin.HandlerFunc {
	return func(c *gin.Context) {
		bot, ok := of(c)
		if !ok {
			return
		}
		h.images.UploadImage(c, func(ctx context.Context, _ string, url *string) (*string, bool) {
			updated, old, err := h.bots.SetImage(ctx, bot, kind, url)
			respond(c, http.StatusOK, updated, err)
			return old, err == nil
		})
	}
}

// deleteImage: DELETE dos mesmos caminhos.
func (h *Handler) deleteImage(of target, kind ImageKind) gin.HandlerFunc {
	return func(c *gin.Context) {
		bot, ok := of(c)
		if !ok {
			return
		}
		updated, old, err := h.bots.SetImage(c.Request.Context(), bot, kind, nil)
		if err == nil {
			h.images.RemoveMediaURL(old)
		}
		respond(c, http.StatusOK, updated, err)
	}
}

// Directory: GET /bots/directory?q=.
func (h *Handler) Directory(c *gin.Context) {
	list, err := h.listings.Directory(c.Request.Context(), c.Query("q"))
	respond(c, http.StatusOK, list, err)
}

// Pending: GET /bots/directory/pending (time).
func (h *Handler) Pending(c *gin.Context) {
	list, err := h.listings.Pending(c.Request.Context(), c.GetString(authctx.UserIDKey))
	respond(c, http.StatusOK, list, err)
}

// RequestListing: POST /bots/:botId/listing.
func (h *Handler) RequestListing(c *gin.Context) { h.listing(c, h.listings.Request) }

// WithdrawListing: DELETE /bots/:botId/listing.
func (h *Handler) WithdrawListing(c *gin.Context) { h.listing(c, h.listings.Withdraw) }

func (h *Handler) listing(c *gin.Context, do func(ctx context.Context, bot Bot) (Bot, error)) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	updated, err := do(c.Request.Context(), bot)
	respond(c, http.StatusOK, updated, err)
}

// Review: PATCH /bots/:botId/listing/review {status, note} (time).
func (h *Handler) Review(c *gin.Context) {
	var in struct {
		Status string `json:"status"`
		Note   string `json:"note"`
	}
	if !bind(c, &in) {
		return
	}
	bot, err := h.listings.Review(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"), in.Status, in.Note)
	respond(c, http.StatusOK, bot, err)
}

// Installed: GET /servers/:id/bots.
func (h *Handler) Installed(c *gin.Context) {
	list, err := h.install.List(c.Request.Context(), c.Param("id"), c.GetString(authctx.UserIDKey))
	respond(c, http.StatusOK, list, err)
}

// Targets: GET /bots/:botId/servers, onde a pessoa pode instalar.
func (h *Handler) Targets(c *gin.Context) {
	list, err := h.install.Targets(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"))
	respond(c, http.StatusOK, list, err)
}

// Install: PUT /servers/:id/bots/:botId {permissions, reads_messages}.
func (h *Handler) Install(c *gin.Context) {
	var in Install
	if !bind(c, &in) {
		return
	}
	// Aceitar que o bot leia é deixar ler: o token precisa desse escopo.
	if cred := authctx.CredentialOf(c); in.ReadsMessages && cred.Kind != authctx.Session && !cred.Has(apicredential.ScopeMessagesRead) {
		c.JSON(http.StatusForbidden, gin.H{"error": "falta o escopo " + apicredential.ScopeMessagesRead, "code": "missing_scope", "scope": apicredential.ScopeMessagesRead})
		return
	}
	item, err := h.install.Install(c.Request.Context(), c.Param("id"), c.GetString(authctx.UserIDKey), c.Param("botId"), in)
	respond(c, http.StatusOK, item, err)
}

// Uninstall: DELETE /servers/:id/bots/:botId.
func (h *Handler) Uninstall(c *gin.Context) {
	err := h.install.Uninstall(c.Request.Context(), c.Param("id"), c.GetString(authctx.UserIDKey), c.Param("botId"))
	respond(c, http.StatusNoContent, nil, err)
}
