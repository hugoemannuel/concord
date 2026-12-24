package webhook

import (
	"errors"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"syscall"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/ratelimit"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/gin-gonic/gin"
)

const (
	// Por webhook, como no Discord: 5 pedidos a cada 2 s e 30 por minuto.
	burst       = 5
	burstWindow = 2 * time.Second
	perMinute   = 30
	// Envios com arquivo por webhook: o disco é pequeno.
	filesPerHour = 60
	// Endereços errados por IP: além disso a resposta é 429.
	wrongPerMinute = 30
	limiterKeys    = 10000
	// maxGitHub: um push grande passa de 1 MB.
	maxGitHub = 5 << 20
)

// UseHandler são as rotas sem login: o token no endereço é a autorização.
type UseHandler struct {
	user   *User
	intake Intake
	bursts *ratelimit.Limiter
	minute *ratelimit.Limiter
	files  *ratelimit.Limiter
	wrong  *ratelimit.Limiter
}

func NewUseHandler(u *User, intake Intake) *UseHandler {
	return &UseHandler{
		user: u, intake: intake,
		bursts: ratelimit.New(burst, burstWindow, limiterKeys),
		minute: ratelimit.New(perMinute, time.Minute, limiterKeys),
		files:  ratelimit.New(filesPerHour, time.Hour, limiterKeys),
		wrong:  ratelimit.New(wrongPerMinute, time.Minute, limiterKeys),
	}
}

// tokenKey: onde hideToken deixa o token para as rotas.
const tokenKey = "webhookToken"

// hideToken tira o token do pedido antes de qualquer outra coisa: um panic ou um
// log mais adiante não tem como mostrá-lo. (O log de pedidos usa httplog.)
func hideToken(c *gin.Context) {
	c.Set(tokenKey, c.Param("token"))
	hidden := "/api/webhooks/" + c.Param("id") + "/REDACTED"
	for i := range c.Params {
		if c.Params[i].Key == "token" {
			c.Params[i].Value = "REDACTED"
		}
	}
	c.Request.URL = &url.URL{Path: hidden, RawQuery: c.Request.URL.RawQuery}
	c.Request.RequestURI = hidden
	c.Next()
}

// tooMany responde 429 com quanto esperar, no cabeçalho e no corpo.
func tooMany(c *gin.Context, retry time.Duration) {
	seconds := ratelimit.RetryAfterSeconds(retry)
	n, _ := strconv.Atoi(seconds)
	c.Header("Retry-After", seconds)
	c.JSON(http.StatusTooManyRequests, gin.H{"error": "Mensagens demais neste webhook. Espere um pouco.", "code": "rate_limited", "retry_after": n})
}

// open confere o endereço (e o limite dele) antes de ler o corpo. Já responde a
// recusa.
func (h *UseHandler) open(c *gin.Context) (*Webhook, bool) {
	w, err := h.user.Open(c.Request.Context(), c.Param("id"), c.GetString(tokenKey))
	if err != nil {
		h.refuse(c, err)
		return nil, false
	}
	for _, limiter := range []*ratelimit.Limiter{h.bursts, h.minute} {
		if retry, ok := limiter.Allow(w.ID); !ok {
			tooMany(c, retry)
			return nil, false
		}
	}
	return w, true
}

// refuse: endereço errado. Só quem erra espera: o GitHub e o Grafana saem por IPs
// divididos, e um webhook apagado não pode calar os outros do mesmo IP.
func (h *UseHandler) refuse(c *gin.Context, err error) {
	if errors.Is(err, ErrNotFound) {
		if retry, ok := h.wrong.Allow(ratelimit.IPKey(c.ClientIP())); !ok {
			tooMany(c, retry)
			return
		}
	}
	fail(c, err)
}

// openRoom: o webhook e a sala (o canal ou o tópico de ?thread_id=).
func (h *UseHandler) openRoom(c *gin.Context) (*Webhook, message.Room, bool) {
	w, ok := h.open(c)
	if !ok {
		return nil, message.Room{}, false
	}
	room, err := h.user.Room(c.Request.Context(), w, c.Query("thread_id"))
	if err != nil {
		fail(c, err)
		return nil, message.Room{}, false
	}
	return w, room, true
}

// Info: GET do endereço, sem o token na resposta. O Uptime Kuma e bibliotecas do
// Discord perguntam se o webhook tem foto antes de mandar.
func (h *UseHandler) Info(c *gin.Context) {
	w, ok := h.open(c)
	if !ok {
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": w.ID, "type": 1, "name": w.Name, "avatar": w.AvatarURL, "channel_id": w.ChannelID, "server_id": w.ServerID})
}

// Send: POST com a mensagem. 204, ou 200 com ela se ?wait=true.
func (h *UseHandler) Send(c *gin.Context) {
	w, room, ok := h.openRoom(c)
	if !ok {
		return
	}
	p, ok := h.readPayload(c, w, room)
	if !ok {
		return
	}
	h.send(c, w, room, p)
}

func (h *UseHandler) send(c *gin.Context, w *Webhook, room message.Room, p Payload) {
	msg, err := h.user.Send(c.Request.Context(), w, room, p)
	if err != nil {
		h.intake.Files.Discard(c.Request.Context(), w.ID, p.fileIDs())
		failUse(c, err)
		return
	}
	if wait, _ := strconv.ParseBool(c.Query("wait")); wait {
		c.JSON(http.StatusOK, msg)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *UseHandler) readPayload(c *gin.Context, w *Webhook, room message.Room) (Payload, bool) {
	var p Payload
	var err error
	if isMultipart(c.GetHeader("Content-Type")) {
		if retry, ok := h.files.Allow(w.ID); !ok {
			tooMany(c, retry)
			return Payload{}, false
		}
		p, err = h.intake.readMultipart(c.Writer, c.Request, room, w)
	} else {
		p, err = readJSON(c)
	}
	if err != nil {
		failUse(c, err)
		return Payload{}, false
	}
	return p, true
}

func readJSON(c *gin.Context) (Payload, error) {
	raw, err := io.ReadAll(http.MaxBytesReader(c.Writer, c.Request.Body, maxJSON))
	if err != nil {
		return Payload{}, badForm(err)
	}
	return parsePayload(raw)
}

// Edit: PATCH de uma mensagem deste webhook (sem trocar os arquivos).
func (h *UseHandler) Edit(c *gin.Context) {
	w, room, ok := h.openRoom(c)
	if !ok {
		return
	}
	p, err := readJSON(c)
	if err != nil {
		failUse(c, err)
		return
	}
	msg, err := h.user.Edit(c.Request.Context(), w, room, c.Param("messageId"), p)
	if err != nil {
		failUse(c, err)
		return
	}
	c.JSON(http.StatusOK, msg)
}

func (h *UseHandler) Delete(c *gin.Context) {
	w, room, ok := h.openRoom(c)
	if !ok {
		return
	}
	if err := h.user.Delete(c.Request.Context(), w, room, c.Param("messageId")); err != nil {
		failUse(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// GitHub: POST com um evento do GitHub, que vira um embed. O que não interessa ao
// canal (estrela, etiqueta...) é aceito e ignorado, para o GitHub não marcar erro.
func (h *UseHandler) GitHub(c *gin.Context) {
	w, room, ok := h.openRoom(c)
	if !ok {
		return
	}
	raw, err := io.ReadAll(http.MaxBytesReader(c.Writer, c.Request.Body, maxGitHub))
	if err != nil {
		failUse(c, badForm(err))
		return
	}
	embed, err := githubEmbed(c.GetHeader("X-GitHub-Event"), c.ContentType(), raw)
	if err != nil {
		failUse(c, err)
		return
	}
	if embed == nil {
		c.Status(http.StatusNoContent)
		return
	}
	// Texto de fora (commit, comentário) nunca avisa ninguém.
	h.send(c, w, room, Payload{Embeds: &[]richmessage.Embed{*embed}, Mentions: &richmessage.Mentions{}})
}

// uploadRefusals: as recusas de um envio com arquivo.
var uploadRefusals = []struct {
	err     error
	status  int
	message string
}{
	{media.ErrTooLarge, http.StatusRequestEntityTooLarge, "O envio é grande demais: até 25 MB por arquivo e 30 MB no total."},
	{syscall.ENOSPC, http.StatusInsufficientStorage, "O servidor está sem espaço para arquivos."},
	{media.ErrBadForm, http.StatusBadRequest, "O envio chegou incompleto ou malformado."},
	{media.ErrNotMultipart, http.StatusBadRequest, "O envio chegou incompleto ou malformado."},
	{message.ErrEmptyFile, http.StatusBadRequest, "Um dos arquivos está vazio."},
	{message.ErrTooManyAttachments, http.StatusBadRequest, "Uma mensagem leva até 10 arquivos."},
	{message.ErrMessageNotFound, http.StatusNotFound, "Mensagem não encontrada."},
	{message.ErrNotEditable, http.StatusBadRequest, "Esta mensagem não pode ser editada."},
}

// failUse responde o erro de um envio: o formato com o caminho de cada campo, o
// arquivo, a mensagem ou, por fim, o que é falha nossa.
func failUse(c *gin.Context, err error) {
	if message.RespondRichError(c, err) {
		return
	}
	for _, r := range uploadRefusals {
		if errors.Is(err, r.err) {
			c.JSON(r.status, gin.H{"error": r.message})
			return
		}
	}
	fail(c, err)
}
