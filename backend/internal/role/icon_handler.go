package role

import (
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// iconOverhead: folga do corpo além do arquivo (cabeçalhos do multipart).
const iconOverhead = 16 << 10

// IconHandler recebe e entrega o ícone do cargo.
type IconHandler struct {
	service *Service
	files   *media.Store
	space   media.Room
}

func NewIconHandler(service *Service, files *media.Store, space media.Room) *IconHandler {
	return &IconHandler{service: service, files: files, space: space}
}

// IconRoutes: trocar e tirar (com login) e a imagem, sem token: um <img> não
// manda Bearer e o nome é um UUID novo a cada envio.
func IconRoutes(router *gin.RouterGroup, h *IconHandler, authMiddleware gin.HandlerFunc) {
	icon := router.Group("/servers/:id/roles/:roleId/icon")
	icon.Use(authMiddleware)
	icon.POST("", h.Upload)
	icon.PUT("", h.SetEmoji)
	icon.DELETE("", h.Remove)
	router.GET("/role-icons/:iconId", h.Serve)
}

// iconError é a resposta de um envio recusado.
type iconError struct {
	status int
	code   string
	msg    string
}

var (
	errIconType = &iconError{http.StatusUnsupportedMediaType, "unsupported_image", "envie uma imagem PNG, JPEG ou WEBP"}
	errIconSize = &iconError{http.StatusBadRequest, "invalid_image_size", "a imagem precisa ser quadrada, de até 256 px"}
	errIconSave = &iconError{http.StatusInternalServerError, "internal", "internal error"}
)

// uploadErrors: a resposta de cada recusa do envio.
var uploadErrors = media.UploadErrors[*iconError]{
	MissingFile:  &iconError{http.StatusBadRequest, "invalid", "image file is required"},
	BadForm:      &iconError{http.StatusBadRequest, "invalid", "invalid multipart body"},
	NotMultipart: &iconError{http.StatusBadRequest, "invalid", "multipart/form-data required"},
	TooLarge:     &iconError{http.StatusRequestEntityTooLarge, "image_too_large", "a imagem pode ter até 256 KB"},
	NoSpace:      &iconError{http.StatusInsufficientStorage, "no_space", "server out of space"},
}

// Upload: POST /servers/:id/roles/:roleId/icon (multipart, campo "file"). A
// permissão é conferida antes de ler o corpo.
func (h *IconHandler) Upload(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	ctx, serverID, roleID := c.Request.Context(), c.Param("id"), c.Param("roleId")
	if _, err := h.service.CheckIcon(ctx, serverID, userID, roleID); err != nil {
		respondError(c, err)
		return
	}
	id := uuid.NewString()
	if refused := h.receive(c, id); refused != nil {
		c.JSON(refused.status, gin.H{"error": refused.msg, "code": refused.code})
		return
	}
	url := IconPath + id
	role, err := h.service.SetIcon(ctx, serverID, userID, roleID, Icon{URL: &url})
	if err != nil {
		_ = h.files.Remove(id)
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, role)
}

// receive salva a imagem em id e a confere. Recusada, não sobra arquivo.
func (h *IconHandler) receive(c *gin.Context, id string) *iconError {
	reader, err := media.OpenUpload(c.Writer, c.Request, h.space, media.UploadSpec{
		Limit: MaxIconBytes + iconOverhead, Room: MaxIconBytes, Cap: true, SizeFirst: true,
	})
	if err != nil {
		return uploadError(err)
	}
	form, err := h.files.ReadForm(reader, media.FormSpec{ID: id, MaxFile: MaxIconBytes})
	if err != nil {
		return uploadError(err)
	}
	if refused := h.checkImage(id, form.Head); refused != nil {
		_ = h.files.Remove(id)
		return refused
	}
	return nil
}

func uploadError(err error) *iconError {
	if refused, ok := uploadErrors.For(err); ok {
		return refused
	}
	log.Printf("[role] salvar o ícone: %v", err)
	return errIconSave
}

// checkImage confere o tipo pelos bytes e o tamanho em pixels.
func (h *IconHandler) checkImage(id string, head []byte) *iconError {
	if !validIconType(head) {
		return errIconType
	}
	file, err := h.files.Open(id)
	if err != nil {
		return uploadError(err)
	}
	defer file.Close()
	if !validIconSize(file) {
		return errIconSize
	}
	return nil
}

// SetEmoji: PUT /servers/:id/roles/:roleId/icon {"emoji": "..."}.
func (h *IconHandler) SetEmoji(c *gin.Context) {
	var in struct {
		Emoji string `json:"emoji"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	h.set(c, Icon{Emoji: &in.Emoji})
}

// Remove: DELETE /servers/:id/roles/:roleId/icon.
func (h *IconHandler) Remove(c *gin.Context) {
	h.set(c, Icon{})
}

func (h *IconHandler) set(c *gin.Context, icon Icon) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	role, err := h.service.SetIcon(c.Request.Context(), c.Param("id"), userID, c.Param("roleId"), icon)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, role)
}

// Serve entrega a imagem: GET /role-icons/:iconId.
func (h *IconHandler) Serve(c *gin.Context) {
	if !media.ServeImmutableImage(c.Writer, c.Request, h.files, c.Param("iconId")) {
		c.JSON(http.StatusNotFound, gin.H{"error": "icon not found"})
	}
}
