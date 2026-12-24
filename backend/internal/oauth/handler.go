package oauth

import (
	"errors"
	"log"
	"net/http"
	"net/url"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Handler são as rotas dos programas (metadados, troca, registro) e as da
// pessoa (autorizar e ver o que está ligado).
type Handler struct{ service *Service }

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

// authorizeParams: o que segue para a página do app; o resto é descartado.
var authorizeParams = []string{"response_type", "client_id", "redirect_uri", "scope", "state", "code_challenge", "code_challenge_method", "resource"}

// Authorize leva o navegador à página de consentimento do app. Não confere
// nada: quem confere é a página, pela API, com a pessoa logada.
func (h *Handler) Authorize(c *gin.Context) {
	kept := url.Values{}
	for _, name := range authorizeParams {
		if value := c.Query(name); value != "" {
			kept.Set(name, value)
		}
	}
	c.Header("Cache-Control", "no-store")
	c.Redirect(http.StatusFound, h.service.cfg.AppURL+"/autorizar?"+kept.Encode())
}

// AuthorizationServer são os metadados do OAuth (RFC 8414).
func (h *Handler) AuthorizationServer(c *gin.Context) {
	issuer := h.service.cfg.Issuer
	c.JSON(http.StatusOK, gin.H{
		"issuer":                                         issuer,
		"authorization_endpoint":                         issuer + "/oauth/authorize",
		"token_endpoint":                                 issuer + "/oauth/token",
		"registration_endpoint":                          issuer + "/oauth/register",
		"revocation_endpoint":                            issuer + "/oauth/revoke",
		"response_types_supported":                       []string{"code"},
		"response_modes_supported":                       []string{"query"},
		"grant_types_supported":                          []string{"authorization_code", "refresh_token"},
		"code_challenge_methods_supported":               []string{"S256"},
		"token_endpoint_auth_methods_supported":          []string{"none"},
		"revocation_endpoint_auth_methods_supported":     []string{"none"},
		"scopes_supported":                               scopeIDs(),
		"client_id_metadata_document_supported":          true,
		"authorization_response_iss_parameter_supported": true,
	})
}

func scopeIDs() []string {
	ids := make([]string, len(apicredential.Scopes))
	for i, s := range apicredential.Scopes {
		ids[i] = s.ID
	}
	return ids
}

// ProtectedResource são os metadados do servidor MCP (RFC 9728) em path.
func (h *Handler) ProtectedResource(path string) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"resource":                 h.service.cfg.Issuer + path,
			"resource_name":            "Salinha",
			"authorization_servers":    []string{h.service.cfg.Issuer},
			"scopes_supported":         scopeIDs(),
			"bearer_methods_supported": []string{"header"},
		})
	}
}

// Token troca o código ou renova. Só lê o corpo: token na URL iria para o log.
func (h *Handler) Token(c *gin.Context) {
	form, ok := bodyForm(c)
	if !ok {
		return
	}
	tokens, err := h.service.Token(c.Request.Context(), TokenRequest{
		GrantType: form.Get("grant_type"), ClientID: form.Get("client_id"), Code: form.Get("code"), RedirectURI: form.Get("redirect_uri"),
		CodeVerifier: form.Get("code_verifier"), RefreshToken: form.Get("refresh_token"), Resource: form.Get("resource"), Scope: form.Get("scope"),
	})
	if err != nil {
		refuseProgram(c, err)
		return
	}
	c.JSON(http.StatusOK, tokens)
}

// Revoke desliga (RFC 7009): 200 mesmo quando o token não existe.
func (h *Handler) Revoke(c *gin.Context) {
	form, ok := bodyForm(c)
	if !ok {
		return
	}
	if err := h.service.Revoke(c.Request.Context(), form.Get("token"), form.Get("client_id")); err != nil {
		refuseProgram(c, err)
		return
	}
	c.Status(http.StatusOK)
}

// bodyForm lê o formulário do corpo. Parâmetro repetido é recusado (RFC 6749, 3.2).
func bodyForm(c *gin.Context) (url.Values, bool) {
	c.Header("Cache-Control", "no-store")
	invalid := &TokenError{Code: "invalid_request", Message: "mande os campos uma vez cada, no corpo, como application/x-www-form-urlencoded"}
	if c.ContentType() != "application/x-www-form-urlencoded" || c.Request.ParseForm() != nil {
		refuseProgram(c, invalid)
		return nil, false
	}
	for _, values := range c.Request.PostForm {
		if len(values) > 1 {
			refuseProgram(c, invalid)
			return nil, false
		}
	}
	return c.Request.PostForm, true
}

// Register é o registro dinâmico (RFC 7591), para programa sem ficha própria.
func (h *Handler) Register(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	var in Registration
	if err := c.ShouldBindJSON(&in); err != nil {
		refuseProgram(c, &TokenError{Code: "invalid_client_metadata", Message: "mande um JSON com client_name e redirect_uris"})
		return
	}
	client, err := h.service.Register(c.Request.Context(), in)
	if err != nil {
		refuseProgram(c, err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{
		"client_id": client.ID, "client_id_issued_at": h.service.now().Unix(), "client_name": client.Name, "redirect_uris": client.RedirectURIs,
		"token_endpoint_auth_method": "none", "grant_types": []string{"authorization_code", "refresh_token"}, "response_types": []string{"code"},
	})
}

// refuseProgram responde no formato do OAuth. Falha nossa não vira invalid_grant:
// o programa jogaria fora uma autorização que ainda vale.
func refuseProgram(c *gin.Context, err error) {
	var refusal *TokenError
	if errors.As(err, &refusal) {
		c.JSON(http.StatusBadRequest, gin.H{"error": refusal.Code, "error_description": refusal.Message})
		return
	}
	log.Printf("[oauth] %s: %v", c.FullPath(), err)
	c.JSON(http.StatusServiceUnavailable, gin.H{"error": "temporarily_unavailable", "error_description": "tente de novo"})
}

// Describe: POST /api/oauth/authorization. O que a página mostra.
func (h *Handler) Describe(c *gin.Context) {
	var req AuthorizeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	proposal, err := h.service.Describe(c.Request.Context(), req)
	if err != nil {
		refusePerson(c, err)
		return
	}
	c.JSON(http.StatusOK, proposal)
}

// Decide: POST /api/oauth/authorization/decision. Devolve para onde ir.
func (h *Handler) Decide(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in struct {
		AuthorizeRequest
		Approve bool     `json:"approve"`
		Granted []string `json:"granted"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	var to string
	var err error
	if in.Approve {
		to, err = h.service.Approve(c.Request.Context(), userID, in.AuthorizeRequest, in.Granted)
	} else {
		to, err = h.service.Deny(c.Request.Context(), in.AuthorizeRequest)
	}
	if err != nil {
		refusePerson(c, err)
		return
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusOK, gin.H{"redirect_to": to})
}

func refusePerson(c *gin.Context, err error) {
	var refusal *RequestError
	if errors.As(err, &refusal) {
		c.JSON(http.StatusBadRequest, gin.H{"error": refusal.Message, "code": refusal.Code, "redirect_to": refusal.RedirectTo})
		return
	}
	log.Printf("[oauth] %s: %v", c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "tente de novo"})
}

// Connections: GET /api/oauth/connections. O endereço do MCP e o que está ligado.
func (h *Handler) Connections(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	list, err := h.service.Connections(c.Request.Context(), userID)
	if err != nil {
		refusePerson(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"mcp_url": h.service.MCPURL(), "connections": list})
}

// Disconnect: DELETE /api/oauth/connections/:id.
func (h *Handler) Disconnect(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	err := h.service.Disconnect(c.Request.Context(), userID, c.Param("id"))
	if errors.Is(err, ErrNotFound) {
		c.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
		return
	}
	if err != nil {
		refusePerson(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
