package serverprofile

import (
	"context"
	"net/http"

	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// ImageMedia: o upload e a entrega de imagens (user.ProfileHandler numa pasta
// própria: PNG, JPEG, WEBP ou GIF de até 10 MB, tipo conferido pelos bytes).
type ImageMedia interface {
	UploadImage(c *gin.Context, apply user.ImageApply)
	ServeMedia(c *gin.Context)
	ServeStaticMedia(c *gin.Context)
}

// ImageHandler recebe e entrega as imagens do perfil.
type ImageHandler struct {
	handler *Handler
	media   ImageMedia
	stills  StillLookup
}

func NewImageHandler(handler *Handler, media ImageMedia, stills StillLookup) *ImageHandler {
	return &ImageHandler{handler: handler, media: media, stills: stills}
}

// bannerUse: ?use=banner no envio. Só o banner anima: a faixa e o fundo (e o app
// antigo, que não diz para que é) continuam recusando GIF e WEBP animado.
const bannerUse = "banner"

// Upload: POST /servers/:id/profile/image. Devolve a URL e se anima; quem grava é
// o PUT do perfil. A animada precisa do quadro parado junto (parte "static"): é
// ele que aparece nas listas e para quem pediu menos movimento.
func (h *ImageHandler) Upload(c *gin.Context) {
	if !h.handler.requireManage(c) {
		return
	}
	h.media.UploadImage(c, func(_ context.Context, _ string, url *string) (*string, bool) {
		id, animated := uploadedImage(*url)
		if uuid.Validate(id) != nil || (animated && c.Query("use") != bannerUse) {
			c.JSON(http.StatusUnsupportedMediaType, gin.H{"error": "unsupported file type"})
			return nil, false
		}
		if animated && !h.stills(id) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "static frame required"})
			return nil, false
		}
		c.JSON(http.StatusCreated, gin.H{"url": ImagePath + id, "animated": animated})
		return nil, true
	})
}
