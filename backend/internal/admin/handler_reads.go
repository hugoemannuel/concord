package admin

import (
	"strconv"

	"github.com/gin-gonic/gin"
)

// SearchServers: GET /admin/servidores?q=&pagina=.
func (h *Handler) SearchServers(c *gin.Context) {
	rows, more, err := h.servers.Search(c.Request.Context(), parseSearch(c.Query("q")), pageNumber(c.Query("pagina")))
	reply(c, ServerPage{Servers: rows, HasMore: more}, err)
}

// ServerDetail: GET /admin/servidores/:id (só leitura).
func (h *Handler) ServerDetail(c *gin.Context) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	d, err := h.servers.Detail(c.Request.Context(), id)
	reply(c, d, err)
}

// Audit: GET /admin/auditoria?ator=&acao=&antes=.
func (h *Handler) Audit(c *gin.Context) {
	f, ok := auditFilter(c.Query("ator"), c.Query("acao"), c.Query("antes"))
	if !ok {
		fail(c, ErrInvalid)
		return
	}
	page, err := h.audit.List(c.Request.Context(), f)
	reply(c, page, err)
}

// auditFilter: ator vazio ou uuid, ação até MaxActionLen, antes vazio ou id.
func auditFilter(actor, action, before string) (AuditFilter, bool) {
	actor = normalID(actor)
	f := AuditFilter{ActorID: actor, Action: action}
	if (actor != "" && !uuidRE.MatchString(actor)) || len(action) > MaxActionLen {
		return f, false
	}
	if before == "" {
		return f, true
	}
	n, err := strconv.ParseInt(before, 10, 64)
	f.Before = n
	return f, err == nil && n > 0
}

// AuditFilters: GET /admin/auditoria/filtros.
func (h *Handler) AuditFilters(c *gin.Context) {
	f, err := h.audit.Filters(c.Request.Context())
	reply(c, f, err)
}
