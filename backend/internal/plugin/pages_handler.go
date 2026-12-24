package plugin

import (
	"errors"
	"log"
	"net/http"
	"net/url"
	"regexp"

	"github.com/gin-gonic/gin"
)

// PutPreview: POST /plugins/preview
func (h *Handler) PutPreview(c *gin.Context) {
	var body struct {
		HTML        string   `json:"html"`
		Permissions []string `json:"permissions"`
		// Test: a prévia do teste num canal, que não cede o lugar à do editor.
		Test bool `json:"test"`
	}
	if !bind(c, &body) {
		return
	}
	owner := c.GetString("userID")
	if body.Test {
		owner += ":teste"
	}
	token, err := h.Pages.PutPreview(owner, Page{HTML: body.HTML, Permissions: body.Permissions})
	respond(c, http.StatusCreated, gin.H{"path": "/api/plugin-pages/preview?token=" + url.QueryEscape(token)}, err)
}

// tokenPattern: o código de uma prévia (32 bytes em base64url).
var tokenPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{43}$`)

// Shell: GET /plugin-pages/:id, a moldura que o app põe no painel. Sem login: um
// iframe não manda o token da conta.
func (h *Handler) Shell(c *gin.Context) {
	if checkPluginID(c.Param("id")) != nil {
		writePage(c, Page{}, ErrNotFound)
		return
	}
	writeShell(c, "/api/plugin-pages/"+c.Param("id")+"/conteudo")
}

// PreviewShell: GET /plugin-pages/preview?token=
func (h *Handler) PreviewShell(c *gin.Context) {
	token := c.Query("token")
	if !tokenPattern.MatchString(token) {
		writePage(c, Page{}, ErrNotFound)
		return
	}
	writeShell(c, "/api/plugin-pages/preview/conteudo?token="+token)
}

func writeShell(c *gin.Context, src string) {
	if c.GetHeader("Sec-Fetch-Dest") == "document" {
		writeOutside(c)
		return
	}
	writeHTML(c, http.StatusOK, shellCSP, renderShell(src))
}

// LivePage: GET /plugin-pages/:id/conteudo, a página do autor dentro da moldura.
func (h *Handler) LivePage(c *gin.Context) {
	if outsideShell(c) {
		writeOutside(c)
		return
	}
	page, err := h.Pages.Live(c.Request.Context(), c.Param("id"))
	writePage(c, page, err)
}

// PreviewPage: GET /plugin-pages/preview/conteudo?token=
func (h *Handler) PreviewPage(c *gin.Context) {
	if outsideShell(c) {
		writeOutside(c)
		return
	}
	page, err := h.Pages.Preview(c.Query("token"))
	writePage(c, page, err)
}

// outsideShell: a página do autor pedida por quem não é a moldura.
//   - numa aba inteira: o endereço seria o da Salinha, o melhor disfarce para um
//     login falso;
//   - por outra página de plugin (origem opaca, logo "cross-site"): um plugin sem
//     internet levaria o painel, com o que a pessoa aceitou, para outro com.
//
// Navegador que não manda os cabeçalhos (http fora do localhost) passa: a página
// continua isolada pela CSP dela.
func outsideShell(c *gin.Context) bool {
	site := c.GetHeader("Sec-Fetch-Site")
	return c.GetHeader("Sec-Fetch-Dest") == "document" || (site != "" && site != "same-origin")
}

func writeOutside(c *gin.Context) {
	writeNotice(c, http.StatusForbidden, "Este plugin abre dentro da Salinha", "Entre na Salinha e abra o plugin pelo quebra-cabeça do canal.")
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
