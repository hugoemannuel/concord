package plugin

import (
	"errors"
	"log"
	"net/http"
	"net/url"

	"github.com/gin-gonic/gin"
)

// PutPreview: POST /plugins/preview
func (h *Handler) PutPreview(c *gin.Context) {
	var body struct {
		HTML        string   `json:"html"`
		Permissions []string `json:"permissions"`
	}
	if !bind(c, &body) {
		return
	}
	token, err := h.Pages.PutPreview(c.GetString("userID"), Page{HTML: body.HTML, Permissions: body.Permissions})
	respond(c, http.StatusCreated, gin.H{"path": "/api/plugin-pages/preview?token=" + url.QueryEscape(token)}, err)
}

// LivePage: GET /plugin-pages/:id, sem login: um iframe não manda o token da conta.
func (h *Handler) LivePage(c *gin.Context) {
	if openedAsTab(c) {
		writeNotice(c, http.StatusForbidden, "Este plugin abre dentro da Salinha", "Entre na Salinha e abra o plugin pelo quebra-cabeça do canal.")
		return
	}
	page, err := h.Pages.Live(c.Request.Context(), c.Param("id"))
	writePage(c, page, err)
}

// PreviewPage: GET /plugin-pages/preview?token=
func (h *Handler) PreviewPage(c *gin.Context) {
	if openedAsTab(c) {
		writeNotice(c, http.StatusForbidden, "Esta prévia abre dentro da Salinha", "Volte ao editor do plugin para ver a página.")
		return
	}
	page, err := h.Pages.Preview(c.Query("token"))
	writePage(c, page, err)
}

// openedAsTab: a página pedida para a aba inteira. O endereço seria o da Salinha,
// o melhor disfarce para um login falso; dentro do app o destino é "iframe".
func openedAsTab(c *gin.Context) bool {
	return c.GetHeader("Sec-Fetch-Dest") == "document"
}

func writePage(c *gin.Context, page Page, err error) {
	if err == nil {
		writeHTML(c, http.StatusOK, PageCSP(page.Permissions), RenderPage(page.HTML))
		return
	}
	if !errors.Is(err, ErrNotFound) {
		log.Printf("plugin: página: %v", err)
	}
	writeNotice(c, http.StatusNotFound, "Este plugin não está no ar", "Ele pode ter sido apagado pelo autor ou tirado do ar pelo time da Salinha.")
}

func writeNotice(c *gin.Context, status int, title, text string) {
	writeHTML(c, status, noticeCSP, noticePage(title, text))
}

func writeHTML(c *gin.Context, status int, csp, html string) {
	h := c.Writer.Header()
	h.Set("Content-Security-Policy", csp)
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), display-capture=(), clipboard-read=(), payment=(), usb=()")
	// Tirar do ar vale na hora: nada fica guardado no navegador.
	h.Set("Cache-Control", "no-store")
	c.Data(status, "text/html; charset=utf-8", []byte(html))
}
