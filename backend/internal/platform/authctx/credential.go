package authctx

import (
	"slices"

	"github.com/gin-gonic/gin"
)

// Kind é o tipo de credencial com que o pedido entrou.
type Kind string

const (
	// Session: o app (JWT). É o padrão: rota sem credencial de API no contexto.
	Session  Kind = "session"
	Bot      Kind = "bot"
	Personal Kind = "personal"
	OAuth    Kind = "oauth"
)

// Credential descreve quem fez o pedido além do ID (UserID).
type Credential struct {
	Kind Kind
	// ID da credencial de API ("" na sessão).
	ID string
	// ClientID: programa que recebeu o acesso (OAuth).
	ClientID string
	Scopes   []string
	// ReadsMessages: quem chama pode ler as mensagens do servidor desta rota. O
	// bot, só se pediu e quem o instalou aceitou.
	ReadsMessages bool
}

const credentialKey = "authctx.credential"

// SetCredential guarda a credencial de API do pedido (só o middleware de auth).
func SetCredential(c *gin.Context, cred Credential) { c.Set(credentialKey, cred) }

// CredentialOf devolve a credencial do pedido; sem nenhuma guardada, é a sessão do app.
func CredentialOf(c *gin.Context) Credential {
	v, _ := c.Get(credentialKey)
	if cred, ok := v.(Credential); ok {
		return cred
	}
	return Credential{Kind: Session, ReadsMessages: true}
}

// IsSession: o pedido veio do app, com a sessão da pessoa.
func IsSession(c *gin.Context) bool { return CredentialOf(c).Kind == Session }

// IsBot: o pedido veio com o token de um bot.
func IsBot(c *gin.Context) bool { return CredentialOf(c).Kind == Bot }

// Has: a credencial recebeu o escopo (a sessão e o bot não usam escopo).
func (cr Credential) Has(scope string) bool { return slices.Contains(cr.Scopes, scope) }
