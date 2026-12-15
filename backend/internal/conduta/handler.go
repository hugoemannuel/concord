package conduta

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// multipartOverhead: folga do multipart (cabeçalhos e o campo "data").
const multipartOverhead int64 = 1 << 20

// errInvalid: pedido malformado (sem multipart, JSON ruim, sem user_id).
var errInvalid = errors.New("pedido inválido")

// proofFiles: onde as provas ficam (media.Store).
type proofFiles interface {
	proofSaver
	media.ImageOpener
}

type Handler struct {
	svc   *Service
	files proofFiles
	space media.Room
}

func NewHandler(svc *Service, files proofFiles, space media.Room) *Handler {
	return &Handler{svc: svc, files: files, space: space}
}

// Ban: POST /servers/:id/conduta/bans (multipart: "data" = {user_id, reason}, "proof" ×1–4).
func (h *Handler) Ban(c *gin.Context) { h.report(c, ActionBan) }

// Kick: POST /servers/:id/conduta/kicks (o mesmo corpo do Ban).
func (h *Handler) Kick(c *gin.Context) { h.report(c, ActionKick) }

func (h *Handler) report(c *gin.Context, action string) {
	serverID, actorID, ok := serverAndUser(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	// Antes de ler o corpo: quem não modera não grava nada no disco.
	if err := h.svc.CanReport(ctx, serverID, actorID, action); err != nil {
		fail(c, err)
		return
	}
	report, err := h.readReport(c)
	if err != nil {
		fail(c, err)
		return
	}
	report.ServerID, report.ActorID, report.Action = serverID, actorID, action
	id, err := h.svc.Register(ctx, report)
	if err != nil {
		discardProofs(h.files, report.ProofIDs)
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id})
}

// readReport lê o multipart e o JSON de "data"; as provas já ficam no disco.
func (h *Handler) readReport(c *gin.Context) (Report, error) {
	limit := MaxProofs*MaxProofBytes + multipartOverhead
	reader, err := media.OpenUpload(c.Writer, c.Request, h.space, media.UploadSpec{Limit: limit, Room: limit, Cap: true})
	if err != nil {
		return Report{}, err
	}
	form, err := readReportForm(reader, h.files)
	if err != nil {
		return Report{}, err
	}
	var data struct {
		UserID string `json:"user_id"`
		Reason string `json:"reason"`
	}
	if json.Unmarshal([]byte(form.Data), &data) != nil || uuid.Validate(data.UserID) != nil {
		discardProofs(h.files, form.ProofIDs)
		return Report{}, errInvalid
	}
	return Report{TargetID: data.UserID, Reason: data.Reason, ProofIDs: form.ProofIDs}, nil
}

// List: GET /servers/:id/conduta (os registros que o servidor fez).
func (h *Handler) List(c *gin.Context) {
	serverID, actorID, ok := serverAndUser(c)
	if !ok {
		return
	}
	list, err := h.svc.ServerRecords(c.Request.Context(), serverID, actorID)
	respondList(c, list, err)
}

// Withdraw: DELETE /servers/:id/conduta/:recordId (retira o registro).
func (h *Handler) Withdraw(c *gin.Context) {
	serverID, actorID, ok := serverAndUser(c)
	if !ok {
		return
	}
	recordID := c.Param("recordId")
	if uuid.Validate(recordID) != nil {
		fail(c, ErrNotFound)
		return
	}
	if err := h.svc.Withdraw(c.Request.Context(), serverID, actorID, recordID); err != nil {
		fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// RequestHistory: GET /servers/:id/join-requests/:requestId/conduta (o histórico
// de quem pediu para entrar, para quem aprova o pedido).
func (h *Handler) RequestHistory(c *gin.Context) {
	serverID, actorID, ok := serverAndUser(c)
	if !ok {
		return
	}
	requestID := c.Param("requestId")
	if uuid.Validate(requestID) != nil {
		fail(c, ErrNotFound)
		return
	}
	list, err := h.svc.RequestHistory(c.Request.Context(), serverID, actorID, requestID)
	respondList(c, list, err)
}

// Proof: GET /servers/:id/conduta/provas/:proofId (a imagem, só para quem pode ver
// o registro; sem cache compartilhado).
func (h *Handler) Proof(c *gin.Context) {
	serverID, viewerID, ok := serverAndUser(c)
	if !ok {
		return
	}
	proofID := c.Param("proofId")
	if uuid.Validate(proofID) != nil {
		fail(c, ErrNotFound)
		return
	}
	if err := h.svc.AuthorizeProof(c.Request.Context(), serverID, viewerID, proofID); err != nil {
		fail(c, err)
		return
	}
	if !serveProof(c.Writer, c.Request, h.files, proofID) {
		fail(c, ErrNotFound)
	}
}

func respondList[T any](c *gin.Context, list []T, err error) {
	if err != nil {
		fail(c, err)
		return
	}
	if list == nil {
		list = []T{}
	}
	c.JSON(http.StatusOK, list)
}

func serverAndUser(c *gin.Context) (string, string, bool) {
	serverID := c.Param("id")
	if uuid.Validate(serverID) != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "servidor inválido", "code": "invalid"})
		return "", "", false
	}
	userID, ok := authctx.UserID(c)
	return serverID, userID, ok
}

func fail(c *gin.Context, err error) {
	status, code := replyFor(err)
	message := err.Error()
	if code == "record_not_saved" {
		log.Printf("[conduta] %s %s: %v", c.Request.Method, c.FullPath(), err)
		message = ErrRecordNotSaved.Error()
	} else if status == http.StatusInternalServerError {
		log.Printf("[conduta] %s %s: %v", c.Request.Method, c.FullPath(), err)
		message = "erro interno"
	}
	c.JSON(status, gin.H{"error": message, "code": code})
}

// replyFor traduz o erro em status e code (desconhecido = 500).
func replyFor(err error) (int, string) {
	if status, code, ok := permission.HTTPError(err); ok {
		return status, code
	}
	for _, d := range domainReplies {
		if errors.Is(err, d.err) {
			return d.status, d.code
		}
	}
	if r, ok := uploadReplies.For(err); ok {
		return r.status, r.code
	}
	if errors.Is(err, context.Canceled) {
		return http.StatusBadRequest, "invalid"
	}
	return http.StatusInternalServerError, "internal"
}
