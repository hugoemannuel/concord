package aviso

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const (
	// multipartOverhead: folga do multipart (cabeçalhos e o campo "data").
	multipartOverhead int64 = 1 << 20
	// maxData: o JSON do aviso no campo "data" do multipart.
	maxData int64 = 16 << 10
)

// errNotImage: o arquivo enviado não é PNG, JPEG, GIF nem WebP.
var errNotImage = errors.New("a imagem precisa ser PNG, JPG, GIF ou WebP")

type Handler struct {
	service *Service
	images  *media.Store
	space   media.Room
}

func NewHandler(service *Service, images *media.Store, space media.Room) *Handler {
	return &Handler{service: service, images: images, space: space}
}

type reply struct {
	status  int
	message string
}

var uploadReplies = media.UploadErrors[reply]{
	MissingFile:  reply{http.StatusBadRequest, "faltou a imagem"},
	BadForm:      reply{http.StatusBadRequest, "pedido inválido"},
	NotMultipart: reply{http.StatusBadRequest, "pedido inválido"},
	TooLarge:     reply{http.StatusRequestEntityTooLarge, "a imagem passa do limite"},
	NoSpace:      reply{http.StatusInsufficientStorage, "servidor sem espaço"},
}

var domainReplies = []struct {
	err    error
	status int
}{
	{ErrInvalid, http.StatusBadRequest},
	{ErrForbidden, http.StatusForbidden},
	{ErrNotFound, http.StatusNotFound},
	{ErrTargetNotFound, http.StatusNotFound},
	{errNotImage, http.StatusUnsupportedMediaType},
}

// replyFor traduz o erro em status e mensagem; false se for falha nossa (500).
func replyFor(err error) (reply, bool) {
	for _, d := range domainReplies {
		if errors.Is(err, d.err) {
			return reply{d.status, d.err.Error()}, true
		}
	}
	return uploadReplies.For(err)
}

func fail(c *gin.Context, err error) {
	r, known := replyFor(err)
	if !known {
		log.Printf("[aviso] %s %s: %v", c.Request.Method, c.FullPath(), err)
		r = reply{http.StatusInternalServerError, "erro interno"}
	}
	c.JSON(r.status, gin.H{"error": r.message})
}

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), c.GetString("userID"))
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

func (h *Handler) History(c *gin.Context) {
	list, err := h.service.History(c.Request.Context(), c.GetString("userID"))
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"announcements": list})
}

// Send: JSON, ou multipart com o JSON em "data" e a imagem em "file". A imagem
// vem no mesmo pedido para não sobrar upload sem aviso.
func (h *Handler) Send(c *gin.Context) {
	userID := c.GetString("userID")
	// Antes de ler o corpo: quem não é do time não grava nada no disco.
	if !h.service.CanManage(userID) {
		fail(c, ErrForbidden)
		return
	}
	in, err := h.readInput(c)
	if err != nil {
		fail(c, err)
		return
	}
	a, err := h.service.Send(c.Request.Context(), userID, in)
	if err != nil {
		h.discard(in.ImageID)
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, a)
}

func (h *Handler) readInput(c *gin.Context) (Input, error) {
	if c.ContentType() == "multipart/form-data" {
		return h.readUpload(c)
	}
	var in Input
	if err := c.ShouldBindJSON(&in); err != nil {
		return in, ErrInvalid
	}
	return in, nil
}

func (h *Handler) readUpload(c *gin.Context) (Input, error) {
	limit := MaxImageBytes + multipartOverhead
	reader, err := media.OpenUpload(c.Writer, c.Request, h.space, media.UploadSpec{Limit: limit, Room: limit, Cap: true})
	if err != nil {
		return Input{}, err
	}
	id := uuid.NewString()
	form, err := h.images.ReadForm(reader, media.FormSpec{ID: id, MaxFile: MaxImageBytes, MaxField: maxData, Fields: []string{"data"}})
	if err != nil {
		return Input{}, err
	}
	in, err := parseForm(form)
	if err != nil {
		h.discard(id)
		return Input{}, err
	}
	in.ImageID = id
	return in, nil
}

func parseForm(form media.Form) (Input, error) {
	var in Input
	if kind, _, ok := media.Sniff(form.Head, ""); !ok || kind != media.KindImage {
		return in, errNotImage
	}
	if err := json.Unmarshal([]byte(form.Fields["data"]), &in); err != nil {
		return in, ErrInvalid
	}
	return in, nil
}

// discard apaga a imagem de um aviso recusado ("" = não tinha).
func (h *Handler) discard(id string) {
	if id == "" {
		return
	}
	if err := h.images.Remove(id); err != nil {
		log.Printf("[aviso] apagar imagem recusada %s: %v", id, err)
	}
}

func (h *Handler) End(c *gin.Context) {
	id := c.Param("id")
	if uuid.Validate(id) != nil {
		fail(c, ErrNotFound)
		return
	}
	if err := h.service.End(c.Request.Context(), c.GetString("userID"), id); err != nil {
		fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// Image entrega a imagem sem login: um <img> não manda Authorization.
func (h *Handler) Image(c *gin.Context) {
	if !media.ServeImage(c.Writer, c.Request, h.images, c.Param("id")) {
		fail(c, ErrNotFound)
	}
}
