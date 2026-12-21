package channel

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Permissions é o que o handler usa do permission.Service.
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
}

type Handler struct {
	service *Service
	perms   Permissions
	audit   AuditRecorder
}

func ChannelHandler(service *Service, perms Permissions) *Handler {
	return &Handler{
		service: service,
		perms:   perms,
	}
}

var (
	ErrInvalidOverwrite = errors.New("uma permissão não pode ser liberada e negada ao mesmo tempo")
	ErrInvalidTarget    = errors.New("cargo ou membro não encontrado neste servidor")
	ErrCannotGrant      = errors.New("você não pode liberar ou negar uma permissão que não tem")
)

func (h *Handler) Create(c *gin.Context) {
	serverID := c.Param("id")

	var input struct {
		Name          string   `json:"name"`
		Type          string   `json:"type"`
		Private       bool     `json:"private"`
		RoleIDs       []string `json:"role_ids"`
		CategoryID    *string  `json:"category_id"`
		UserLimit     int      `json:"user_limit"`
		AgeRestricted bool     `json:"age_restricted"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	if input.Type == "" {
		input.Type = TypeText
	}
	if !creatableType(input.Type) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "type must be text, voice or forum"})
		return
	}

	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}

	snap, herr := h.requireServer(c.Request.Context(), serverID, userID, permission.ManageChannels)
	if herr != nil {
		herr.respond(c)
		return
	}

	if hiddenCategory(snap, input.CategoryID, userID) {
		c.JSON(http.StatusNotFound, gin.H{"error": "categoria não encontrada neste servidor", "code": "category_not_found"})
		return
	}

	overwrites, err := creationOverwrites(snap, input.Private, input.Type, userID, input.RoleIDs)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "invalid_target"})
		return
	}

	ch := &Channel{
		ServerID:      serverID,
		Name:          input.Name,
		Type:          input.Type,
		CreatedBy:     userID,
		CategoryID:    input.CategoryID,
		UserLimit:     input.UserLimit,
		AgeRestricted: input.AgeRestricted,
	}

	if err := h.service.Create(c.Request.Context(), ch, overwrites...); err != nil {
		respondUpdateError(c, err)
		return
	}
	h.record(c.Request.Context(), channelEvent(audit.ChannelCreate, ch.CreatedBy, ch, createdChanges(ch, input.Private)))

	c.JSON(http.StatusCreated, ch)
}

// creationOverwrites: as regras com que o canal nasce (público nasce sem nenhuma, e o
// repositório copia as da categoria, se houver).
func creationOverwrites(snap *permission.Snapshot, private bool, chType, creatorID string, roleIDs []string) ([]permission.Overwrite, error) {
	if !private {
		return nil, nil
	}
	return PrivateOverwrites(snap, chType, creatorID, roleIDs)
}

// hiddenCategory: o pedido cita uma categoria que o membro não pode ver. Criar canal
// lá seria descobrir que ela existe. Categoria desconhecida quem recusa é o repositório.
func hiddenCategory(snap *permission.Snapshot, category *string, userID string) bool {
	if category == nil {
		return false
	}
	_, known := snap.Categories[*category]
	return known && !snap.CanViewCategory(*category, userID)
}

// PrivateOverwrites monta as sobrescritas de um canal privado: o @everyone não
// vê, os cargos escolhidos veem (e conectam, se for voz) e quem criou continua
// vendo mesmo sem nenhum desses cargos.
func PrivateOverwrites(snap *permission.Snapshot, chType string, creatorID string, roleIDs []string) ([]permission.Overwrite, error) {
	access := permission.ViewChannel
	if chType == TypeVoice {
		access |= permission.Connect
	}
	overwrites := []permission.Overwrite{{
		TargetType: permission.TargetRole,
		TargetID:   snap.Everyone.ID,
		Deny:       permission.ViewChannel,
	}}
	seen := map[string]bool{}
	for _, id := range roleIDs {
		r, ok := snap.Roles[id]
		if !ok || r.IsDefault {
			return nil, ErrInvalidTarget
		}
		if seen[id] {
			continue
		}
		seen[id] = true
		overwrites = append(overwrites, permission.Overwrite{TargetType: permission.TargetRole, TargetID: id, Allow: access})
	}
	perms := permission.ForChannel(snap.Server(creatorID), chType, overwrites, snap.Everyone.ID, creatorID, snap.MemberRoles[creatorID])
	if perms&permission.ViewChannel == 0 {
		overwrites = append(overwrites, permission.Overwrite{TargetType: permission.TargetMember, TargetID: creatorID, Allow: access})
	}
	return overwrites, nil
}

// ListByServer devolve só os canais que o membro vê, com as sobrescritas.
func (h *Handler) ListByServer(c *gin.Context) {
	serverID := c.Param("id")

	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}

	snap, herr := h.requireServer(c.Request.Context(), serverID, userID, 0)
	if herr != nil {
		herr.respond(c)
		return
	}

	channels, err := h.service.ListByServerID(c.Request.Context(), serverID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list channels"})
		return
	}

	c.JSON(http.StatusOK, VisibleChannels(snap, userID, withoutForums(channels, WantsForum(c))))
}

// VisibleChannels filtra os canais que userID vê na lista (o 18+ que ele ainda não
// confirmou aparece) e preenche as sobrescritas.
func VisibleChannels(snap *permission.Snapshot, userID string, channels []Channel) []Channel {
	visible := make([]Channel, 0, len(channels))
	for _, ch := range channels {
		if !snap.CanList(ch.ID, userID) {
			continue
		}
		ch.Overwrites = OverwritesOf(snap, ch.ID)
		visible = append(visible, ch)
	}
	return visible
}

// OverwritesOf: as sobrescritas do canal no snapshot (nunca nil).
func OverwritesOf(snap *permission.Snapshot, channelID string) []permission.Overwrite {
	overwrites := append([]permission.Overwrite{}, snap.Channels[channelID].Overwrites...)
	return overwrites
}

func (h *Handler) Update(c *gin.Context) {
	serverID := c.Param("id")
	channelID := c.Param("channelId")

	var input struct {
		Name                string `json:"name"`
		SlowmodeSeconds     *int   `json:"slowmode_seconds"`
		DisappearingSeconds *int   `json:"disappearing_seconds"`
		AllowViewOnce       *bool  `json:"allow_view_once"`
		UserLimit           *int   `json:"user_limit"`
		AgeRestricted       *bool  `json:"age_restricted"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}

	snap, current, herr := h.requireChannel(c.Request.Context(), serverID, channelID, userID, permission.ManageChannels)
	if herr != nil {
		herr.respond(c)
		return
	}
	if refuseManaged(c, current) {
		return
	}

	updated, err := h.service.Update(c.Request.Context(), channelID, UpdateInput{
		Name: input.Name, SlowmodeSeconds: input.SlowmodeSeconds, DisappearingSeconds: input.DisappearingSeconds,
		AllowViewOnce: input.AllowViewOnce, UserLimit: input.UserLimit, AgeRestricted: input.AgeRestricted,
	})
	if err != nil {
		respondUpdateError(c, err)
		return
	}
	updated.Overwrites = OverwritesOf(snap, channelID)
	h.service.AnnounceDisappearing(c.Request.Context(), userID, current, updated)
	h.recordUpdate(c.Request.Context(), userID, current, updated)

	c.JSON(http.StatusOK, updated)
}

// respondUpdateError: canal de sistema é 403; o resto (nome, modo lento, limite) é 400.
func respondUpdateError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrSystemChannel):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "system_channel"})
	case errors.Is(err, ErrInvalidSlowmode):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "invalid_slowmode"})
	case errors.Is(err, ErrInvalidDisappearing):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "invalid_disappearing"})
	case errors.Is(err, ErrInvalidUserLimit):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error(), "code": "invalid_user_limit"})
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	}
}

func (h *Handler) Delete(c *gin.Context) {
	serverID := c.Param("id")
	channelID := c.Param("channelId")

	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}

	_, current, herr := h.requireChannel(c.Request.Context(), serverID, channelID, userID, permission.ManageChannels)
	if herr != nil {
		herr.respond(c)
		return
	}
	if refuseManaged(c, current) {
		return
	}

	if err := h.service.Delete(c.Request.Context(), channelID); err != nil {
		if errors.Is(err, ErrSystemChannel) {
			c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "system_channel"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to delete channel"})
		return
	}
	h.record(c.Request.Context(), channelEvent(audit.ChannelDelete, userID, current, nil))

	c.JSON(http.StatusOK, gin.H{"message": "channel deleted"})
}

// Reorder: PUT /servers/:id/channels/order {type, channel_ids}. Exige
// MANAGE_CHANNELS no servidor.
func (h *Handler) Reorder(c *gin.Context) {
	serverID := c.Param("id")

	var input struct {
		Type       string   `json:"type"`
		ChannelIDs []string `json:"channel_ids"`
		RequestID  string   `json:"request_id"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}

	if _, herr := h.requireServer(c.Request.Context(), serverID, userID, permission.ManageChannels); herr != nil {
		herr.respond(c)
		return
	}

	err := h.service.Reorder(c.Request.Context(), serverID, input.Type, input.ChannelIDs, input.RequestID)
	switch {
	case errors.Is(err, ErrInvalidType), errors.Is(err, ErrInvalidOrder), errors.Is(err, ErrInvalidRequestID):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	case err != nil:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to reorder channels"})
		return
	}
	h.record(c.Request.Context(), audit.Event{
		ServerID: serverID, ActorID: userID, Action: audit.ChannelReorder,
		Changes: []audit.Change{{Field: "type", After: input.Type}},
	})

	c.JSON(http.StatusOK, gin.H{"type": input.Type, "channel_ids": input.ChannelIDs})
}

type handlerError struct {
	Status  int
	Message string
	Code    string
}

func (e *handlerError) respond(c *gin.Context) {
	body := gin.H{"error": e.Message}
	if e.Code != "" {
		body["code"] = e.Code
	}
	c.JSON(e.Status, body)
}

// requireServer: membro do servidor com os bits want (0 = só ser membro).
func (h *Handler) requireServer(ctx context.Context, serverID string, userID string, want int64) (*permission.Snapshot, *handlerError) {
	snap, err := h.perms.Snapshot(ctx, serverID)
	if err != nil || !snap.IsMember(userID) {
		return nil, &handlerError{http.StatusForbidden, "you are not a member of this server", "not_member"}
	}
	if !permission.Has(snap.Server(userID), want) {
		return nil, &handlerError{http.StatusForbidden, permission.ErrMissingPermission.Error(), "missing_permission"}
	}
	return snap, nil
}

// requireChannel: o canal é deste servidor e o membro tem want nele. Tópico não
// passa por aqui (as rotas dele são as de internal/topic). É para administrar o
// canal, então vale também no 18+ sem confirmar a idade: quem marcou o canal por
// engano consegue desmarcar.
func (h *Handler) requireChannel(ctx context.Context, serverID, channelID, userID string, want int64) (*permission.Snapshot, *Channel, *handlerError) {
	snap, herr := h.requireServer(ctx, serverID, userID, 0)
	if herr != nil {
		return nil, nil, herr
	}
	ch, err := h.service.FindByID(ctx, channelID)
	if err != nil || ch.ServerID != serverID || ch.ParentID != nil || !snap.CanList(channelID, userID) {
		return nil, nil, &handlerError{http.StatusNotFound, "channel not found", "channel_not_found"}
	}
	if !permission.Has(snap.Listed(channelID, userID), want) {
		return nil, nil, &handlerError{http.StatusForbidden, permission.ErrMissingPermission.Error(), "missing_permission"}
	}
	ch.Overwrites = OverwritesOf(snap, channelID)
	return snap, ch, nil
}
